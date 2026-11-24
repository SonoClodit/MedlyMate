import { eachDay, weekdayOf } from './dates.js';

const FINESTRA_MIN = 14 * 60; // utile 08:00–22:00

export function espandiTirocinio({ reparto, dal, al, giorni, esclusi = [], daMin, aMin }) {
  return eachDay(dal, al)
    .filter((d) => giorni.includes(weekdayOf(d)) && !esclusi.includes(d))
    .map((data) => ({ data, daMin, aMin, tipo: 'tirocinio', titolo: reparto }));
}

export function minutiLiberi(data, oreStudio, occupazioni) {
  const occupati = occupazioni
    .filter((o) => o.data === data && o.stato !== 'annullata')
    .reduce((s, o) => s + (o.aMin - o.daMin), 0);
  const tetto = (oreStudio[weekdayOf(data)] ?? 0) * 60;
  return Math.max(0, Math.min(tetto, FINESTRA_MIN - occupati));
}
