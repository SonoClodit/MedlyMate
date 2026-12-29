// Quanto studiare per un esame. Le ore per CFU vengono dal Maximum Preparation Engine (src/core/mpe, taratura/MPE.md);
// ORE_PER_CFU resta il valore di ripiego quando un esame non ne porta.
export const ORE_PER_CFU = 15;
// Moduli in TAF F del piano (tirocini, laboratori): soprattutto pratica, poca teoria da preparare per l'esame.
// Mai zero: sottostimare lo studio è l'errore peggiore. Da tarare come ORE_PER_CFU.
export const ORE_PER_CFU_PRATICO = 3;

// Pagine di materiale indicate dallo studente: correggono la base per CFU. Pagine attese = CFU di teoria ×
// PAGINE_PER_CFU (tirocini e laboratori non hanno pagine).
// Valore iniziale, da calibrare con dati veri: è l'unico posto in cui è scritto. Il fattore è limitato, così un
// numero sbagliato non stravolge le ore. Senza pagine vale 1: il calcolo non cambia.
export const PAGINE_PER_CFU = 25;
export const FATTORE_PAGINE_MIN = 1; // le pagine solo aggiungono ore: mai sotto la base dei CFU (studio individuale UniTS)
export const FATTORE_PAGINE_MAX = 1.3;
// sotto questo totale un esame non scende per le pagine lette (uguale alla quota minima di quote.js)
const RESTO_MINIMO_MIN = 60;

// I tipi di studio ammessi. Quanto ripasso fare dipende dai CFU (ripasso.js), non dal tipo.
export const FORMA = {
  mnemonico: {},
  pratico: {},
  misto: {},
};

const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));

export const cfuTeorici = (cfu, cfuPratici = 0) => Math.max(0, cfu - Math.max(0, cfuPratici));
// cfu = solo quelli di teoria
export const fattorePagine = (cfu, pagine) => (pagine > 0 && cfu > 0 ? clamp(pagine / (cfu * PAGINE_PER_CFU), FATTORE_PAGINE_MIN, FATTORE_PAGINE_MAX) : 1);

// Le pagine già lette riducono quello che resta: il totale diventa studio fatto + la parte di teoria non ancora letta
// + la pratica. Non si somma al tempo studiato (si tiene il residuo minore dei due, mai la somma delle riduzioni)
// e non supera mai il totale di partenza. Senza il numero di pagine le pagine lette non contano.
export function fabbisognoConPagineLette({ fabbisognoMin: base, praticaMin = 0, pagine = 0, lette = 0, fattiMin = 0 }) {
  if (!(pagine > 0) || !(lette > 0)) return base;
  const teoria = Math.max(0, base - praticaMin);
  const resta = Math.ceil((teoria * Math.max(0, pagine - lette)) / pagine) + Math.min(base, praticaMin);
  return Math.min(base, Math.max(RESTO_MINIMO_MIN, fattiMin + resta));
}

export function stimaOre({ cfu, cfuPratici = 0, tipo, fattore = 1, orePerCfu = ORE_PER_CFU }) {
  if (!FORMA[tipo]) throw new Error('tipo di studio non valido');
  const pratici = Math.min(cfu, Math.max(0, cfuPratici));
  return { oreTotali: ((cfu - pratici) * orePerCfu + pratici * ORE_PER_CFU_PRATICO) * fattore, forma: FORMA[tipo] };
}

export const ricalibra = ({ previste, effettive }) => clamp(effettive / previste, 0.5, 2);

export function fattoreUtente(registri) {
  if (!registri.length) return 1;
  return registri.reduce((s, r) => s + ricalibra(r), 0) / registri.length;
}

export function fabbisognoMin({ cfu, cfuPratici = 0, tipo, fattore = 1, registri = [], orePerCfu = ORE_PER_CFU, pagine = 0 }) {
  const f = fattore * fattoreUtente(registri);
  return Math.round(stimaOre({ cfu, cfuPratici, tipo, fattore: f, orePerCfu }).oreTotali * fattorePagine(cfuTeorici(cfu, cfuPratici), pagine) * 60);
}
