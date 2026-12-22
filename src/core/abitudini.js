// Pasti: niente orario nella giornata, conta solo la durata, tolta dal tempo libero di ogni giorno.
// Dati: imp.pastiAbituali = { pranzo: { daMin, aMin }, cena: { daMin, aMin } } (formato di sempre; vale la differenza).
export const BASE_PASTI = { pranzo: { daMin: 780, aMin: 825 }, cena: { daMin: 1200, aMin: 1245 } }; // 45 minuti l'uno

export const basePasti = (imp = {}) => ({ ...BASE_PASTI, ...(imp.pastiAbituali ?? {}) });

// Minuti al giorno da togliere per pranzo e cena.
export const minutiPasti = (imp = {}) => Object.values(basePasti(imp)).reduce((t, p) => t + Math.max(0, p.aMin - p.daMin), 0);

export function cambiaDurata(imp, fascia, minuti) {
  const base = basePasti(imp);
  return { pastiAbituali: { ...base, [fascia]: { daMin: base[fascia].daMin, aMin: base[fascia].daMin + minuti } } };
}
