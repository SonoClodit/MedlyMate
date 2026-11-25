// Sincronizzazione tra il dispositivo e l'account (Supabase): un solo documento per utente.
// Regola semplice, adatta a chi usa un dispositivo alla volta: vince la copia aggiornata più di recente.
// I dati lasciati sul dispositivo da un altro utente non si usano e non si caricano mai.

import { unisciSessioni } from './storico.js';

export const CHIAVI_SINCRONIZZATE = ['impostazioni', 'appelli', 'moduli', 'fatti', 'pianoGiorno', 'sessioni'];

const tempo = (t) => (t ? Date.parse(t) : -Infinity);
const vuoto = (d) => !d || Object.keys(d).length === 0;

export function scegliStato({ locale, remoto, utente = null }) {
  const localeValido = locale && !vuoto(locale.dati) && (!locale.utente || !utente || locale.utente === utente);
  if (!remoto) {
    return localeValido ? { usa: 'locale', dati: locale.dati, carica: true } : { usa: 'nessuno', dati: {}, carica: false };
  }
  if (localeValido && tempo(locale.aggiornato) > tempo(remoto.aggiornato)) {
    return { usa: 'locale', dati: conSessioni(locale.dati, remoto.dati), carica: true };
  }
  if (!localeValido) return { usa: 'remoto', dati: remoto.dati, carica: false };
  // Vince l'account, ma le sessioni Focus registrate solo su questo dispositivo non si perdono.
  const dati = conSessioni(remoto.dati, locale.dati);
  const mancavano = (dati.sessioni?.length ?? 0) > (remoto.dati?.sessioni?.length ?? 0);
  return { usa: 'remoto', dati: mancavano ? dati : remoto.dati, carica: mancavano };
}

// Lo storico delle sessioni si unisce sempre (per id): è solo in aggiunta, due dispositivi non si sovrascrivono.
function conSessioni(vince, altro) {
  if (!vince?.sessioni && !altro?.sessioni) return vince;
  return { ...vince, sessioni: unisciSessioni(vince?.sessioni, altro?.sessioni) };
}

// Configurazione iniziale: corso e anno, lezioni e insegnamenti seguiti, ore di studio.
export const PASSI = ['corso', 'lezioni', 'ore'];
export const serveConfigurazione = (impostazioni) => !impostazioni?.configurato;
export const passoConfigurazione = (impostazioni) => (PASSI.includes(impostazioni?.passo) ? impostazioni.passo : 'corso');
