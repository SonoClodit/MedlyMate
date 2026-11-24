// Dati dello studente nel browser: stesse chiavi dell'app attuale (src/ui/app.js), così le due
// interfacce leggono e scrivono gli stessi dati. Ogni accesso è protetto: in navigazione privata
// i dati restano solo in memoria. Le chiavi sincronizzate segnano "da caricare" come fa l'app attuale,
// che le invia all'account alla prossima apertura.
import { useSyncExternalStore } from 'react';

export const CHIAVI = {
  impostazioni: 'medlymate.impostazioni',
  appelli: 'medlymate.appelli',
  moduli: 'medlymate.moduli',
  fatti: 'medlymate.fatti',
  pianoGiorno: 'medlymate.pianoGiorno',
  orari: 'medlymate.orari',
  focus: 'medlymate.focus',
  tema: 'medlymate.tema',
};
const SINCRONIZZATE = new Set([CHIAVI.impostazioni, CHIAVI.appelli, CHIAVI.moduli, CHIAVI.fatti, CHIAVI.pianoGiorno]);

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

function grezzo(chiave, valore) {
  try {
    if (valore === undefined || valore === null) localStorage.removeItem(chiave);
    else localStorage.setItem(chiave, JSON.stringify(valore));
  } catch { /* resta in memoria */ }
}

export function scrivi(chiave, valore) {
  const prima = memoria.get(chiave);
  if (prima !== undefined && JSON.stringify(prima) === JSON.stringify(valore)) return;
  memoria.set(chiave, valore);
  grezzo(chiave, valore);
  if (SINCRONIZZATE.has(chiave)) {
    grezzo('medlymate.aggiornato', new Date().toISOString());
    grezzo('medlymate.daCaricare', true);
  }
  avvisa();
}

function avvisa() {
  versione += 1;
  for (const f of ascoltatori) f();
}

// Un'altra scheda (o l'app attuale) ha cambiato i dati: si rilegge tutto.
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === null || e.key.startsWith('medlymate.')) { memoria.clear(); avvisa(); }
  });
}

const iscrivi = (f) => { ascoltatori.add(f); return () => ascoltatori.delete(f); };
export const useVersioneDati = () => useSyncExternalStore(iscrivi, () => versione, () => versione);
