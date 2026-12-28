// Come si dividono le ore di studio tra gli esami, giorno per giorno. Regole: docs/distribuzione-piano/README.md.
// Ogni giorno una materia principale (circa 2/3) e una seconda (circa 1/3); le scadenze vincono sulla proporzione.
// Solo minuti, mai orari. materie: { id, data, cfu, cfuPratici, residuo, difficolta, prioritario }, già in ordine di data;
// giorni: Map(giorno → minuti liberi, solo quelli con almeno 60).
import { addDays, daysBetween } from './dates.js';
import { MINIMO_ASSOLUTO, QUOTA_MINIMA } from './quote.js';
import { giorniRipasso } from './ripasso.js';

export const MATERIE_GIORNO = 3;
const DUE_MATERIE_DA = 2 * QUOTA_MINIMA; // sotto, una materia sola al giorno
const ATTESA_BREVE = 3; // giorni: nelle giornate corte la seconda torna almeno così spesso
const PRECEDENZA = { leggero: 0.8, normale: 1, pesante: 1.25 };
const mezzora = (m) => Math.round(m / 30) * 30;
const somma = (it) => { let t = 0; for (const x of it) t += x; return t; };

// Ripasso tenuto libero negli ultimi giorni di ogni esame, dal giorno prima dell'appello all'indietro.
export function riservaRipasso(materie, giorni, quanto) {
  const cap = new Map(giorni);
  const quote = [];
  for (const e of materie) {
    let r = quanto(e);
    const dal = addDays(e.data, -giorniRipasso(e.cfu, e.cfuPratici));
    for (const d of [...cap.keys()].filter((g) => g >= dal && g < e.data).reverse()) {
      if (r <= 0) break;
      if (cap.get(d) < MINIMO_ASSOLUTO) continue;
      // mai un pezzo sotto l'ora, e se in giornata avanza meno di un'ora (inutile per lo studio) va al ripasso
      let m = Math.min(cap.get(d), Math.max(r, MINIMO_ASSOLUTO));
      if (cap.get(d) - m < MINIMO_ASSOLUTO) m = cap.get(d);
      quote.push({ id: e.id, data: d, minuti: m });
      cap.set(d, cap.get(d) - m);
      r -= m;
    }
  }
  return { cap: new Map([...cap].filter(([, c]) => c >= MINIMO_ASSOLUTO)), quote };
}

// Quante ore di ogni esame ci stanno: prima quello con la priorità, poi in ordine di appello.
export function oreCheEntrano(materie, giorni) {
  const spazio = materie.map((e) => somma([...giorni].filter(([d]) => d < e.data).map(([, c]) => c)));
  const presi = materie.map(() => 0);
  const ordine = materie.map((_, i) => i).sort((a, b) => Boolean(materie[b].prioritario) - Boolean(materie[a].prioritario) || a - b);
  for (const i of ordine) {
    let libero = materie[i].residuo;
    for (let f = 0; f < materie.length; f++) {
      if (materie[f].data < materie[i].data) continue;
      libero = Math.min(libero, spazio[f] - somma(presi.filter((_, j) => materie[j].data <= materie[f].data)));
    }
    presi[i] = Math.max(0, libero);
  }
  return new Map(materie.map((e, i) => [e.id, presi[i]]));
}

