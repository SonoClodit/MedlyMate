// Abitudini dai giorni passati: pranzo e cena che lo studente segna spesso diventano una proposta per oggi
// ("Di solito pranzi dalle 13:00 alle 13:45: lo aggiungo a oggi?"). È solo una statistica: niente entra nel piano
// finché lo studente non tocca "Aggiungi", e "Non oggi" la toglie per quel giorno.
// perGiorno = { 'AAAA-MM-GG': { eventi: [{ tipo: 'pasto', daMin, aMin }], pastiNo: ['pranzo' | 'cena'] } }
import { addDays } from './dates.js';

// Fasce in cui inizia il pasto (minuti dalla mezzanotte, estremi compresi).
export const FASCE_PASTI = { pranzo: [11 * 60, 15 * 60], cena: [18 * 60, 22 * 60 + 30] };
const GIORNI_STORICO = 14;   // le modifiche dei giorni restano 14 giorni (modificaGiorno)
const GIORNI_FREQUENZA = 7;
const VOLTE_MINIME = 3;

const inFascia = (fascia, e) => e?.tipo === 'pasto' && e.daMin >= FASCE_PASTI[fascia][0] && e.daMin <= FASCE_PASTI[fascia][1];
const cinque = (min) => Math.round(min / 5) * 5;
function mediana(valori) {
  const v = [...valori].sort((a, b) => a - b);
  const m = Math.floor(v.length / 2);
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
}

// oraMin: l'ora di adesso; un pasto già finito non si propone più.
export function pastiAbituali(perGiorno = {}, oggi, oraMin = 0) {
  const delGiorno = perGiorno[oggi] ?? {};
  const out = [];
  for (const fascia of Object.keys(FASCE_PASTI)) {
    if ((delGiorno.pastiNo ?? []).includes(fascia)) continue;
    if ((delGiorno.eventi ?? []).some((e) => inFascia(fascia, e))) continue;
    const visti = [];
    let recenti = 0;
    for (let n = 1; n <= GIORNI_STORICO; n++) {
      const e = (perGiorno[addDays(oggi, -n)]?.eventi ?? []).find((x) => inFascia(fascia, x));
      if (!e) continue;
      visti.push(e);
      if (n <= GIORNI_FREQUENZA) recenti += 1;
    }
    if (recenti < VOLTE_MINIME) continue;
    const daMin = cinque(mediana(visti.map((e) => e.daMin)));
    const aMin = daMin + Math.max(5, cinque(mediana(visti.map((e) => e.aMin - e.daMin))));
    if (oraMin >= aMin) continue;
    out.push({ pasto: fascia, daMin, aMin, giorni: recenti });
  }
  return out;
}

// "Non oggi": quel pasto non viene più proposto per questo giorno.
export function rifiutaPasto(giorno, fascia) {
  const no = giorno.pastiNo ?? [];
  return no.includes(fascia) ? giorno : { ...giorno, pastiNo: [...no, fascia] };
}
