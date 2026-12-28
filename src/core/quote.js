// Quote di studio: quanto almeno per materia, in un giorno. Solo minuti, mai orari.
import { addDays } from './dates.js';

export const MINIMO_ASSOLUTO = 60;
// Una quota di studio è almeno una sessione piena. Scende, mai sotto 60 minuti, solo nelle giornate più corte o per
// l'ultimo avanzo di una materia quando arrotondarlo toglierebbe ore a un'altra.
export const QUOTA_MINIMA = 90;

const quoteDi = (piano, giorno) => piano.blocchi.filter((b) => b.data === giorno && b.tipo !== 'richiamo')
  .map(({ esameId, tipo, minuti, arrotondatoMin = 0, minimoRidotto = false }) => ({ esameId, tipo, minuti, arrotondatoMin, minimoRidotto }));
export const quoteDiOggi = ({ piano, oggi }) => quoteDi(piano, oggi);
export const quoteDiDomani = ({ piano, oggi }) => quoteDi(piano, addDays(oggi, 1));
