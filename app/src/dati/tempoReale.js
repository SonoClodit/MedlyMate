// Tempo reale di Supabase senza librerie: un solo WebSocket (protocollo Phoenix, vsn 1.0.0, come @supabase/realtime-js)
// con canali privati. Il database manda avvisi brevi (supabase/stanze.sql, realtime.send) e l'app rilegge lo stato:
// sul canale non passano mai dati. Chi può ascoltare un canale lo decide la regola RLS su realtime.messages.
// Se il collegamento cade si riprova con attese crescenti; chi usa i canali tiene comunque un aggiornamento di riserva.
import { SUPABASE_URL, SUPABASE_CHIAVE } from '../config.js';
import { token, utente } from './supabase.js';

const BATTITO_MS = 25_000;
const ATTESE = [1000, 2000, 5000, 10_000, 30_000];

let ws = null;
let ref = 0;
let tentativi = 0;
let riprova = null;
let battito = null;
let rinnovo = null;
let attesoBattito = null;
let collegato = false;
const canali = new Map(); // topic → { ascolta: Set(fn), unito: boolean, joinRef }
const osservatori = new Set(); // chi vuole sapere se il collegamento è vivo

const prossimoRef = () => String(++ref);
const manda = (msg) => { if (ws?.readyState === 1) ws.send(JSON.stringify(msg)); };
const avvisaStato = (v) => { if (v === collegato) return; collegato = v; osservatori.forEach((f) => f(v)); };

async function unisci(topic) {
  const c = canali.get(topic);
  if (!c || ws?.readyState !== 1) return;
  let access_token;
  try { access_token = await token(); } catch { return; }
  c.joinRef = prossimoRef();
  manda({
    topic: `realtime:${topic}`, event: 'phx_join', ref: c.joinRef, join_ref: c.joinRef,
    payload: { config: { broadcast: { ack: false, self: false }, presence: { key: '' }, postgres_changes: [], private: true }, access_token },
  });
}

function pulisci() {
  clearInterval(battito); battito = null;
  clearInterval(rinnovo); rinnovo = null;
  attesoBattito = null;
  for (const c of canali.values()) c.unito = false;
  avvisaStato(false);
}

function collega() {
  if (ws || !canali.size || !utente() || typeof WebSocket === 'undefined') return;
  if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return; // si ricollega al ritorno
  const url = `${SUPABASE_URL.replace(/^http/, 'ws')}/realtime/v1/websocket?apikey=${encodeURIComponent(SUPABASE_CHIAVE)}&vsn=1.0.0`;
  let socket;
  try { socket = new WebSocket(url); } catch { pianifica(); return; }
  ws = socket;
  socket.onopen = () => {
    tentativi = 0;
    for (const topic of canali.keys()) unisci(topic);
    battito = setInterval(() => {
      if (attesoBattito) { socket.close(); return; } // il battito prima non ha avuto risposta: collegamento morto
      attesoBattito = prossimoRef();
      manda({ topic: 'phoenix', event: 'heartbeat', payload: {}, ref: attesoBattito });
    }, BATTITO_MS);
    // il token dura un'ora: ogni 10 minuti si manda quello valido (token() lo rinnova quando sta per scadere)
    rinnovo = setInterval(async () => {
      let access_token;
      try { access_token = await token(); } catch { return; }
      for (const topic of canali.keys()) manda({ topic: `realtime:${topic}`, event: 'access_token', payload: { access_token }, ref: prossimoRef() });
    }, 10 * 60_000);
  };
  socket.onmessage = (m) => {
    let msg;
    try { msg = JSON.parse(m.data); } catch { return; }
    if (msg.topic === 'phoenix') { if (msg.ref === attesoBattito) attesoBattito = null; return; }
    const topic = String(msg.topic ?? '').replace(/^realtime:/, '');
    const c = canali.get(topic);
    if (!c) return;
    if (msg.event === 'phx_reply' && msg.ref === c.joinRef) {
      c.unito = msg.payload?.status === 'ok';
      if (c.unito) { avvisaStato(true); c.ascolta.forEach((f) => f({ evento: 'unito' })); } // rileggere: nel frattempo può essere cambiato qualcosa
      return;
    }
    if (msg.event === 'phx_error' || msg.event === 'phx_close') { c.unito = false; setTimeout(() => unisci(topic), 3000); return; }
    if (msg.event === 'broadcast' && msg.payload?.event) c.ascolta.forEach((f) => f({ evento: msg.payload.event, dati: msg.payload.payload ?? {} }));
  };
  socket.onclose = () => { if (ws === socket) { ws = null; pulisci(); pianifica(); } };
  socket.onerror = () => { try { socket.close(); } catch { /* già chiuso */ } };
}

function pianifica() {
  clearTimeout(riprova);
  if (!canali.size) return;
  riprova = setTimeout(collega, ATTESE[Math.min(tentativi++, ATTESE.length - 1)]);
}

if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { tentativi = 0; collega(); } });
  window.addEventListener('online', () => { tentativi = 0; collega(); });
}

// Ascolta un canale privato ('utente:<id>' o 'stanza:<id>'). fn({ evento, dati }); evento 'unito' quando il canale
// è pronto (anche dopo un ricollegamento). Ritorna la funzione per smettere.
export function ascolta(topic, fn) {
  let c = canali.get(topic);
  if (!c) { c = { ascolta: new Set(), unito: false, joinRef: null }; canali.set(topic, c); }
  c.ascolta.add(fn);
  if (ws?.readyState === 1 && !c.joinRef) unisci(topic);
  collega();
  return () => {
    c.ascolta.delete(fn);
    if (c.ascolta.size) return;
    canali.delete(topic);
    manda({ topic: `realtime:${topic}`, event: 'phx_leave', payload: {}, ref: prossimoRef() });
    if (!canali.size && ws) { const s = ws; ws = null; s.close(); pulisci(); clearTimeout(riprova); }
  };
}

// true se il collegamento è vivo e almeno un canale è unito
export const inTempoReale = () => collegato;
export function osservaCollegamento(fn) { osservatori.add(fn); return () => osservatori.delete(fn); }

// All'uscita dall'account: si chiude tutto
export function chiudiTempoReale() {
  canali.clear();
  clearTimeout(riprova);
  if (ws) { const s = ws; ws = null; s.close(); }
  pulisci();
}