function giornoPerGiorno(materie, giorni, ultimoStudio) {
  const cap = new Map(giorni);
  const date = [...cap.keys()];
  const res = new Map(materie.map((e) => [e.id, e.residuo]));
  const quote = new Map(materie.map((e) => [e.id, new Map()]));
  const usate = new Map();
  const ultimo = new Map(materie.map((e) => [e.id, ultimoStudio[e.id] ?? null]));
  const media = somma(materie.map((e) => e.cfu ?? 0)) / (materie.length || 1) || 1;
  const peso = (e) => Math.min(1.25, Math.max(0.8, Math.sqrt((e.cfu ?? media) / media))) * (PRECEDENZA[e.difficolta] ?? 1);
  // margine[i]: minuti che restano liberi prima dell'appello i, tolte le ore di chi deve finire entro quel giorno
  const margine = materie.map((x) => somma(date.filter((d) => d < x.data).map((d) => cap.get(d)))
    - somma(materie.filter((e) => e.data <= x.data).map((e) => e.residuo)));
  const permessi = (e, d) => materie.reduce((t, x, i) => (x.data > d && x.data < e.data ? Math.min(t, margine[i]) : t), Infinity);
  const tuttoIlMargine = (d) => materie.reduce((t, x, i) => (x.data > d ? Math.min(t, margine[i]) : t), Infinity);

  // m: minuti messi in giornata; quelli oltre il residuo (arrotondamento) consumano margine per tutti
  const metti = (e, d, m) => {
    const q = quote.get(e.id);
    if (!q.has(d)) usate.set(d, (usate.get(d) ?? 0) + 1);
    q.set(d, (q.get(d) ?? 0) + m);
    const utili = Math.min(m, res.get(e.id));
    res.set(e.id, res.get(e.id) - utili);
    cap.set(d, cap.get(d) - m);
    materie.forEach((x, i) => { if (x.data > d) margine[i] -= x.data < e.data ? m : m - utili; });
  };
  // quanto dare a `e` nel giorno d, volendo `voluti`: senza lasciare avanzi troppo corti
  const quota = (e, d, voluti) => {
    const r = res.get(e.id);
    const max = Math.min(cap.get(d), permessi(e, d));
    const gia = quote.get(e.id).has(d);
    if (r <= 0 || max <= 0 || (!gia && max < MINIMO_ASSOLUTO)) return 0;
    if (gia) {
      const m = Math.min(max, r, voluti);
      const corto = r - m > 0 && r - m < QUOTA_MINIMA ? QUOTA_MINIMA - (r - m) : 0;
      return tuttoIlMargine(d) >= corto ? Math.max(0, m - corto) : m;
    }
    if (r < QUOTA_MINIMA) {
      const m = Math.min(max, r + Math.max(0, Math.min(QUOTA_MINIMA - r, tuttoIlMargine(d))));
      return m < MINIMO_ASSOLUTO ? 0 : m;
    }
    let m = Math.min(max, r, Math.max(voluti, QUOTA_MINIMA));
    const resto = r - m;
    if (resto > 0 && resto < QUOTA_MINIMA) m = max >= r ? r : m - (QUOTA_MINIMA - resto) >= QUOTA_MINIMA ? m - (QUOTA_MINIMA - resto) : m;
    return m;
  };

  for (const d of date) {
    const c = cap.get(d);
    const urgenza = (e) => (res.get(e.id) / daysBetween(d, e.data)) * peso(e);
    const attesa = (e) => (ultimo.get(e.id) ? daysBetween(ultimo.get(e.id), d) : ATTESA_BREVE);
    // Chi ha l'appello più avanti usa il margine degli appelli prima del suo: lo si distribuisce fino a quel giorno,
    // tornando ogni tanto, invece di spenderlo subito e sparire per settimane.
    const visita = c < DUE_MATERIE_DA ? c : Math.max(QUOTA_MINIMA, mezzora(c / 3));
    const ogni = (e) => materie.reduce((t, x, i) => (x.data > d && x.data < e.data && res.get(x.id) > 0 ? Math.max(t, (daysBetween(d, x.data) * visita) / Math.max(1, margine[i])) : t), 0);
    const tocca = (e) => !ultimo.get(e.id) || daysBetween(ultimo.get(e.id), d) >= Math.ceil(ogni(e));
    const aperte = materie.filter((e) => e.data > d && tocca(e) && quota(e, d, QUOTA_MINIMA) >= Math.min(QUOTA_MINIMA, c, Math.max(MINIMO_ASSOLUTO, res.get(e.id))))
      .sort((a, b) => urgenza(b) - urgenza(a));
    let [principale, ...altre] = aperte;
    let seconda = altre.sort((a, b) => urgenza(b) * attesa(b) - urgenza(a) * attesa(a))[0];
    if (seconda && c < DUE_MATERIE_DA) {
      if (attesa(seconda) >= ATTESA_BREVE && attesa(principale) < ATTESA_BREVE) principale = seconda;
      seconda = null;
    }
    const parteSeconda = seconda ? quota(seconda, d, mezzora(c / 3)) : 0;
    if (principale) {
      const m = quota(principale, d, c - parteSeconda);
      if (m > 0) metti(principale, d, Math.min(m, c));
    }
    if (seconda) { const m = quota(seconda, d, parteSeconda); if (m >= MINIMO_ASSOLUTO) metti(seconda, d, m); }
    // quello che resta della giornata: prima chi c'è già, poi un'altra materia se ci sta una quota
    for (const e of [principale, seconda, ...materie]) {
      if (!e || e.data <= d || cap.get(d) <= 0) continue;
      const gia = quote.get(e.id).has(d);
      if (!gia && ((usate.get(d) ?? 0) >= MATERIE_GIORNO || cap.get(d) < MINIMO_ASSOLUTO)) continue;
      const m = quota(e, d, cap.get(d));
      if (m > 0 && (gia || m >= Math.min(QUOTA_MINIMA, res.get(e.id)))) metti(e, d, m);
    }
    for (const e of materie) if (quote.get(e.id).has(d)) ultimo.set(e.id, d);
    materie.forEach((x, i) => { if (x.data > d) margine[i] -= cap.get(d); }); // il tempo non usato è passato
  }

  // avanzi: dove c'è ancora posto prima dell'appello, partendo dai giorni più vicini
  for (const e of materie) {
    const indietro = date.filter((d) => d < e.data).reverse();
    for (const d of indietro) if (res.get(e.id) > 0 && quote.get(e.id).has(d) && cap.get(d) > 0) metti(e, d, Math.min(res.get(e.id), cap.get(d)));
    for (const d of indietro) {
      if (res.get(e.id) <= 0 || quote.get(e.id).has(d) || cap.get(d) < MINIMO_ASSOLUTO || (usate.get(d) ?? 0) >= MATERIE_GIORNO) continue;
      metti(e, d, Math.min(cap.get(d), Math.max(res.get(e.id), QUOTA_MINIMA)));
    }
  }
  // ultimi minuti rimasti fuori: un'altra materia si sposta dove c'è ancora posto e lascia il suo
  for (const e of materie) for (const x of materie) {
    if (x.id === e.id) continue;
    for (const d1 of quote.get(e.id).keys()) for (const d2 of quote.get(x.id).keys()) {
      const k = Math.min(res.get(e.id), cap.get(d2), (quote.get(x.id).get(d1) ?? 0) - MINIMO_ASSOLUTO);
      if (d1 === d2 || k <= 0) continue;
      quote.get(x.id).set(d1, quote.get(x.id).get(d1) - k);
      quote.get(x.id).set(d2, quote.get(x.id).get(d2) + k);
      quote.get(e.id).set(d1, quote.get(e.id).get(d1) + k);
      cap.set(d2, cap.get(d2) - k);
      res.set(e.id, res.get(e.id) - k);
    }
  }
  return { quote, mancanti: somma(res.values()) };
}

