// Il nuovo sistema nell'app (Fase C). T = attivazione dei punti da Focus, letta dal database (attivazione_punti_focus) e tenuta in cache
// con il profilo. Finché T è nullo questo hook restituisce il percorso di sempre, senza cambiare nulla.
import { useMemo } from 'react';
import { puntiFocus } from '@core/puntifocus.js';
import { livelloStudente } from '@core/traguardi.js';
import { contoOspedale, attivo } from '@core/economia.js';
import { CHIAVI, leggi } from './archivio.js';
import { cacheGiocatore } from './gioco.js';
import { MINUTI_PER_PUNTO } from '@core/puntifocus.js';

// true solo dopo T: i testi dei punti cambiano (un punto ogni 3 minuti in Focus); prima non cambia nulla
export const nuovoSistema = () => attivo(cacheGiocatore().attivazione, Date.now());
export const puntiDaMinuti = (min) => (min >= 10 ? Math.floor(min / MINUTI_PER_PUNTO) : 0);

export function useEconomia({ percorso, profilo, attivazione, corso, adesso }) {
  const sessioni = leggi(CHIAVI.sessioni, []);
  const ospedale = leggi(CHIAVI.ospedale, null);
  return useMemo(() => {
    if (!attivo(attivazione, adesso)) return { attivo: false, percorso, conto: null, T: null };
    const T = typeof attivazione === 'number' ? attivazione : Date.parse(attivazione);
    const locale = puntiFocus(sessioni, { da: T }).totale;
    const focus = Math.max(locale, profilo?.punti_focus ?? 0);                 // il database può essere un po' indietro, mai avanti
    const storici = profilo ? (profilo.punti_storici ?? 0) : percorso.punti.totale; // senza profilo: i punti di prima, mai spendibili
    const conto = contoOspedale({ attivazione: T, adesso, ospedale, storici, puntiFocus: focus, corso });
    const livello = livelloStudente(conto.punti);
    return { attivo: true, T, storici, focus, conto, percorso: { ...percorso, punti: { ...percorso.punti, totale: conto.punti }, livello } };
  }, [percorso, profilo, attivazione, corso, adesso, sessioni, ospedale]);
}
