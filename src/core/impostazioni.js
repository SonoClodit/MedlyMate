// Impostazioni iniziali dello studente (salvate in medlymate.impostazioni), condivise dalle due interfacce.
export const IMPOSTAZIONI_INIZIALI = {
  corso: 'medicina',
  anno: 2,
  oreStudio: { 0: 5, 1: 3, 2: 3, 3: 4, 4: 3, 5: 4, 6: 5 },
  seguiti: null, // vecchia lista dei seguiti (null = tutti), convertita in nonSeguiti
  nonSeguiti: [], // lezioni tolte dallo studente: i corsi nuovi restano seguiti
  tirocini: [],
  impegni: [], // impegni personali: { id, nome, ricorrente, giorni, data, daMin, aMin }
  giornata: {}, // { inizioMin, fineMin, preparazioneMin, preferenza: 'mattina' | 'sera' }
  semestri: {}, // scelte dello studente: { nome esame: 1 | 2 }
  sessioni: [], // periodi di sessione: { id, dal, al }
  oreSessione: null, // massimo in sessione; null = tutto il tempo libero
  perGiorno: {}, // modifiche rapide di un giorno: { data: { inizioMin, eventi: [{ id, tipo, daMin, aMin }] } }
  difficolta: {}, // { "corso|anno": { esame: 'leggero' | 'normale' | 'pesante' } } (src/core/preferenzeEsame.js)
  priorita: {}, // { "corso|anno": esame da coprire per primo se le ore non bastano, o null }
  pagine: {}, // pagine di materiale: { "corso|anno": { esame: numero } }, 0 = non indicato (src/core/pagine.js)
  pagineLette: {}, // pagine già lette: { "corso|anno": { esame: { idSessione: { n, data } } } }
};
