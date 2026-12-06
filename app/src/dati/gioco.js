// Il lato sociale del gioco nell'app: il mio profilo pubblico, amici, classifica, segnalazioni.
// Tutto passa dalle tabelle e funzioni di supabase/gioco.sql, protette da RLS: gli altri vedono solo dati di gioco.
// Il mio profilo letto dall'account resta in cache sul dispositivo (medlymate.giocatore), tolto all'uscita.
import { useEffect, useRef } from 'react';
import { profiloPubblico } from '@core/gioco.js';
import { dati, utente } from './supabase.js';
import { CHIAVI, leggi, scrivi, useVersioneDati } from './archivio.js';
import { provaAttiva, PROVA_T } from './prova.js';

// I punti da Focus valgono per tutti dal 1° dicembre 2026 (il database, quando li attiva, dà la stessa data o una successiva).
export const ATTIVAZIONE_PREDEFINITA = PROVA_T;
const VUOTO = { profilo: null, verificato: false, rimandato: false, attivazione: null };
export const cacheGiocatore = () => { const c = { ...VUOTO, ...leggi(CHIAVI.giocatore, VUOTO) }; return { ...c, attivazione: provaAttiva() ? PROVA_T : (c.attivazione ?? ATTIVAZIONE_PREDEFINITA) }; };
const aggiornaCache = (cambi) => scrivi(CHIAVI.giocatore, { ...cacheGiocatore(), ...cambi });

const rpc = (nome, corpo = {}) => dati(`/rest/v1/rpc/${nome}`, { metodo: 'POST', corpo });

function erroreChiaro(e) {
  if (e?.codice === '23505' || e?.status === 409) return 'Questo nome utente è già preso: provane un altro';
  if (e?.codice === '23514') return 'Questo nome non va bene: scegline un altro';
  return e?.message ?? 'Non è andata: riprova tra poco';
}

export async function leggiMioProfilo() {
  const righe = await dati(`/rest/v1/giocatori?user_id=eq.${utente().id}&select=*`);
  const profilo = righe?.[0] ?? null;
  aggiornaCache({ profilo, verificato: true });
  return profilo;
}

// Quando si attivano i punti da Focus (null = non ancora). Solo lettura: la scrive il database, mai l'app.
export async function leggiAttivazione() {
  const T = await rpc('attivazione_punti_focus');
  aggiornaCache({ attivazione: T ?? null });
  return T ?? null;
}

// riga = profiloPubblico(...): crea o aggiorna il mio profilo. Ritorna { ok, errore }.
export async function salvaProfilo(riga) {
  if (provaAttiva()) return { ok: true, errore: null }; // modalità prova: niente verso l'account
  try {
    const [salvato] = await dati('/rest/v1/giocatori?on_conflict=user_id', {
      metodo: 'POST',
      corpo: { ...riga, user_id: utente().id },
      intestazioni: { Prefer: 'resolution=merge-duplicates,return=representation' },
    });
    aggiornaCache({ profilo: salvato, verificato: true });
    return { ok: true, errore: null };
  } catch (e) {
    return { ok: false, errore: erroreChiaro(e) };
  }
}

export const rimandaProfilo = () => aggiornaCache({ rimandato: true });
export const nomeLibero = (nome) => rpc('nome_utente_libero', { nome });
const avviso = (corpo) => dati('/functions/v1/avvisa-amici', { metodo: 'POST', corpo }).catch(() => {});
// richiesta e amicizia accettata arrivano anche come notifica all'altro (funzione avvisa-amici)
export const chiediAmicizia = async (nome) => { const r = await rpc('chiedi_amicizia', { nome }); if (r === 'inviata') avviso({ tipo: 'amicizia' }); return r; };
export const rispondiAmicizia = async (daChi, accetta) => { const r = await rpc('rispondi_amicizia', { da_chi: daChi, accetta }); if (accetta) avviso({ tipo: 'amicizia-accettata', a: daChi }); return r; };
export const leMieAmicizie = () => rpc('le_mie_amicizie');
export const classifica = (chi) => rpc('classifica', { chi });
export const classificaSettimana = (chi) => rpc('classifica_settimana', { chi }); // punti da lunedì
// Inviti: il mio codice (creato la prima volta), chi invita con un codice, usarlo (si diventa subito amici)
export const mioInvito = () => rpc('mio_invito');
export const chiInvita = (codice) => rpc('chi_invita', { codice });
export const usaInvito = (codice) => rpc('usa_invito', { codice });
export const mieiInvitati = async () => (await dati('/rest/v1/inviti?select=usi'))?.[0]?.usi ?? 0;
// Solo per gli amici: le regole RLS non restituiscono il profilo di chi non lo è
export const profiloDi = async (id) => (await dati(`/rest/v1/giocatori?user_id=eq.${id}&select=user_id,nome_utente,nome_ospedale,facciata,stadio,reparti,punti,livello`))?.[0] ?? null;
export const togliAmicizia = (id) => {
  const io = utente().id;
  return dati(`/rest/v1/amicizie?or=(and(da.eq.${io},a.eq.${id}),and(da.eq.${id},a.eq.${io}))`, { metodo: 'DELETE' });
};
export async function segnala(id, motivo) {
  try {
    await dati('/rest/v1/segnalazioni', { metodo: 'POST', corpo: { segnalato: id, motivo }, intestazioni: { Prefer: 'return=minimal' } });
  } catch (e) {
    if (e?.codice !== '23505') throw e; // già segnalato: va bene così
  }
}

// Il mio profilo pubblico: letto una volta all'apertura, poi tenuto allineato a ospedale, punti e livello
// (2 s dopo l'ultimo cambio, solo se qualcosa è davvero cambiato). I punti in classifica li ricalcola il
// database dai dati di studio (supabase/gioco.sql, punti_base): quelli mandati qui contano solo per timbri e sigilli.
export function useGiocatore({ ospedale, punti, livello, attivo, indiceStadio }) {
  useVersioneDati();
  const cache = cacheGiocatore();
  const letto = useRef(false);
  useEffect(() => {
    if (!attivo || letto.current || !utente()) return;
    letto.current = true;
    leggiMioProfilo().catch(() => { /* senza rete resta la cache */ });
    leggiAttivazione().catch(() => { /* senza rete resta l'ultimo valore noto */ });
  }, [attivo]);

  const p = cache.profilo;
  const voluto = p ? profiloPubblico({ nomeUtente: p.nome_utente, ospedale, punti, livello, inClassifica: p.in_classifica, indiceStadio }) : null;
  const firma = voluto ? JSON.stringify(voluto) : '';
  const inviato = useRef(''); // l'ultimo profilo mandato: il database ricalcola i punti, non si rimanda all'infinito
  useEffect(() => {
    if (!attivo || !voluto || firma === inviato.current) return undefined;
    const diversi = voluto.punti !== p.punti || voluto.stadio !== p.stadio
      || voluto.nome_ospedale !== p.nome_ospedale || voluto.facciata !== p.facciata
      || JSON.stringify(voluto.reparti) !== JSON.stringify(p.reparti);
    if (!diversi) return undefined;
    const t = setTimeout(() => { inviato.current = firma; salvaProfilo(voluto); }, 2000);
    return () => clearTimeout(t);
  }, [firma, attivo]); // eslint-disable-line react-hooks/exhaustive-deps
  return cache;
}
