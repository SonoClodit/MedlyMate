// Piani di studio con le attività a scelta che lo studente ha segnato (src/core/attivitaScelta.js).
import piani from '@dati-piani';
import { pianiConScelte } from '@core/attivitaScelta.js';

export const pianiDi = (imp) => pianiConScelte({ piani, corso: imp.corso, scelte: imp.attivitaScelte ?? [] });
