// Sincronizzazione tra dispositivo e account (stessa regola dell'app attuale, src/core/sincronia.js):
// vince la copia aggiornata più di recente; i dati di un altro utente sul dispositivo non si usano mai.
import * as account from '@account';
import { CHIAVI_SINCRONIZZATE, scegliStato } from '@core/sincronia.js';
import { CHIAVI, SINCRONIZZATE, grezzo, leggiGrezzo, ricarica, quandoCambiaSincronizzato } from './archivio.js';

export { account };

const raccogli = () => Object.fromEntries(
  CHIAVI_SINCRONIZZATE.map((k) => [k, leggiGrezzo(SINCRONIZZATE[k], undefined)]).filter(([, v]) => v !== undefined),
);

function applica(dati, aggiornato) {
  for (const k of CHIAVI_SINCRONIZZATE) grezzo(SINCRONIZZATE[k], dati?.[k]);
  grezzo(CHIAVI.aggiornato, aggiornato);
  grezzo(CHIAVI.daCaricare, null);
  ricarica();
}

// All'avvio e quando l'app torna in primo piano: prende la copia più recente tra dispositivo e account.
// Ritorna true se sono arrivati dati nuovi dall'account.
export async function sincronizza() {
  const io = account.utente();
  if (!io) return false;
  const remoto = await account.leggiStatoRemoto();
  const scelta = scegliStato({
    locale: { dati: raccogli(), aggiornato: leggiGrezzo(CHIAVI.aggiornato, null), utente: leggiGrezzo(CHIAVI.utente, null) },
    remoto, utente: io.id,
  });
  const cambia = scelta.usa === 'remoto' && remoto.aggiornato !== leggiGrezzo(CHIAVI.aggiornato, null);
  if (scelta.usa === 'remoto') applica(scelta.dati, remoto.aggiornato);
  else if (scelta.usa === 'nessuno') applica({}, null); // dati di un altro utente su questo dispositivo: via
  grezzo(CHIAVI.utente, io.id);
  if (scelta.carica) { grezzo(CHIAVI.daCaricare, true); programmaCaricamento(0); }
  return cambia;
}

let timer = null;
export function programmaCaricamento(attesa = 1500) {
  clearTimeout(timer);
  timer = setTimeout(caricaOra, attesa);
}
async function caricaOra() {
  if (!account.utente() || !leggiGrezzo(CHIAVI.daCaricare, false)) return;
  try {
    await account.salvaStatoRemoto(raccogli(), leggiGrezzo(CHIAVI.aggiornato, new Date().toISOString()));
    grezzo(CHIAVI.daCaricare, null);
  } catch { /* senza rete: riprova quando torna o alla prossima modifica */ }
}

// Ogni modifica dei dati sincronizzati parte verso l'account poco dopo; con la rete che torna, subito.
quandoCambiaSincronizzato(() => programmaCaricamento());
if (typeof window !== 'undefined') window.addEventListener('online', () => programmaCaricamento(0));

// Dopo l'accesso (o all'apertura con una sessione salvata): ritorna 'app' | 'configurazione' | errore.
// Senza rete si entra lo stesso, ma solo se i dati sul dispositivo sono di questo utente.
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
  if (leggiGrezzo(CHIAVI.daCaricare, false)) {
    try { await account.salvaStatoRemoto(raccogli(), leggiGrezzo(CHIAVI.aggiornato, new Date().toISOString())); } catch { /* pazienza */ }
  }
  await account.esci();
  applica({}, null);
  grezzo(CHIAVI.utente, null);
  grezzo(CHIAVI.focus, null);
  ricarica();
}
