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

// "Hai già studiato per questo esame?": ore inserite a mano dallo studente. Una sola voce per esame, datata
// ieri, così conta come studio fatto prima di oggi e il piano ricalcola il resto. 0 ore la tolgono.
export const idGiaStudiato = (esameId) => `manuale|${esameId}`;
export const giaStudiato = (fatti, esameId) => fatti[idGiaStudiato(esameId)]?.minuti ?? 0;

export function impostaGiaStudiato(fatti, esameId, ore, oggi) {
  if (!Number.isFinite(ore)) return { fatti, errore: 'Scrivi un numero di ore' };
  if (ore < 0) return { fatti, errore: 'Le ore non possono essere negative' };
  if (!Number.isInteger(ore * 2)) return { fatti, errore: 'Indica le ore a passi di mezz’ora' };
  if (ore > 1000) return { fatti, errore: 'Al massimo 1000 ore' };
  const { [idGiaStudiato(esameId)]: _vecchia, ...resto } = fatti;
  if (ore === 0) return { fatti: resto, errore: null };
  return { fatti: { ...resto, [idGiaStudiato(esameId)]: { esameId, minuti: ore * 60, data: addDays(oggi, -1), manuale: true } }, errore: null };
}
