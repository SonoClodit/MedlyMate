// Il nuovo sistema nell'app (Fase C). T = attivazione dei punti da Focus, letta dal database (attivazione_punti_focus) e tenuta in cache
// con il profilo. Finché T è nullo questo hook restituisce il percorso di sempre, senza cambiare nulla.
import { useMemo } from 'react';
import { puntiFocus, puntiMarginali, puntiPrevisti as previsti } from '@core/puntifocus.js';
import { livelloStudente } from '@core/traguardi.js';
import { contoOspedale, attivo, storiciSenzaProfilo } from '@core/economia.js';
import { OSPEDALE_INIZIALE } from '@core/ospedale.js';
import { CHIAVI, leggi } from './archivio.js';
import { cacheGiocatore } from './gioco.js';
import { provaAttiva, PROVA_PUNTI } from './prova.js';

// true solo dopo T: i testi dei punti cambiano (un punto ogni 3 minuti in Focus); prima non cambia nulla
export const nuovoSistema = () => attivo(cacheGiocatore().attivazione, Date.now());
// Punti di una sessione per il saldo: stesso motore cumulativo (differenza con e senza la sessione), mai minuti / 3 sessione per sessione.
const T_CACHE = () => cacheGiocatore().attivazione;
export const puntiSessioneFinita = ({ id, inizio, fine, studioMin }) => puntiMarginali(leggi(CHIAVI.sessioni, []), { id, inizio, fine, studioMin }, { da: Date.parse(T_CACHE()) });
// Quanto possono valere i minuti che restano di una materia, se si studiano tutti in Focus.
export const puntiPrevisti = (minuti, adesso = Date.now()) => previsti(leggi(CHIAVI.sessioni, []), minuti, adesso, { da: Date.parse(T_CACHE()) });

export function useEconomia({ percorso, profilo, attivazione, corso, adesso }) {
  const sessioni = leggi(CHIAVI.sessioni, []);
  const ospedale = leggi(CHIAVI.ospedale, OSPEDALE_INIZIALE); // stesso default della schermata: la cache non deve contenere null
  return useMemo(() => {
    if (!attivo(attivazione, adesso)) return { attivo: false, percorso, conto: null, T: null };
    const T = typeof attivazione === 'number' ? attivazione : Date.parse(attivazione);
    const locale = puntiFocus(sessioni, { da: T }).totale;
    const focus = provaAttiva() ? PROVA_PUNTI : Math.max(locale, profilo?.punti_focus ?? 0);                 // il database può essere un po' indietro, mai avanti
    const storici = profilo?.punti_storici ?? storiciSenzaProfilo({ fatti: leggi(CHIAVI.fatti, {}), sessioni, T }); // senza profilo: solo lo studio fatto prima di T, mai spendibile
    const conto = contoOspedale({ attivazione: T, adesso, ospedale, storici, puntiFocus: focus, corso });
    const livello = livelloStudente(conto.punti);
    return { attivo: true, T, storici, focus, conto, percorso: { ...percorso, punti: { ...percorso.punti, totale: conto.punti }, livello } };
  }, [percorso, profilo, attivazione, corso, adesso, sessioni, ospedale]);
}