// Rete di sicurezza: una materia alla volta con quote lunghe. Si usa solo se il piano normale lascia fuori ore che
// qui invece entrano (giornate corte e scadenze ravvicinate).
function unaAllaVolta(materie, giorni, minimo, criterio) {
  const cap = new Map(giorni);
  const usate = new Map();
  const quote = new Map(materie.map((e) => [e.id, new Map()]));
  let mancanti = 0;
  for (const e of materie) {
    let r = e.residuo;
    const sue = quote.get(e.id);
    const tardi = (a, b) => (a < b ? 1 : -1);
    while (r > 0) {
      const liberi = [...cap.keys()].filter((d) => d < e.data && !sue.has(d) && (usate.get(d) ?? 0) < MATERIE_GIORNO && cap.get(d) >= minimo);
      if (!liberi.length) break;
      const d = liberi.sort((a, b) => criterio * (cap.get(b) - cap.get(a)) || tardi(a, b))[0];
      let m = Math.max(minimo, Math.min(r, cap.get(d)));
      const resto = r - m;
      if (resto > 0 && resto < minimo && liberi.length > 1 && m - (minimo - resto) >= minimo) m -= minimo - resto;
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
    mancanti += Math.max(0, r);
  }
  return { quote, mancanti };
}

// Il ripiego riempie dall'appello all'indietro e lascerebbe vuoti i primi giorni: le quote si spostano intere nel
// primo giorno libero. Stesse ore e stesse durate, solo prima.
function anticipa(quote, materie, giorni) {
  const cap = new Map(giorni);
  const usate = new Map();
  for (const q of quote.values()) for (const [d, m] of q) { cap.set(d, cap.get(d) - m); usate.set(d, (usate.get(d) ?? 0) + 1); }
  const date = [...giorni.keys()];
  const tutte = materie.flatMap((e) => [...quote.get(e.id).keys()].map((d) => [e, d]))
    .sort(([a, x], [b, y]) => x.localeCompare(y) || (a.id < b.id ? -1 : 1));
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

const ORDINI = [() => 0, (a, b) => b.residuo - a.residuo, (a, b) => (b.cfu ?? 0) - (a.cfu ?? 0), (a, b) => (a.data < b.data ? 1 : -1)];
export function distribuisci(materie, giorni, ultimoStudio = {}) {
  const entrano = oreCheEntrano(materie, giorni);
  const ridotte = materie.map((e) => ({ ...e, residuo: entrano.get(e.id) }));
  let meglio = giornoPerGiorno(ridotte, giorni, ultimoStudio);
  if (meglio.mancanti > 0) {
    for (const minimo of [QUOTA_MINIMA, MINIMO_ASSOLUTO]) for (const ordine of ORDINI) for (const criterio of [0, 1, -1]) {
      if (meglio.mancanti <= 0) return meglio;
      const p = unaAllaVolta([...ridotte].sort(ordine), giorni, minimo, criterio);
      if (p.mancanti < meglio.mancanti) { anticipa(p.quote, materie, giorni); meglio = p; }
    }
  }
  return meglio;
}
