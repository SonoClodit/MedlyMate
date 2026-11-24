import { eachDay, weekdayOf } from './dates.js';

export const INIZIO_MIN = 8 * 60; // giornata utile 08:00–22:00
export const FINE_MIN = 22 * 60;
export const MARGINE_MIN = 30; // prima e dopo ogni impegno: spostarsi, mangiare
export const MINIMO_MIN = 30; // un buco più corto non serve per studiare

// Finestre in cui si può studiare in un giorno, [daMin, aMin]. Regole uniche per piano e schermata Oggi:
// margine attorno a ogni impegno, mai prima del primo impegno (ci si prepara e si raggiunge la sede),
// buchi sotto MINIMO_MIN scartati. Le occupazioni annullate non contano.
export function finestreStudio(occupazioni, { margineMin = MARGINE_MIN, minimoMin = MINIMO_MIN } = {}) {
  const valide = occupazioni.filter((o) => o.stato !== 'annullata');
  const occupati = valide
    .map((o) => [Math.max(INIZIO_MIN, o.daMin - margineMin), Math.min(FINE_MIN, o.aMin + margineMin)])
    .filter(([a, b]) => b > a)
    .sort((x, y) => x[0] - y[0]);
  const buchi = [];
  let t = INIZIO_MIN;
  for (const [a, b] of occupati) {
    if (a > t) buchi.push([t, a]);
    t = Math.max(t, b);
  }
  if (FINE_MIN > t) buchi.push([t, FINE_MIN]);
  const primoInizio = valide.length ? Math.min(...valide.map((o) => o.daMin)) : -Infinity;
  return buchi.filter(([a, b]) => b > primoInizio && b - a >= minimoMin);
}

export function espandiTirocinio({ reparto, dal, al, giorni, esclusi = [], daMin, aMin }) {
  return eachDay(dal, al)
    .filter((d) => giorni.includes(weekdayOf(d)) && !esclusi.includes(d))
    .map((data) => ({ data, daMin, aMin, tipo: 'tirocinio', titolo: reparto }));
}

export function minutiLiberi(data, oreStudio, occupazioni) {
  const studiabili = finestreStudio(occupazioni.filter((o) => o.data === data)).reduce((s, [a, b]) => s + (b - a), 0);
  const tetto = (oreStudio[weekdayOf(data)] ?? 0) * 60;
  return Math.max(0, Math.min(tetto, studiabili));
}

// Controllo del tirocinio inserito a mano: un messaggio per lo studente, oppure null se va bene.
export function validaTirocinio({ reparto, dal, al, giorni, daMin, aMin }) {
  if (!reparto?.trim()) return 'Scrivi il reparto';
  if (!dal || !al) return 'Indica le date di inizio e fine';
  if (al < dal) return 'La data di fine viene prima di quella di inizio';
  if (!giorni?.length) return 'Scegli almeno un giorno della settimana';
  if (!(aMin > daMin)) return 'L’orario di fine deve venire dopo quello di inizio';
  return null;
}
