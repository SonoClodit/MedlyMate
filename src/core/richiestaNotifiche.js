// Quando chiedere di attivare le notifiche. Il foglio resta obbligatorio (senza notifiche il buongiorno, il ripasso e
// l'in bocca al lupo non arrivano), ma si apre solo quando c'è qualcosa da annunciare, cioè con almeno un appello
// scelto. Chi sceglie "Continua senza notifiche" non lo rivede più su questo dispositivo (si riattivano da
// Profilo › Notifiche); chi dice "Non ora" non lo rivede per 3 giorni la prima volta e per 7 le volte dopo.
import { addDays } from './dates.js';

export const GIORNI_NON_ORA = [3, 7];

// stato: 'attive' | 'da-attivare' | 'aggiungi-home' | 'negate' | 'non-supportate' | null (ancora da leggere)
export function daChiedereNotifiche({ configurato, conAppelli, stato, inFocus, oggi, nonOraFinoA, senzaNotifiche = false }) {
  if (senzaNotifiche || !configurato || !conAppelli || inFocus) return false;
  if (!['da-attivare', 'negate', 'aggiungi-home'].includes(stato)) return false;
  return !(nonOraFinoA && oggi < nonOraFinoA);
}

export function dopoNonOra({ oggi, volte = 0 }) {
  const giorni = GIORNI_NON_ORA[Math.min(volte, GIORNI_NON_ORA.length - 1)];
  return { nonOraFinoA: addDays(oggi, giorni), volte: volte + 1 };
}
