// Sincronizzazione tra dispositivo e account (regole in src/core/sincronia.js).
// Ogni dispositivo ricorda l'ultima versione concordata con l'account ("base"): così le modifiche fatte su
// iPhone e su iPad nello stesso periodo si uniscono invece di sovrascriversi (unisciStati). I dati di un altro
// utente sul dispositivo non si usano mai. Si sincronizza poco dopo ogni modifica, ogni 20 secondi mentre
// l'app è aperta e visibile, quando torna in primo piano o in rete, e subito quando va in secondo piano.
import * as account from './supabase.js';
import { provaAttiva } from './prova.js';
import { chiudiTempoReale, ascolta } from './tempoReale.js';
import { disattiva as disattivaNotifiche } from './notifiche.js';
import { CHIAVI_SINCRONIZZATE, scegliStato, unisciStati } from '@core/sincronia.js';
import { CHIAVI, SINCRONIZZATE, grezzo, leggiGrezzo, ricarica, quandoCambiaSincronizzato } from './archivio.js';

export { account };

const CHIAVE_BASE = 'medlymate.base'; // { utente, dati }: ultima versione concordata con l'account, solo su questo dispositivo
const OGNI_MS = 20_000;
// Confronto senza badare all'ordine delle chiavi: il database (jsonb) le riordina, e un confronto sbagliato
// farebbe riscrivere l'account a ogni giro, con un avviso che fa ripartire la sincronizzazione.
const canonico = (v) => JSON.stringify(v, (_k, x) => (x && typeof x === 'object' && !Array.isArray(x)
  ? Object.fromEntries(Object.keys(x).sort().map((k) => [k, x[k]])) : x));
const uguali = (a, b) => canonico(a) === canonico(b);

const raccogli = () => Object.fromEntries(
  CHIAVI_SINCRONIZZATE.map((k) => [k, leggiGrezzo(SINCRONIZZATE[k], undefined)]).filter(([, v]) => v !== undefined),
);

function applica(dati) {
  for (const k of CHIAVI_SINCRONIZZATE) grezzo(SINCRONIZZATE[k], dati?.[k]);
  ricarica();
}

async function carica(dati) {
  if (provaAttiva()) return; // modalità prova: niente verso l'account
  const aggiornato = new Date().toISOString();
  await account.salvaStatoRemoto(dati, aggiornato);
  grezzo(CHIAVI.aggiornato, aggiornato);
  grezzo(CHIAVI.daCaricare, null);
}

let inCorso = null;
// U-11: l'ultimo giro è fallito con la rete accesa (per esempio sessione scaduta): l'app lo dice invece di tacere
let guasta = false; const ascoltatori = new Set();
function segnaSincro(v) { if (guasta !== v) { guasta = v; ascoltatori.forEach((f) => f()); } }
export const sincroGuasta = () => guasta;
export function ascoltaSincro(f) { ascoltatori.add(f); return () => ascoltatori.delete(f); }
// Ritorna true se sul dispositivo sono arrivati dati nuovi dall'account.
export function sincronizza() {
  if (!inCorso) inCorso = passo().then((r) => { segnaSincro(false); return r; }, (e) => { if (navigator.onLine !== false) segnaSincro(true); throw e; }).finally(() => { inCorso = null; });
  return inCorso;
}

async function passo() {
  const io = account.utente();
  if (!io) return false;
  const remoto = await account.leggiStatoRemoto();
  const locale = raccogli();
  const utenteLocale = leggiGrezzo(CHIAVI.utente, null);
  const base = leggiGrezzo(CHIAVE_BASE, null);
  let risultato;
  let cambia = false;

  if (base?.utente === io.id && (!utenteLocale || utenteLocale === io.id)) {
    // Caso normale: unione a tre vie.
    risultato = unisciStati(base.dati, locale, remoto?.dati ?? {});
    if (!uguali(raccogli(), locale)) { programmaSincronia(300); return false; } // modificato durante la lettura: si riprova
    if (!uguali(risultato, locale)) { applica(risultato); cambia = true; }
  } else {
    // Prima sincronizzazione su questo dispositivo (o dati di un altro utente): regola della copia più recente.
    const scelta = scegliStato({ locale: { dati: locale, aggiornato: leggiGrezzo(CHIAVI.aggiornato, null), utente: utenteLocale }, remoto, utente: io.id });
    risultato = scelta.dati;
    if (!uguali(risultato, locale)) { applica(risultato); cambia = true; }
  }
  grezzo(CHIAVI.utente, io.id);
  if (!remoto || !uguali(risultato, remoto.dati)) await carica(risultato);
  else { grezzo(CHIAVI.daCaricare, null); grezzo(CHIAVI.aggiornato, remoto.aggiornato); }
  grezzo(CHIAVE_BASE, { utente: io.id, dati: risultato });
  return cambia;
}

