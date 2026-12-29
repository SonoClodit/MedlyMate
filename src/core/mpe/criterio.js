// Impegno di un esame senza risposte, per somiglianza con gli esami del questionario (taratura/MPE.md). Moltiplica le ore
// dello studente medio e del quarto più preparato, che poi si mediano con lo studio individuale UniTS (modello.js):
//   leggero      Statistica e Scienze umane stanno sotto UniTS: la media torna al minimo UniTS
//   pieno        la base di tutti gli esami
//   impegnativo  Anatomia dell'apparato locomotore è 1,6 volte la base, ma è un esame solo: metà strada (radice di 1,6)
// Nel dubbio un esame è pieno: leggero solo se la materia è la stessa di un esame misurato come leggero.
export const UNITS_PER_CFU = 13; // 25 h per CFU meno 12 di lezione: studio individuale nelle schede UniTS
export const PESO_IMPEGNO = Object.freeze({ leggero: 0.6, pieno: 1, impegnativo: 1.26 });

const LEGGERI = /STATISTICA|SCIENZE UMANE|SCIENZE COMPORTAMENTALI|PROVE DI EVIDENZA/i;
const IMPEGNATIVI = /ANATOMIA (UMANA|DELL.APPARATO)/i;
export const impegnoDi = (nome) => (IMPEGNATIVI.test(nome) ? 'impegnativo' : LEGGERI.test(nome) ? 'leggero' : 'pieno');
