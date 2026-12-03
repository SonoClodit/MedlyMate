// Il nuovo sistema nell'app (Fase C). T = attivazione dei punti da Focus, letta dal database (attivazione_punti_focus) e tenuta in cache
// con il profilo. Finché T è nullo questo hook restituisce il percorso di sempre, senza cambiare nulla.
import { useMemo } from 'react';
import { puntiFocus, puntiMarginali } from '@core/puntifocus.js';
import { livelloStudente } from '@core/traguardi.js';
import { contoOspedale, attivo, storiciSenzaProfilo } from '@core/economia.js';
import { CHIAVI, leggi } from './archivio.js';
import { cacheGiocatore } from './gioco.js';
import { provaAttiva, PROVA_PUNTI } from './prova.js';

// true solo dopo T: i testi dei punti cambiano (un punto ogni 3 minuti in Focus); prima non cambia nulla
export const nuovoSistema = () => attivo(cacheGiocatore().attivazione, Date.now());
// Punti di una sessione per il saldo: stesso motore cumulativo (differenza con e senza la sessione), mai minuti / 3 sessione per sessione.
const T_CACHE = () => cacheGiocatore().attivazione;
export const puntiSessioneFinita = ({ id, inizio, fine, studioMin }) => puntiMarginali(leggi(CHIAVI.sessioni, []), { id, inizio, fine, studioMin }, { da: Date.parse(T_CACHE()) });
// Quanto può valere una sessione prevista oggi tra daMin e aMin (minuti dalla mezzanotte), se la si studia tutta in Focus.
export function puntiPrevisti(daMin, aMin, adesso = Date.now()) {
  const m = new Date(adesso); m.setHours(0, 0, 0, 0);
  const inizio = m.getTime() + daMin * 60000; const fine = m.getTime() + aMin * 60000;
  return puntiMarginali(leggi(CHIAVI.sessioni, []), { id: `previsto:${daMin}`, inizio, fine, studioMin: aMin - daMin }, { da: Date.parse(T_CACHE()) });
}

export function useEconomia({ percorso, profilo, attivazione, corso, adesso }) {
  const sessioni = leggi(CHIAVI.sessioni, []);
  const ospedale = leggi(CHIAVI.ospedale, null);
  return useMemo(() => {
    if (!attivo(attivazione, adesso)) return { attivo: false, percorso, conto: null, T: null };
    const T = typeof attivazione === 'number' ? attivazione : Date.parse(attivazione);
    const locale = puntiFocus(sessioni, { da: T }).totale;
    const focus = provaAttiva() ? PROVA_PUNTI : Math.max(locale, profilo?.punti_focus ?? 0);                 // il database può essere un po' indietro, mai avanti
    const storici = profilo ? (profilo.punti_storici ?? 0) : storiciSenzaProfilo({ fatti: leggi(CHIAVI.fatti, {}), sessioni, T }); // senza profilo: solo lo studio fatto prima di T, mai spendibile
    const conto = contoOspedale({ attivazione: T, adesso, ospedale, storici, puntiFocus: focus, corso });
    const livello = livelloStudente(conto.punti);
    return { attivo: true, T, storici, focus, conto, percorso: { ...percorso, punti: { ...percorso.punti, totale: conto.punti }, livello } };
  }, [percorso, profilo, attivazione, corso, adesso, sessioni, ospedale]);
}