let timer = null;
export function programmaSincronia(attesa = 800) {
  clearTimeout(timer);
  timer = setTimeout(() => { sincronizza().catch(() => { /* senza rete: riprova al prossimo giro */ }); }, attesa);
}
export const programmaCaricamento = programmaSincronia;

// Ogni modifica dei dati sincronizzati parte verso l'account poco dopo.
quandoCambiaSincronizzato(() => programmaSincronia());

// Mentre l'app è aperta: controllo periodico, al ritorno in primo piano o in rete, e subito quando va in
// secondo piano (su iPhone l'app viene sospesa in fretta: le modifiche in sospeso partono prima).
export function ascoltaDispositivo() {
  const ora = () => { if (account.utente()) sincronizza().catch(() => {}); };
  const visibile = () => ora();
  const giro = setInterval(() => { if (document.visibilityState === 'visible' && navigator.onLine !== false) ora(); }, OGNI_MS);
  document.addEventListener('visibilitychange', visibile);
  window.addEventListener('pagehide', ora);
  window.addEventListener('pageshow', ora);
  window.addEventListener('focus', ora);
  window.addEventListener('online', ora);
  // un cambio fatto su un altro dispositivo dello stesso account (supabase/live.sql): si sincronizza subito
  const id = account.utente()?.id;
  const togli = id ? ascolta(`utente:${id}`, (e) => { if (e.evento === 'dati') programmaSincronia(2000); }) : () => {};
  return () => {
    togli();
    clearInterval(giro);
    document.removeEventListener('visibilitychange', visibile);
    window.removeEventListener('pagehide', ora);
    window.removeEventListener('pageshow', ora);
    window.removeEventListener('focus', ora);
    window.removeEventListener('online', ora);
  };
}

// Dopo l'accesso (o all'apertura con una sessione salvata). Senza rete si entra lo stesso,
// ma solo se i dati sul dispositivo sono di questo utente.
export async function entra() {
  try {
    await sincronizza();
    return { ok: true };
  } catch (e) {
    if (leggiGrezzo(CHIAVI.utente, null) === account.utente()?.id) return { ok: true, senzaRete: true };
    return { ok: false, errore: `Non riesco a leggere i tuoi dati: ${e.message}` };
  }
}

// Uscendo i dati in sospeso partono (se c'è rete) e poi vengono tolti dal dispositivo.
// Se non riescono a partire (senza rete) e c'è qualcosa non ancora salvato, NON si esce e non si toglie nulla:
// l'interfaccia lo dice e lascia scegliere (`forza` = esci comunque, perdendo quelle modifiche).
export async function esci({ forza = false } = {}) {
  if (provaAttiva()) forza = true;
  clearTimeout(timer);
  let caricato = true;
  try { await sincronizza(); } catch { caricato = false; }
  if (!caricato && !forza && leggiGrezzo(CHIAVI.daCaricare, null)) { programmaSincronia(); return { ok: false, inSospeso: true }; }
  // le notifiche di questo dispositivo non devono arrivare a chi entra dopo con un altro account
  try { await disattivaNotifiche(); } catch { /* già spente */ }
  await account.esci();
  pulisciDispositivo();
  return { ok: true };
}

// Eliminazione dell'account (supabase: elimina_account): l'account e tutti i dati spariscono dal database, poi dal
// dispositivo. Niente sincronia prima: non si ricaricano dati che stanno per essere eliminati.
export async function eliminaAccount() {
  clearTimeout(timer);
  await account.dati('/rest/v1/rpc/elimina_account', { metodo: 'POST', corpo: {} });
  try { await account.esci(); } catch { /* l'account non c'è più */ }
  pulisciDispositivo();
}

// Toglie dal dispositivo i dati dello studente. Si richiama anche dopo che l'app si è chiusa (App.jsx), perché
// nell'istante dell'uscita le pagine ancora aperte possono riscrivere qualcosa (piano del giorno, timbri visti).
// Restano solo le preferenze del dispositivo (tema, "aggiungi alla Home").
export function pulisciDispositivo() {
  clearTimeout(timer);
  chiudiTempoReale();
  applica({});
  for (const k of [CHIAVI.aggiornato, CHIAVI.daCaricare, CHIAVE_BASE, CHIAVI.utente, CHIAVI.focus, CHIAVI.visti, CHIAVI.giocatore,
    CHIAVI.orari, CHIAVI.corsi, CHIAVI.invito, CHIAVI.piazzamento, 'medlymate.riepilogo', 'medlymate.appelliCondivisi', 'medlymate.corona', 'medlymate.checkinProposto', CHIAVI.stanza, 'medlymate.notificheFirma', 'medlymate.notificheNonOra']) grezzo(k, null);
  ricarica();
}
