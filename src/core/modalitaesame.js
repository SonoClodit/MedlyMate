// Modalità esame: negli ultimi 7 giorni prima di un appello lo studio di quell'esame diventa ripasso finale
// (niente argomenti nuovi: ripetere, schemi, domande e prove d'esame), con un conto alla rovescia.
// Cambia solo come si presenta lo studio: minuti, giorni e id dei blocchi restano quelli del piano.
import { daysBetween } from './dates.js';

export const GIORNI_MODALITA = 7;

export function modalitaEsame(esami = [], oggi) {
  return esami
    .filter((e) => e.data && e.data > oggi && daysBetween(oggi, e.data) <= GIORNI_MODALITA)
    .map((e) => ({ ...e, giorni: daysBetween(oggi, e.data) }))
    .sort((a, b) => a.giorni - b.giorni || a.nome.localeCompare(b.nome));
}
