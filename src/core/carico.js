// Quanto studiare per un esame. Le ore per CFU vengono dalla taratura (src/core/taraturacarico.js: sondaggio sul
// 1° anno, per esame o per tipo); ORE_PER_CFU resta il valore di ripiego quando un esame non ne porta.
export const ORE_PER_CFU = 15;
// Moduli in TAF F del piano (tirocini, laboratori): soprattutto pratica, poca teoria da preparare per l'esame.
// Mai zero: sottostimare lo studio è l'errore peggiore. Da tarare come ORE_PER_CFU.
export const ORE_PER_CFU_PRATICO = 3;

export const FORMA = {
  mnemonico: { bloccoMin: 45, ripassiGiorni: [1, 3, 7] },
  pratico: { bloccoMin: 90, provaGiorniPrima: 3 },
  misto: { bloccoMin: 60, ripassiGiorni: [2, 7], provaGiorniPrima: 2 },
};

const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));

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

export function fabbisognoMin({ cfu, cfuPratici = 0, tipo, fattore = 1, registri = [], orePerCfu = ORE_PER_CFU }) {
  const f = fattore * fattoreUtente(registri);
  return Math.round(stimaOre({ cfu, cfuPratici, tipo, fattore: f, orePerCfu }).oreTotali * 60);
}
