// Quote di studio: quanto almeno per materia, in un giorno. Solo minuti, mai orari.
import { addDays } from './dates.js';

export const MINIMO_ASSOLUTO = 60;
export const MINUTI_PER_CFU = 20; // coefficiente da tarare

// Minimo del giorno per una materia: max(60 min, 20 min × CFU). Il piano (piano.js) lo abbassa, mai sotto 60 minuti,
// solo quando serve per non perdere ore.
export const minimoGiorno = (cfu) => Math.max(MINIMO_ASSOLUTO, Math.round(MINUTI_PER_CFU * (cfu ?? 0)));

const quoteDi = (piano, giorno) => piano.blocchi.filter((b) => b.data === giorno && b.tipo !== 'richiamo')
  .map(({ esameId, tipo, minuti, arrotondatoMin = 0, minimoRidotto = false }) => ({ esameId, tipo, minuti, arrotondatoMin, minimoRidotto }));
export const quoteDiOggi = ({ piano, oggi }) => quoteDi(piano, oggi);
export const quoteDiDomani = ({ piano, oggi }) => quoteDi(piano, addDays(oggi, 1));
