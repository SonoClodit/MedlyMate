// Modifiche rapide di un giorno (schermata Oggi), funzioni pure condivise dalle due interfacce.
// perGiorno = { 'AAAA-MM-GG': { inizioMin, eventi: [{ id, tipo, daMin, aMin }], scelti: [{ esameId, minuti }] } }
import { addDays } from './dates.js';
import { validaEvento } from './occupazioni.js';

// Cambia il giorno `oggi` con fn(giorno) e tiene solo le modifiche delle ultime due settimane.
export function modificaGiorno(perGiorno = {}, oggi, fn) {
  const limite = addDays(oggi, -14);
  const tenuti = Object.fromEntries(Object.entries(perGiorno).filter(([d]) => d >= limite));
  return { ...tenuti, [oggi]: fn({ eventi: [], ...(tenuti[oggi] ?? {}) }) };
}

// Pausa, pasto o uscita: { giorno, errore }. Con errore il giorno resta com'era.
export function aggiungiEvento(giorno, evento, id) {
  const errore = validaEvento(evento);
  if (errore) return { giorno, errore };
  const eventi = [...(giorno.eventi ?? []), { ...evento, id }].sort((p, q) => p.daMin - q.daMin);
  return { giorno: { ...giorno, eventi }, errore: null };
}

export const togliEvento = (giorno, id) => ({ ...giorno, eventi: (giorno.eventi ?? []).filter((e) => e.id !== id) });

// "Oggi preferisco studiare…": i minuti di un blocco vanno a un altro esame (il piano lo gestisce con `scelti`).
export function aggiungiScelta(giorno, esameId, minuti) {
  if (!(minuti > 0)) return giorno;
  return { ...giorno, scelti: [...(giorno.scelti ?? []), { esameId, minuti }] };
}

export const togliScelta = (giorno, esameId) => ({ ...giorno, scelti: (giorno.scelti ?? []).filter((x) => x.esameId !== esameId) });

// "Ho studiato altro": il blocco conta come fatto, ma i minuti vanno all'esame studiato davvero.
export function contaPer(fatti, idBlocco, esameId, minuti, oggi) {
  if (!(minuti > 0)) return fatti;
  return { ...fatti, [idBlocco]: { esameId, minuti, data: fatti[idBlocco]?.data ?? oggi } };
}
