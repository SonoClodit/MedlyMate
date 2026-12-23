// Collegamento a Supabase senza librerie: accesso (GoTrue) e dati (PostgREST), con la sola chiave pubblica.
// I dati sono protetti dalla regola RLS "solo i miei dati" sulla tabella stato_utente.
import { SUPABASE_URL, SUPABASE_CHIAVE } from '../config.js';
import { messaggioErrore, scadeTra } from '@core/account.js';

const CHIAVE_SESSIONE = 'medlymate.sessione';
const URL_APP = `${location.origin}/`;

function leggiSessione() {
  try { return JSON.parse(localStorage.getItem(CHIAVE_SESSIONE)); } catch { return null; }
}
function salvaSessione(s) {
  try { if (s) localStorage.setItem(CHIAVE_SESSIONE, JSON.stringify(s)); else localStorage.removeItem(CHIAVE_SESSIONE); } catch { /* solo in memoria */ }
  sessione = s;
}
let sessione = leggiSessione();

export class ErroreAccount extends Error {}

async function chiama(percorso, { metodo = 'GET', corpo, token, intestazioni = {} } = {}) {
  let r;
  try {
    r = await fetch(`${SUPABASE_URL}${percorso}`, {
      method: metodo,
      headers: {
        apikey: SUPABASE_CHIAVE,
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(corpo !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...intestazioni,
      },
      body: corpo !== undefined ? JSON.stringify(corpo) : undefined,
    });
  } catch {
    throw new ErroreAccount(messaggioErrore(0, null));
  }
  const testo = await r.text();
  let json = null;
  try { json = testo ? JSON.parse(testo) : null; } catch { /* non JSON */ }
  if (!r.ok) {
    const e = new ErroreAccount(messaggioErrore(r.status, json));
    e.status = r.status; e.codice = json?.code ?? null; // codici di Postgres: 23505 doppione, 23514 controllo
    throw e;
  }
  return json;
}

const daRisposta = (j) => ({
  access_token: j.access_token,
  refresh_token: j.refresh_token,
  expires_at: j.expires_at ?? Math.floor(Date.now() / 1000) + (j.expires_in ?? 3600),
  utente: { id: j.user?.id, email: j.user?.email },
});

export const utente = () => sessione?.utente ?? null;

export async function accedi(email, password) {
  const j = await chiama('/auth/v1/token?grant_type=password', { metodo: 'POST', corpo: { email: email.trim(), password } });
  salvaSessione(daRisposta(j));
  return utente();
}

// Ritorna true se l'account è già attivo, false se serve confermare l'email.
export async function registrati(email, password) {
  const j = await chiama(`/auth/v1/signup?redirect_to=${encodeURIComponent(URL_APP)}`, { metodo: 'POST', corpo: { email: email.trim(), password } });
  if (j?.access_token) { salvaSessione(daRisposta(j)); return true; }
  return false;
}

// Rimanda l'email di conferma dell'iscrizione (C-10): endpoint pubblico, si usa solo la chiave pubblica
export async function rimandaConferma(email) {
  await chiama(`/auth/v1/resend?redirect_to=${encodeURIComponent(URL_APP)}`, { metodo: 'POST', corpo: { type: 'signup', email: email.trim() } });
}

export async function recuperaPassword(email) {
  await chiama(`/auth/v1/recover?redirect_to=${encodeURIComponent(URL_APP)}`, { metodo: 'POST', corpo: { email: email.trim() } });
}

// Dal link dell'email (#access_token=…): crea la sessione e legge chi è l'utente.
export async function sessioneDaLink({ access_token, refresh_token, expires_in }) {
  const u = await chiama('/auth/v1/user', { token: access_token });
  salvaSessione({ access_token, refresh_token, expires_at: Math.floor(Date.now() / 1000) + expires_in, utente: { id: u.id, email: u.email } });
  return utente();
}

export async function nuovaPassword(password) {
  await chiama('/auth/v1/user', { metodo: 'PUT', corpo: { password }, token: await token() });
}

// Token valido, rinnovato se sta per scadere. Senza rete tiene quello che c'è.
export async function token() {
  if (!sessione) throw new ErroreAccount('Accedi di nuovo');
  if (scadeTra(sessione, Date.now())) {
    try {
      const j = await chiama('/auth/v1/token?grant_type=refresh_token', { metodo: 'POST', corpo: { refresh_token: sessione.refresh_token } });
      salvaSessione({ ...daRisposta(j), utente: { id: j.user?.id ?? sessione.utente.id, email: j.user?.email ?? sessione.utente.email } });
    } catch (e) {
      if (/connessione/.test(e.message)) return sessione.access_token;
      salvaSessione(null);
      throw new ErroreAccount('La sessione è scaduta: accedi di nuovo');
    }
  }
  return sessione.access_token;
}

export async function esci() {
  const t = sessione?.access_token;
  salvaSessione(null);
  if (t) { try { await chiama('/auth/v1/logout', { metodo: 'POST', token: t }); } catch { /* la sessione locale è già chiusa */ } }
}

export async function leggiStatoRemoto() {
  const righe = await chiama('/rest/v1/stato_utente?select=dati,aggiornato', { token: await token() });
  return righe?.[0] ?? null;
}

export async function salvaStatoRemoto(dati, aggiornato) {
  await chiama('/rest/v1/stato_utente?on_conflict=user_id', {
    metodo: 'POST',
    token: await token(),
    corpo: { user_id: sessione.utente.id, dati, aggiornato },
    intestazioni: { Prefer: 'resolution=merge-duplicates,return=minimal' },
  });
}

// Richiesta autenticata ai dati (tabelle e funzioni del gioco: src/dati/gioco.js).
export async function dati(percorso, opz = {}) { return chiama(percorso, { ...opz, token: await token() }); }
