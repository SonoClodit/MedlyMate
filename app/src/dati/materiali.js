// File dei materiali nello Storage di Supabase (supabase/materiali.sql): cartella privata dello studente.
// Si aprono con un link firmato che dura 10 minuti; niente link pubblici.
import { SUPABASE_URL, SUPABASE_CHIAVE } from '../config.js';
import { token, utente } from './supabase.js';
import { nomeFileSicuro } from '@core/materiali.js';

const BASE = `${SUPABASE_URL}/storage/v1/object`;
const intestazioni = async () => ({ apikey: SUPABASE_CHIAVE, Authorization: `Bearer ${await token()}` });
const codifica = (p) => p.split('/').map(encodeURIComponent).join('/');

export async function caricaFile(file, id) {
  const io = utente();
  if (!io?.id) throw new Error('Accedi per caricare i file');
  const percorso = `${io.id}/${id}-${nomeFileSicuro(file.name)}`;
  let r;
  try {
    r = await fetch(`${BASE}/materiali/${codifica(percorso)}`, { method: 'POST', headers: { ...(await intestazioni()), 'Content-Type': file.type || 'application/octet-stream', 'x-upsert': 'false' }, body: file });
  } catch { throw new Error('Nessuna connessione: riprova quando sei online'); }
  if (!r.ok) throw new Error(r.status === 413 ? 'Il file è troppo grande: al massimo 20 MB' : 'Caricamento non riuscito: riprova tra poco');
  return percorso;
}

export async function apriFile(percorso) {
  let r;
  try {
    r = await fetch(`${BASE}/sign/materiali/${codifica(percorso)}`, { method: 'POST', headers: { ...(await intestazioni()), 'Content-Type': 'application/json' }, body: JSON.stringify({ expiresIn: 600 }) });
  } catch { throw new Error('Nessuna connessione: il file si apre solo online'); }
  if (!r.ok) throw new Error('Non trovo il file: forse è stato tolto da un altro dispositivo');
  const j = await r.json();
  return `${SUPABASE_URL}/storage/v1${j.signedURL}`;
}

export async function togliFile(percorso) {
  try { await fetch(`${BASE}/materiali/${codifica(percorso)}`, { method: 'DELETE', headers: await intestazioni() }); } catch { /* resta nello Storage: non visibile a nessuno */ }
}
