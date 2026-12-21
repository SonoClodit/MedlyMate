// Notifiche push (buongiorno, ripasso, esame, esito, amici e stanze): l'app chiede di attivarle a ogni apertura
// finché non sono attive su questo dispositivo (componenti/Notifiche.jsx).
// Su iPhone e iPad funzionano solo con l'app aggiunta alla schermata Home (iOS 16.4 o più recente).
// Le invia la funzione avvisa-amici di Supabase (supabase/functions/avvisa-amici), che ha le chiavi: qui solo la pubblica.
import { dati, utente } from './supabase.js';
import { apertaDallaHome } from './installazione.js';
import { tipiSpenti } from '@core/tipiNotifica.js';

const FUNZIONE = '/functions/v1/avvisa-amici';
const daBase64 = (b) => { const p = '='.repeat((4 - (b.length % 4)) % 4); const s = atob((b + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(s, (c) => c.charCodeAt(0)); };
const inApp = apertaDallaHome; // lo stesso rilevamento del suggerimento e del Profilo
const ios = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

// 'si' | 'aggiungi-home' (iOS dal browser) | 'no'
export function supporto() {
  if (typeof window === 'undefined') return 'no';
  if (ios() && !inApp()) return 'aggiungi-home';
  return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window ? 'si' : 'no';
}

async function iscrizioneAttuale() {
  const reg = await navigator.serviceWorker.ready;
  return reg.pushManager.getSubscription();
}

// 'granted' | 'denied' | 'default' | null (browser senza notifiche)
export const permesso = () => (typeof Notification === 'undefined' ? null : Notification.permission);

export async function attive() {
  if (supporto() !== 'si' || Notification.permission !== 'granted') return false;
  try { return Boolean(await iscrizioneAttuale()); } catch { return false; }
}

// Ogni passo ha un limite: se il dispositivo non risponde, il pulsante torna disponibile con un messaggio invece di restare su "Un attimo".
const entro = (p, msg, ms = 15000) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error(msg)), ms))]);

// Il permesso è la scelta che conta: appena iOS lo concede, ritorna { ok: true, pronto }. La registrazione per le
// notifiche (server, service worker, salvataggio) continua in background; `pronto` dice com'è andata (ok / errore).
export async function attiva() {
  if (supporto() !== 'si') return { ok: false, errore: 'Questo browser non riceve notifiche' };
  const permesso = await Notification.requestPermission();
  if (permesso !== 'granted') return { ok: false, errore: 'Notifiche non permesse: si cambiano dalle impostazioni del dispositivo' };
  const pronto = iscrivi().then(
    () => ({ ok: true, errore: null }),
    (e) => ({ ok: false, errore: e?.message ?? 'Non riesco ad attivarle: riprova tra poco' }),
  );
  return { ok: true, errore: null, pronto };
}

async function iscrivi() {
  const { chiave } = await entro(dati(FUNZIONE), 'Il server delle notifiche non risponde: riprova tra poco');
  const reg = await entro(navigator.serviceWorker.ready, 'MedlyMate non è ancora pronta a ricevere notifiche: chiudila e riaprila, poi riprova');
  const sub = (await reg.pushManager.getSubscription()) ?? await entro(reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: daBase64(chiave) }), 'Non riesco a registrare il dispositivo: riprova tra poco');
  const j = sub.toJSON();
  await entro(dati('/rest/v1/push_iscrizioni?on_conflict=endpoint', {
    metodo: 'POST', corpo: { endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth, user_id: utente().id },
    intestazioni: { Prefer: 'resolution=merge-duplicates,return=minimal' },
  }), 'Non riesco a salvare l’attivazione: riprova tra poco');
}

export async function disattiva() {
  try {
    const sub = await iscrizioneAttuale();
    if (sub) {
      await dati(`/rest/v1/push_iscrizioni?endpoint=eq.${encodeURIComponent(sub.endpoint)}`, { metodo: 'DELETE' }).catch(() => {});
      await sub.unsubscribe();
    }
  } catch { /* già spente */ }
}

// Quando inizio una sessione Focus: la funzione avvisa gli amici iscritti (lei decide chi e quando)
export const avvisaAmici = () => dati(FUNZIONE, { metodo: 'POST', corpo: {} }).catch(() => {});

// Tipi di notifica spenti dallo studente (tabella preferenze_notifiche; senza riga si riceve tutto)
export async function leggiSpente() {
  try {
    const r = await dati(`/rest/v1/preferenze_notifiche?select=spente&user_id=eq.${utente().id}`);
    return tipiSpenti(r?.[0]?.spente);
  } catch { return null; }
}
export async function scriviSpente(spente) {
  await dati('/rest/v1/preferenze_notifiche?on_conflict=user_id', {
    metodo: 'POST', corpo: { user_id: utente().id, spente: tipiSpenti(spente), aggiornata: new Date().toISOString() },
    intestazioni: { Prefer: 'resolution=merge-duplicates,return=minimal' },
  });
}
