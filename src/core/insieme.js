// Studiare insieme: cosa vedono gli amici della mia sessione Focus (solo se studio o sono in pausa e da quando,
// mai l'esame) e come si legge la loro. Il bonus lo calcola il database (supabase/gioco.sql, bonus_insieme).
import { formatoDurata } from './testi.js';

export const VECCHIO_MS = 2 * 60_000; // oltre 2 minuti senza segno di vita l'amico non è più in Focus

// presenza: { stato: 'studio'|'pausa', inizio: ISO } → { inStudio, inPausa, daMin, testo } o null
export function statoAmico(presenza, adesso = Date.now()) {
  if (!presenza?.inizio || !['studio', 'pausa'].includes(presenza.stato)) return null;
  const daMin = Math.max(0, Math.round((adesso - Date.parse(presenza.inizio)) / 60_000));
  const inPausa = presenza.stato === 'pausa';
  return { inStudio: true, inPausa, daMin, testo: inPausa ? `In pausa · in Focus da ${formatoDurata(daMin)}` : `Studia da ${formatoDurata(daMin)}` };
}

// Dalla mia sessione Focus aperta (src/core/focus.js) a quello che mando agli amici; null = nessuna sessione.
export function presenzaDaSessione(s) {
  if (!s || !['attiva', 'pausa'].includes(s.stato)) return null;
  return { stato: s.stato === 'pausa' ? 'pausa' : 'studio', inizio: new Date(s.inizio).toISOString() };
}
