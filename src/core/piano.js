import { addDays, daysBetween, eachDay } from './dates.js';
import { FORMA } from './carico.js';
import { minimoGiorno, MINIMO_ASSOLUTO } from './quote.js';

const ordina = (a, b) => (a.data < b.data ? -1 : a.data > b.data ? 1 : a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

// Studio ogni giorno: al massimo MATERIE_GIORNO materie diverse, ognuna con una sola quota di almeno minimoGiorno(cfu).
// Il minimo scende (mai sotto 60 minuti) solo quando serve per non perdere ore.
export const MATERIE_GIORNO = 3;
// Lo studio finisce questi giorni prima dell'appello (se possibile); il ripasso occupa al massimo le ultime RIPASSO_FINO.
export const RIPASSO_PRIMA = 7;
export const RIPASSO_FINO = 14;

// Fattibile: per ogni fine F, i minuti residui delle materie con fine ≤ F stanno nella capacità libera da oggi a F-1.
// `fine` è per id (giorno dopo l'ultimo in cui si può studiare); `cap` è Map(giorno → minuti liberi), da oggi in poi.
// `tolto` minuti del giorno `g` si considerano già occupati.
function fattibile({ residui, fine, cap, g, tolto = 0 }) {
  for (const F of new Set(fine.values())) {
    let richiesto = 0;
    for (const [id, r] of residui) if (fine.get(id) <= F) richiesto += r;
    if (richiesto <= 0) continue;
    let libera = g < F ? -tolto : 0;
    for (const [d, c] of cap) if (d < F) libera += c;
    if (richiesto > libera) return false;
  }
  return true;
}

// ── Distribuzione dello studio ────────────────────────────────────────────────
// Ingresso: materie { id, data, cfu, residuo }, giorni = Map(giorno → minuti liberi, solo quelli con almeno 60),
// minimo(materia) = quota più piccola ammessa. Uscita: quote per materia e minuti che non entrano.

// Giorno per giorno: prima la materia con il ritmo più alto, lasciando fattibile il resto. È il piano normale.
function equilibrato(materie, giorni, minimo, oggi) {
  const cap = new Map(giorni);
  const res = new Map(materie.map((e) => [e.id, e.residuo]));
  const quote = new Map(materie.map((e) => [e.id, new Map()]));
  const usate = new Map();
  const date = [...cap.keys()];
  // lo studio finisce RIPASSO_PRIMA giorni prima dell'appello; se non c'è modo per tutte, fino all'appello stesso
  const prima = new Map(materie.map((e) => [e.id, addDays(e.data, -RIPASSO_PRIMA)]));
  const fine = fattibile({ residui: res, fine: prima, cap }) ? prima : new Map(materie.map((e) => [e.id, e.data]));
  const metti = (e, d, m) => {
    if (!quote.get(e.id).has(d)) usate.set(d, (usate.get(d) ?? 0) + 1);
    quote.get(e.id).set(d, (quote.get(e.id).get(d) ?? 0) + m);
    cap.set(d, cap.get(d) - m);
    res.set(e.id, res.get(e.id) - m);
  };

  for (const d of date) {
    const ritmo = (e) => res.get(e.id) / Math.max(1, daysBetween(d, fine.get(e.id)));
    const aperte = materie.filter((e) => d < fine.get(e.id) && res.get(e.id) >= minimo(e))
      .sort((a, b) => ritmo(b) - ritmo(a) || ordina(a, b));
    for (const e of aperte) {
      if ((usate.get(d) ?? 0) >= MATERIE_GIORNO) break;
      const r = res.get(e.id);
      if (cap.get(d) < minimo(e)) continue;
      let m = Math.max(minimo(e), Math.ceil(ritmo(e) / 30) * 30); // mezz'ore
      if (r - m < MINIMO_ASSOLUTO) m = r; // niente avanzi sotto l'ora
      m = Math.min(m, r, cap.get(d));
      // le scadenze vincono: la quota più grande che lascia fattibile il resto (ricerca binaria: è monotona)
      const ok = (k) => fattibile({ residui: new Map(res).set(e.id, r - k), fine, cap, g: d, tolto: k });
      if (!ok(m)) {
        let lo = 0;
        let hi = m;
        while (lo < hi) {
          const k = Math.ceil((lo + hi) / 2);
          if (ok(k)) lo = k; else hi = k - 1;
        }
        m = lo;
      }
      if (m >= minimo(e)) metti(e, d, m);
    }
  }

  // quello che resta va nei giorni più vicini alla fine dello studio, poi fino all'appello
  let mancanti = 0;
  const persi = new Set();
  for (const e of materie) {
    const indietro = date.filter((d) => d < e.data).reverse();
    for (const elenco of [indietro.filter((d) => d < fine.get(e.id)), indietro]) {
      while (res.get(e.id) > 0) {
        const d = elenco.find((g) => !quote.get(e.id).has(g) && cap.get(g) >= minimo(e) && (usate.get(g) ?? 0) < MATERIE_GIORNO);
        if (!d) break;
        metti(e, d, Math.max(minimo(e), Math.min(res.get(e.id), cap.get(d))));
      }
      for (const d of elenco) if (res.get(e.id) > 0 && quote.get(e.id).has(d) && cap.get(d) > 0) metti(e, d, Math.min(res.get(e.id), cap.get(d)));
    }
    if (res.get(e.id) > 0) { mancanti += res.get(e.id); persi.add(e.id); }
  }
  return { quote, mancanti, persi };
}

// Una materia alla volta, con quote lunghe: serve quando il tempo è poco.
// verso: quali giornate riempire per prime (le più vicine all'appello, le più libere, le più strette).
function riempi(materie, giorni, minimo, verso) {
  const cap = new Map(giorni);
  const usate = new Map();
  const quote = new Map();
  let mancanti = 0;
  const persi = new Set();
  for (const e of materie) {
    let r = e.residuo;
    const sue = new Map();
    quote.set(e.id, sue);
    const tardi = (a, b) => (a < b ? 1 : -1);
    const criterio = verso === 'pieni' ? (a, b) => cap.get(b) - cap.get(a) || tardi(a, b)
      : verso === 'stretti' ? (a, b) => cap.get(a) - cap.get(b) || tardi(a, b) : tardi;
    while (r > 0) {
      const liberi = [...cap.keys()].filter((d) => d < e.data && !sue.has(d) && (usate.get(d) ?? 0) < MATERIE_GIORNO && cap.get(d) >= minimo(e));
      if (!liberi.length) break;
      const d = liberi.sort(criterio)[0];
      let m = Math.max(minimo(e), Math.min(r, cap.get(d)));
      const resto = r - m;
      if (resto > 0 && resto < minimo(e) && liberi.length > 1 && m - (minimo(e) - resto) >= minimo(e)) m -= minimo(e) - resto;
      sue.set(d, m);
      cap.set(d, cap.get(d) - m);
      usate.set(d, (usate.get(d) ?? 0) + 1);
      r -= m;
    }
    for (const [d, gia] of sue) {
      const m = Math.min(r, cap.get(d));
      if (m <= 0) continue;
      sue.set(d, gia + m);
      cap.set(d, cap.get(d) - m);
      r -= m;
    }
    if (r > 0) { mancanti += r; persi.add(e.id); }
  }
  return { quote, mancanti, persi };
}

// Pochi ordini fissi delle materie; si ferma al primo che perde al massimo `obiettivo` minuti, altrimenti dà il migliore.
const ORDINI = [ordina, (a, b) => b.residuo - a.residuo || ordina(a, b), (a, b) => (b.cfu ?? 0) - (a.cfu ?? 0) || ordina(a, b), (a, b) => ordina(b, a)];
function riempiMeglio(materie, giorni, minimo, obiettivo) {
  let meglio = null;
  for (const ordine of ORDINI) {
    const elenco = [...materie].sort(ordine);
    for (const verso of ['tardi', 'pieni', 'stretti']) {
      const r = riempi(elenco, giorni, minimo, verso);
      if (!meglio || r.mancanti < meglio.mancanti) meglio = r;
      if (meglio.mancanti <= obiettivo) return meglio;
    }
  }
  return meglio;
}

// Il ripiego riempie dall'appello all'indietro e lascerebbe vuoti i primi giorni: le quote si spostano intere nel
// primo giorno libero. Stesse ore e stesse durate, solo prima.
function anticipa(quote, materie, giorni) {
  const cap = new Map(giorni);
  const usate = new Map();
  for (const q of quote.values()) for (const [d, m] of q) { cap.set(d, cap.get(d) - m); usate.set(d, (usate.get(d) ?? 0) + 1); }
  const date = [...giorni.keys()];
  const tutte = materie.flatMap((e) => [...quote.get(e.id).keys()].map((d) => [e, d]))
    .sort(([a, x], [b, y]) => x.localeCompare(y) || ordina(a, b));
  for (const [e, d] of tutte) {
    const q = quote.get(e.id);
    const m = q.get(d);
    const g = date.find((x) => x < d && !q.has(x) && cap.get(x) >= m && (usate.get(x) ?? 0) < MATERIE_GIORNO);
    if (!g) continue;
    q.delete(d);
    q.set(g, m);
    cap.set(d, cap.get(d) + m);
    cap.set(g, cap.get(g) - m);
    usate.set(d, usate.get(d) - 1);
    usate.set(g, (usate.get(g) ?? 0) + 1);
  }
}

// Minimo per CFU intero finché non costa ore; scende a 60 solo per le materie che le perderebbero, poi per tutte.
function distribuisci(materie, giorni, oggi) {
  // quello che si perde comunque, anche con 60 minuti per tutti
  const obiettivo = riempiMeglio(materie, giorni, () => MINIMO_ASSOLUTO, 0).mancanti;
  const ridotti = new Set();
  const minimo = (e) => (ridotti.has(e.id) ? MINIMO_ASSOLUTO : minimoGiorno(e.cfu));
  for (;;) {
    let p = equilibrato(materie, giorni, minimo, oggi);
    if (p.mancanti <= obiettivo) return { ...p, minimo };
    p = riempiMeglio(materie, giorni, minimo, obiettivo);
    anticipa(p.quote, materie, giorni);
    if (p.mancanti <= obiettivo) return { ...p, minimo };
    const nuovi = [...p.persi].filter((id) => !ridotti.has(id) && minimoGiorno(materie.find((e) => e.id === id).cfu) > MINIMO_ASSOLUTO);
    for (const id of nuovi.length ? nuovi : materie.map((e) => e.id)) ridotti.add(id);
  }
}

// Le ore saltate non sono un debito: restano nel residuo (fabbisogno − fatto) e il piano le ridistribuisce nei giorni
// che restano. Nessun blocco 'recupero': non interrompono le altre materie.
// scelti: [{ esameId, minuti }] "oggi preferisco studiare…": oggi, con le stesse regole
// (parte del residuo, mai oltre la capacità di oggi). L'esame lasciato riprende le sue ore nei giorni dopo.
// Il ripasso (tipo 'ripasso') parte quando lo studio dell'esame è completo e non conta nel fabbisogno.
// Ore saltate oltre questa soglia: lo studente viene avvisato (oggi.js avvisoSaltati).
export const SALTATI_ALLARME_MIN = 240;
export function costruisciPiano({ esami, oggi, liberi, fattiMin = {}, scelti = [] }) {
  const scaduti = esami.filter((e) => e.data <= oggi).map((e) => e.id);
  const attivi = esami.filter((e) => e.data > oggi).sort(ordina);
  const cap = new Map();
  const capDi = (d) => { if (!cap.has(d)) cap.set(d, liberi(d)); return cap.get(d); };
  const blocchi = [];
  const rischi = [];
  const residui = new Map(attivi.map((e) => [e.id, Math.max(0, e.fabbisognoMin - (fattiMin[e.id] ?? 0))]));

  for (const x of scelti) {
    if (!residui.has(x.esameId)) continue;
    const m = Math.min(x.minuti, residui.get(x.esameId), capDi(oggi));
    if (m <= 0) continue;
    cap.set(oggi, capDi(oggi) - m);
    residui.set(x.esameId, residui.get(x.esameId) - m);
    const ex = blocchi.find((b) => b.esameId === x.esameId && b.tipo === 'scelto');
    if (ex) ex.minuti += m; else blocchi.push({ esameId: x.esameId, data: oggi, minuti: m, tipo: 'scelto', fatto: false });
  }

  const aggiungi = (id, data, tipo, m, extra = {}) => {
    cap.set(data, capDi(data) - m);
    const ex = blocchi.find((b) => b.esameId === id && b.data === data && b.tipo === tipo);
    if (ex) ex.minuti += m; else blocchi.push({ esameId: id, data, minuti: m, tipo, fatto: false, ...extra });
  };

  // Studio: quote per materia, solo nei giorni con almeno un'ora libera. Solo lo studio consuma il residuo.
  if (attivi.length) {
    const materie = attivi.map((e) => ({ id: e.id, data: e.data, cfu: e.cfu, residuo: residui.get(e.id) }));
    const giorni = new Map(eachDay(oggi, addDays(attivi.at(-1).data, -1)).map((d) => [d, capDi(d)]).filter(([, c]) => c >= MINIMO_ASSOLUTO));
    const { quote, minimo } = distribuisci(materie, giorni, oggi);
    for (const e of materie) {
      let r = e.residuo;
      for (const [data, messi] of [...quote.get(e.id)].sort()) {
        if (r <= 0) break;
        // ultimo pezzo sotto il minimo: si arrotonda al minimo, mai oltre, e lo si dichiara in arrotondatoMin
        const minuti = Math.min(messi, Math.max(r, minimo(e)));
        const arrotondatoMin = Math.max(0, minuti - r);
        r -= minuti - arrotondatoMin;
        aggiungi(e.id, data, 'studio', minuti, { arrotondatoMin, minimoRidotto: minuti < minimoGiorno(e.cfu) });
      }
      residui.set(e.id, r);
    }
  }

  // Ripasso: appena lo studio dell'esame è completo, ogni giorno fino all'appello, negli ultimi RIPASSO_FINO giorni.
  // Non conta nel fabbisogno: sono ore dedicate al ripasso.
  for (const e of attivi) {
    const forma = FORMA[e.tipo];
    if (forma.provaGiorniPrima) {
      const d = addDays(e.data, -forma.provaGiorniPrima);
      const m = Math.min(forma.bloccoMin, capDi(d));
      if (d >= oggi && m > 0) aggiungi(e.id, d, 'prova', m);
    }
    if (residui.get(e.id) > 0) continue;
    const ultimoStudio = blocchi.filter((b) => b.esameId === e.id && b.tipo === 'studio').reduce((t, b) => (b.data > t ? b.data : t), addDays(oggi, -1));
    const inizio = [oggi, addDays(ultimoStudio, 1), addDays(e.data, -RIPASSO_FINO)].reduce((a, b) => (b > a ? b : a));
    for (const d of eachDay(inizio, addDays(e.data, -1))) {
      const m = Math.min(forma.bloccoMin, capDi(d));
      if (m > 0) aggiungi(e.id, d, 'ripasso', m);
    }
  }

  for (const e of attivi) if (residui.get(e.id) > 0) rischi.push({ esameId: e.id, mancantiMin: residui.get(e.id) });
  blocchi.sort((a, b) => a.data.localeCompare(b.data) || a.esameId.localeCompare(b.esameId) || a.tipo.localeCompare(b.tipo) || (a.daData ?? '').localeCompare(b.daData ?? ''));
  return { blocchi, rischi, scaduti };
}

export const daRecuperare = ({ pianificati, oggi }) => pianificati.filter((b) => b.data < oggi && !b.fatto);
