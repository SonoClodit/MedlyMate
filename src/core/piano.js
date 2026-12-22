import { addDays, daysBetween, eachDay } from './dates.js';
import { ripassoPrevistoMin, giorniRipasso, RIPASSO_MASSIMO } from './ripasso.js';
import { minimoGiorno, MINIMO_ASSOLUTO } from './quote.js';
import { quoteRichiamo } from './richiamo.js';

const ordina = (a, b) => (a.data < b.data ? -1 : a.data > b.data ? 1 : a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

// Studio ogni giorno: al massimo MATERIE_GIORNO materie diverse, ognuna con una sola quota di almeno minimoGiorno(cfu).
// Il minimo scende (mai sotto 60 minuti) solo quando serve per non perdere ore.
export const MATERIE_GIORNO = 3;
// Lo studio finisce, se possibile, prima dei giorni di ripasso dell'esame (ripasso.js).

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
  // lo studio finisce prima del ripasso; se non c'è modo, una materia alla volta arriva fino all'appello
  const fine = new Map(materie.map((e) => {
    const f = addDays(e.data, -giorniRipasso(e.cfu, e.cfuPratici));
    return [e.id, f > oggi ? f : addDays(oggi, 1)];
  }));
  for (const e of materie) {
    if (fattibile({ residui: res, fine, cap })) break;
    fine.set(e.id, e.data);
  }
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
    if (p.mancanti <= obiettivo) return { ...p, minimo, ridotti };
    p = riempiMeglio(materie, giorni, minimo, obiettivo);
    anticipa(p.quote, materie, giorni);
    if (p.mancanti <= obiettivo) return { ...p, minimo, ridotti };
    const nuovi = [...p.persi].filter((id) => !ridotti.has(id) && minimoGiorno(materie.find((e) => e.id === id).cfu) > MINIMO_ASSOLUTO);
    for (const id of nuovi.length ? nuovi : materie.map((e) => e.id)) ridotti.add(id);
  }
}

// Minuti di ripasso nel tempo che resta: quote { id, data, minuti }. Giorni finali di ogni esame (da `inizio` in poi),
// almeno 60 minuti al giorno per esame. Al primo giro il previsto di tutti, ai successivi un altro previsto ciascuno.
function quoteRipasso(materie, capacita, inizio, giri) {
  const cap = new Map(capacita);
  const quote = new Map();
  for (let giro = 0; giro < giri; giro++) {
    for (const e of materie) {
      let resto = ripassoPrevistoMin(e.cfu, e.cfuPratici);
      const finestra = addDays(e.data, -giorniRipasso(e.cfu, e.cfuPratici));
      const dal = inizio(e) > finestra ? inizio(e) : finestra;
      const giorni = [...cap.keys()].filter((d) => d >= dal && d < e.data);
      let messi = 1;
      while (resto > 0 && messi > 0) {
        messi = 0;
        const aperti = giorni.filter((d) => cap.get(d) >= (quote.has(`${e.id}|${d}`) ? 1 : MINIMO_ASSOLUTO));
        for (const [i, data] of aperti.entries()) {
          const chiave = `${e.id}|${data}`;
          const min = quote.has(chiave) ? 1 : MINIMO_ASSOLUTO;
          const parte = Math.ceil(resto / (aperti.length - i) / 30) * 30;
          const m = Math.min(cap.get(data), resto, Math.max(min, parte));
          if (m < min) continue;
          const q = quote.get(chiave) ?? { id: e.id, data, minuti: 0 };
          q.minuti += m;
          quote.set(chiave, q);
          cap.set(data, cap.get(data) - m);
          resto -= m;
          messi += m;
        }
      }
    }
  }
  return [...quote.values()];
}

