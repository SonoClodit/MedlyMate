// Criterio per gli esami senza risposte: ore = pagine × minuti per pagina, con 25 pagine per CFU di teoria.
// I minuti dipendono dall'impegno, scelto per somiglianza con gli esami del questionario (taratura/MPE.md):
//   leggero      Statistica e Scienze umane: 24 min per pagina nel quarto più preparato → il minimo UniTS (13 h/CFU)
//   pieno        gli altri 7 esami insieme: 45 min (40–48 togliendone uno) → resta la base di 21,5 h/CFU, più prudente
//   impegnativo  Anatomia dell'apparato locomotore: 96 min, un solo esame → il tetto UniTS (25 h/CFU in tutto)
// Nel dubbio un esame è pieno: leggero solo se la materia è la stessa di un esame misurato come leggero.
import { ORE_BASE_PER_CFU } from './modello.js';
import { PAGINE_PER_CFU } from '../carico.js';

export const ORE_CRITERIO = Object.freeze({ leggero: 13, pieno: ORE_BASE_PER_CFU, impegnativo: 25 });
export const minutiPerPagina = (impegno) => Math.round((ORE_CRITERIO[impegno] * 60) / PAGINE_PER_CFU);

const LEGGERI = /STATISTICA|SCIENZE UMANE|SCIENZE COMPORTAMENTALI|PROVE DI EVIDENZA/i;
const IMPEGNATIVI = /ANATOMIA (UMANA|DELL.APPARATO)/i;
export const impegnoDi = (nome) => (IMPEGNATIVI.test(nome) ? 'impegnativo' : LEGGERI.test(nome) ? 'leggero' : 'pieno');
