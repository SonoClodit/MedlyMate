// Modalità esame: nei giorni di ripasso prima di un appello (CFU ÷ 2, da 1 a 10: ripasso.js) un conto alla rovescia.
// Il "Ripasso finale" sono i blocchi di ripasso del piano; lo studio non ancora finito resta "Studio".
import { daysBetween } from './dates.js';
import { giorniRipasso } from './ripasso.js';

export function modalitaEsame(esami = [], oggi) {
  return esami
    .filter((e) => e.data && e.data > oggi)
    .map((e) => ({ ...e, giorni: daysBetween(oggi, e.data), totale: giorniRipasso(e.cfu, e.cfuPratici) }))
    .filter((e) => e.giorni <= e.totale)
    .sort((a, b) => a.giorni - b.giorni || a.nome.localeCompare(b.nome));
}
