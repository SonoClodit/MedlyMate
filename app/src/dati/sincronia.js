// Sincronizzazione tra dispositivo e account (regole in src/core/sincronia.js).
// Ogni dispositivo ricorda l'ultima versione concordata con l'account ("base"): così le modifiche fatte su
// iPhone e su iPad nello stesso periodo si uniscono invece di sovrascriversi (unisciStati). I dati di un altro
// utente sul dispositivo non si usano mai. Si sincronizza poco dopo ogni modifica, ogni 20 secondi mentre
// l'app è aperta e visibile, quando torna in primo piano o in rete, e subito quando va in secondo piano.
import * as account from './supabase.js';
import { CHIAVI_SINCRONIZZATE, scegliStato, unisciStati } from '@core/sincronia.js';
import { CHIAVI, SINCRONIZZATE, grezzo, leggiGrezzo, ricarica, quandoCambiaSincronizzato } from './archivio.js';

export { account };

const CHIAVE_BASE = 'medlymate.base'; // { utente, dati }: ultima versione concordata con l'account, solo su questo dispositivo
const OGNI_MS = 20_000;
const uguali = (a, b) => JSON.stringify(a) === JSON.stringify(b);

const raccogli = () => Object.fromEntries(
  CHIAVI_SINCRONIZZATE.map((k) => [k, leggiGrezzo(SINCRONIZZATE[k], undefined)]).filter(([, v]) => v !== undefined),
);

function applica(dati) {
  for (const k of CHIAVI_SINCRONIZZATE) grezzo(SINCRONIZZATE[k], dati?.[k]);
  ricarica();
}

async function carica(dati) {
  const aggiornato = new Date().toISOString();
  await account.salvaStatoRemoto(dati, aggiornato);
  grezzo(CHIAVI.aggiornato, aggiornato);
  grezzo(CHIAVI.daCaricare, null);
}

let inCorso = null;
// Ritorna true se sul dispositivo sono arrivati dati nuovi dall'account.
export function sincronizza() {
  if (!inCorso) inCorso = passo().finally(() => { inCorso = null; });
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
  return () => {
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
export async function esci() {
  clearTimeout(timer);
  try { await sincronizza(); } catch { /* pazienza */ }
  await account.esci();
  applica({});
  grezzo(CHIAVI.aggiornato, null);
  grezzo(CHIAVI.daCaricare, null);
  grezzo(CHIAVE_BASE, null);
  grezzo(CHIAVI.utente, null);
  grezzo(CHIAVI.focus, null);
  grezzo(CHIAVI.visti, null);
  grezzo(CHIAVI.giocatore, null);
  ricarica();
}
