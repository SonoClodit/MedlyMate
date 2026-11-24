// Quanto studiare per un esame. Valori di partenza da calibrare con esami passati (Task 12).
export const ORE_PER_CFU = 15;

export const FORMA = {
  mnemonico: { bloccoMin: 45, ripassiGiorni: [1, 3, 7] },
  pratico: { bloccoMin: 90, provaGiorniPrima: 3 },
  misto: { bloccoMin: 60, ripassiGiorni: [2, 7], provaGiorniPrima: 2 },
};

const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));

export function stimaOre({ cfu, tipo, fattore = 1 }) {
  if (!FORMA[tipo]) throw new Error('tipo di studio non valido');
  return { oreTotali: cfu * ORE_PER_CFU * fattore, forma: FORMA[tipo] };
}

export const ricalibra = ({ previste, effettive }) => clamp(effettive / previste, 0.5, 2);

export function fattoreUtente(registri) {
  if (!registri.length) return 1;
  return registri.reduce((s, r) => s + ricalibra(r), 0) / registri.length;
}

export function fabbisognoMin({ cfu, tipo, fattore = 1, registri = [] }) {
  const f = fattore * fattoreUtente(registri);
  return Math.round(stimaOre({ cfu, tipo, fattore: f }).oreTotali * 60);
}
