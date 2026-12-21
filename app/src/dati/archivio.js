// Dati dello studente nel browser (chiavi medlymate.*, le stesse della prima versione dell'app, così i dati
// salvati restano validi). Ogni accesso è protetto: in navigazione privata i dati restano solo in memoria.
// Le chiavi sincronizzate segnano "da caricare": sincronia.js le invia all'account poco dopo.
import { useSyncExternalStore } from 'react';
import { scriviInStorage } from '@core/memorizza.js';

export const CHIAVI = {
  aggiornato: 'medlymate.aggiornato', // quando sono cambiati per l'ultima volta i dati sincronizzati
  daCaricare: 'medlymate.daCaricare',
  utente: 'medlymate.utente', // di chi sono i dati su questo dispositivo
  corsi: 'medlymate.corsi',
  impostazioni: 'medlymate.impostazioni',
  avanzamento: 'medlymate.avanzamento', // avviso di avanzamento di Focus: solo su questo dispositivo, non sincronizzato
  appelli: 'medlymate.appelli',
  moduli: 'medlymate.moduli',
  fatti: 'medlymate.fatti',
  pianoGiorno: 'medlymate.pianoGiorno',
  orari: 'medlymate.orari',
  focus: 'medlymate.focus',
  sessioni: 'medlymate.sessioni', // storico delle sessioni Focus finite (sincronizzato)
  ospedale: 'medlymate.ospedale', // acquisti, nome e facciata dell'ospedale (sincronizzato)
  tema: 'medlymate.tema',
  invito: 'medlymate.invito', // codice d'invito aperto da un link, in attesa di essere usato (solo sul dispositivo)
  giocatore: 'medlymate.giocatore', // il mio profilo di gioco letto dall'account (solo sul dispositivo)
  stanza: 'medlymate.stanza', // stanza di studio insieme in cui sono, cosa studio lì e i turni già chiusi (solo sul dispositivo)
  piazzamento: 'medlymate.piazzamento', // bozza del piazzamento di un reparto sulla mappa (solo sul dispositivo)
  visti: 'medlymate.visti', // timbri e traguardi già festeggiati su questo dispositivo (non sincronizzato)
};
export const SINCRONIZZATE = { impostazioni: CHIAVI.impostazioni, appelli: CHIAVI.appelli, moduli: CHIAVI.moduli, fatti: CHIAVI.fatti, pianoGiorno: CHIAVI.pianoGiorno, sessioni: CHIAVI.sessioni, ospedale: CHIAVI.ospedale };
const DA_SINCRONIZZARE = new Set(Object.values(SINCRONIZZATE));

const memoria = new Map();
const ascoltatori = new Set();
let versione = 0;

export function leggi(chiave, iniziale) {
  if (memoria.has(chiave)) return memoria.get(chiave);
  let valore = iniziale;
  try { valore = JSON.parse(localStorage.getItem(chiave)) ?? iniziale; } catch { /* resta il valore iniziale */ }
  memoria.set(chiave, valore);
  return valore;
}

// true solo se il dato è stato davvero scritto nel browser.
export function grezzo(chiave, valore) {
  return scriviInStorage(typeof localStorage === 'undefined' ? null : localStorage, chiave, valore);
}

// Salva in memoria e nel browser. Restituisce true se tutto è andato a buon fine (anche se il valore era già quello), false se
// il browser non ha accettato la scrittura. Senza opzioni il dato resta comunque in memoria (così l'app continua a funzionare in
// navigazione privata); con `annullaSeFallisce` una scrittura fallita non cambia nulla e chi chiama può riprovare.
export function scrivi(chiave, valore, { annullaSeFallisce = false } = {}) {
  const prima = memoria.get(chiave);
  if (prima !== undefined && JSON.stringify(prima) === JSON.stringify(valore)) return true;
  const ok = grezzo(chiave, valore);
  if (!ok && annullaSeFallisce) return false;
  memoria.set(chiave, valore);
  if (DA_SINCRONIZZARE.has(chiave)) {
    grezzo('medlymate.aggiornato', new Date().toISOString());
    grezzo('medlymate.daCaricare', true);
    for (const f of alCambioSincronizzato) f();
  }
  avvisa();
  return ok;
}

// Chi deve sapere che un dato da sincronizzare è cambiato (il caricamento verso l'account).
const alCambioSincronizzato = new Set();
export const quandoCambiaSincronizzato = (f) => { alCambioSincronizzato.add(f); return () => alCambioSincronizzato.delete(f); };

// Rilegge tutto da localStorage (dopo aver preso i dati dall'account o dopo l'uscita).
export function ricarica() { memoria.clear(); avvisa(); }
export const leggiGrezzo = (chiave, iniziale) => { try { return JSON.parse(localStorage.getItem(chiave)) ?? iniziale; } catch { return iniziale; } };

function avvisa() {
  versione += 1;
  for (const f of ascoltatori) f();
}

// Un'altra scheda ha cambiato i dati: si rilegge tutto.
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === null || e.key.startsWith('medlymate.')) { memoria.clear(); avvisa(); }
  });
}

const iscrivi = (f) => { ascoltatori.add(f); return () => ascoltatori.delete(f); };
export const useVersioneDati = () => useSyncExternalStore(iscrivi, () => versione, () => versione);
