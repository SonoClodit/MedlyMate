// Il lato sociale del gioco: cosa vedono gli altri (classifica, amici) e come si legge l'ospedale di un amico.
// Agli altri arrivano SOLO dati di gioco: nome utente, nome e aspetto dell'ospedale, stadio, reparti, punti, livello.
// Mai esami, ore, appelli, lezioni o email (le regole RLS in supabase/gioco.sql fanno lo stesso dal database).
import { STADI, REPARTI, SPECIALI, FACCIATE, OSPEDALE_INIZIALE, statoOspedale } from './ospedale.js';
import { moderaNome } from './moderazione.js';

export function profiloPubblico({ nomeUtente, ospedale, punti, livello, inClassifica = false, indiceStadio }) {
  const s = statoOspedale(ospedale, livello ?? 1);
  if (Number.isInteger(indiceStadio)) s.stadio = STADI[Math.max(0, Math.min(STADI.length - 1, indiceStadio))].id; // dopo T lo stadio lo decide economia.js
  const nome = moderaNome(s.nome, 'ospedale');
  return {
    nome_utente: nomeUtente,
    nome_ospedale: nome.ok ? nome.nome : OSPEDALE_INIZIALE.nome,
    facciata: FACCIATE.includes(s.facciata) ? s.facciata : OSPEDALE_INIZIALE.facciata,
    stadio: s.stadio,
    reparti: [...s.reparti, ...s.speciali],
    punti: Math.max(0, Math.floor(punti ?? 0)),
    livello: Math.max(1, Math.floor(livello ?? 1)),
    in_classifica: inClassifica === true,
  };
}

// Dal profilo pubblico di un amico allo stato che disegna la scena 3D
export function statoDaProfilo(p) {
  const i = Math.max(0, STADI.findIndex((s) => s.id === p?.stadio));
  const esistono = new Set(REPARTI.map((r) => r.id));
  return {
    stadio: STADI[i].id, indiceStadio: i,
    reparti: (p?.reparti ?? []).filter((r) => esistono.has(r)),
    speciali: (p?.reparti ?? []).filter((r) => SPECIALI.some((x) => x.id === r)),
    nome: p?.nome_ospedale ?? OSPEDALE_INIZIALE.nome,
    facciata: FACCIATE.includes(p?.facciata) ? p.facciata : OSPEDALE_INIZIALE.facciata,
    spesi: 0,
  };
}

const ESITI = {
  inviata: (n) => `Richiesta inviata a ${n}`,
  accettata: (n) => `Ora tu e ${n} siete amici`,
  non_trovato: (n) => `Nessuno si chiama ${n}: controlla il nome utente`,
  sei_tu: () => 'Questo è il tuo nome utente',
  gia_amici: (n) => `Tu e ${n} siete già amici`,
  gia_chiesta: (n) => `Hai già chiesto l’amicizia a ${n}`,
  troppe: () => 'Hai troppe richieste in attesa: aspetta qualche risposta',
  senza_profilo: () => 'Prima scegli il tuo nome utente',
};
export const esitoAmicizia = (codice, nome) => (ESITI[codice] ?? (() => 'Non è andata: riprova tra poco'))(nome);

// Il foglio "Il tuo ospedale" (nome utente, nome, facciata) si propone una volta sola
export const serveProfiloGioco = ({ gioco, profilo, rimandato }) => Boolean(gioco && !profilo && !rimandato);
