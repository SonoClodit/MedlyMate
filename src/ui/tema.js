// Tema: chiaro, scuro, automatico. Scelta salvata nel browser (se il browser lo permette).
const CHIAVE = 'medlymate.tema';
export const TEMI = ['light', 'dark', 'auto'];

export function temaSalvato() {
  try {
    const t = localStorage.getItem(CHIAVE);
    return TEMI.includes(t) ? t : 'auto';
  } catch { return 'auto'; }
}

export function applicaTema(tema) {
  const t = TEMI.includes(tema) ? tema : 'auto';
  document.documentElement.dataset.theme = t;
  try { localStorage.setItem(CHIAVE, t); } catch { /* navigazione privata: vale solo per questa visita */ }
}
