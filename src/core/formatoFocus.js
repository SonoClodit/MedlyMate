// Modalità di Focus preferita (impostazioni.formatoFocus, scelta in Profilo: 'libero' | 'obiettivo' | 'cicli') e
// durata dei cicli (impostazioni.cicloFocus, scelta in Focus). Le impostazioni sono già sincronizzate.
// I vecchi valori con la durata nel nome ('cicli-25-5', 'cicli-50-10') si leggono come 'cicli' senza perderla.
const CICLO_PREDEFINITO = { studioMin: 50, pausaMin: 10 };

export function preferenzaFocus(imp = {}) {
  const f = imp.formatoFocus;
  // valori che non esistono più: i cicli restano cicli, il resto è «Obiettivo» (la scelta predefinita del Profilo)
  const modo = !f ? null : f === 'libero' ? 'libero' : String(f).startsWith('cicli') ? 'cicli' : 'obiettivo';
  const [, studio, pausa] = /^cicli-(\d+)-(\d+)$/.exec(f ?? '') ?? [];
  const valido = (c) => (c?.studioMin > 0 && c?.pausaMin > 0 ? { studioMin: c.studioMin, pausaMin: c.pausaMin } : null);
  return { modo, ciclo: valido(imp.cicloFocus) ?? valido({ studioMin: Number(studio), pausaMin: Number(pausa) }) ?? { ...CICLO_PREDEFINITO } };
}

// Come parte una sessione avviata da Oggi o dall'Ospedale; `minuti` = quanto resta della quota di oggi.
export function avvioDaPreferenza(imp, minuti) {
  const { modo, ciclo } = preferenzaFocus(imp);
  if (modo === 'cicli') return { modo: 'cicli', ciclo };
  if (modo !== 'libero' && minuti) return { modo: 'programmato', obiettivoMin: minuti };
  return { modo: 'libero' };
}