// Si prova il piano tenendo libero il ripasso previsto; vale solo se ogni esame perde le stesse ore e nessun altro
// minimo scende. Così i rischi non cambiano (e chi vuole solo le ore può saltare questo passo).
function conRiserva(materie, giorni, oggi, base) {
  const cap = new Map(giorni);
  for (const q of quoteRipasso(materie, cap, () => oggi, 1)) cap.set(q.data, cap.get(q.data) - q.minuti);
  const prova = distribuisci(materie, new Map([...cap].filter(([, c]) => c >= MINIMO_ASSOLUTO)), oggi);
  const persi = (p, e) => Math.max(0, e.residuo - [...p.quote.get(e.id).values()].reduce((t, m) => t + m, 0));
  const vale = materie.every((e) => persi(prova, e) === persi(base, e) && (!prova.ridotti.has(e.id) || base.ridotti.has(e.id)));
  return vale ? prova : base;
}

// Le ore saltate non sono un debito: restano nel residuo (fabbisogno − fatto) e il piano le ridistribuisce nei giorni
// che restano. Nessun blocco 'recupero': non interrompono le altre materie.
// scelti: [{ esameId, minuti }] "oggi preferisco studiare…": oggi, con le stesse regole
// (parte del residuo, mai oltre la capacità di oggi). L'esame lasciato riprende le sue ore nei giorni dopo.
// Il ripasso (tipo 'ripasso') parte quando lo studio dell'esame è completo e non conta nel fabbisogno.
// soloOre: servono solo i rischi (verdetti sugli appelli), si saltano riserva e ripasso.
// Ore saltate oltre questa soglia: lo studente viene avvisato (oggi.js avvisoSaltati).
export const SALTATI_ALLARME_MIN = 240;
export function costruisciPiano({ esami, oggi, liberi, fattiMin = {}, scelti = [], soloOre = false, richiami = null }) {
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
    const materie = attivi.map((e) => ({ id: e.id, data: e.data, cfu: e.cfu, cfuPratici: e.cfuPratici, residuo: residui.get(e.id) }));
    const giorni = new Map(eachDay(oggi, addDays(attivi.at(-1).data, -1)).map((d) => [d, capDi(d)]).filter(([, c]) => c >= MINIMO_ASSOLUTO));
    const base = distribuisci(materie, giorni, oggi);
    const { quote, minimo } = soloOre ? base : conRiserva(materie, giorni, oggi, base);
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

  // Ripasso finale per CFU, solo per gli esami con lo studio completo e solo nel tempo rimasto: prima il previsto
  // di tutti, poi fino al doppio. Parte dal giorno dopo l'ultimo studio. Quello che non ci sta non diventa un debito.
  const daRipassare = soloOre ? [] : attivi.filter((e) => !(residui.get(e.id) > 0));
  if (daRipassare.length) {
    const rimasta = new Map(eachDay(oggi, addDays(daRipassare.at(-1).data, -1)).map((d) => [d, capDi(d)]));
    const dopoLoStudio = (e) => blocchi.filter((b) => b.esameId === e.id && b.tipo !== 'ripasso')
      .reduce((t, b) => (b.data >= t ? addDays(b.data, 1) : t), oggi);
    for (const q of quoteRipasso(daRipassare, rimasta, dopoLoStudio, RIPASSO_MASSIMO)) aggiungi(q.id, q.data, 'ripasso', q.minuti);
  }

  for (const e of attivi) if (residui.get(e.id) > 0) rischi.push({ esameId: e.id, mancantiMin: residui.get(e.id) });
  // Richiami: per ultimi, solo nel tempo che avanza. Con ore a rischio, solo dopo l'ultimo appello a rischio.
  if (!soloOre) {
    const aRischio = new Set(rischi.map((r) => r.esameId));
    const dal = attivi.filter((e) => aRischio.has(e.id)).reduce((t, e) => (e.data > t ? e.data : t), oggi);
    for (const q of quoteRichiamo({ materie: attivi.filter((e) => !aRischio.has(e.id)), blocchi, oggi, dal, resta: capDi, storico: richiami ?? {} })) aggiungi(q.id, q.data, 'richiamo', q.minuti);
  }
  blocchi.sort((a, b) => a.data.localeCompare(b.data) || a.esameId.localeCompare(b.esameId) || a.tipo.localeCompare(b.tipo) || (a.daData ?? '').localeCompare(b.daData ?? ''));
  return { blocchi, rischi, scaduti };
}

export const daRecuperare = ({ pianificati, oggi }) => pianificati.filter((b) => b.data < oggi && !b.fatto);
