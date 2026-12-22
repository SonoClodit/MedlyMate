// Sincronizzazione tra il dispositivo e l'account (Supabase): un solo documento per utente.
// Regola semplice, adatta a chi usa un dispositivo alla volta: vince la copia aggiornata più di recente.
// I dati lasciati sul dispositivo da un altro utente non si usano e non si caricano mai.

import { unisciSessioni } from './storico.js';
import { unisciOspedale } from './ospedale.js';

export const CHIAVI_SINCRONIZZATE = ['impostazioni', 'appelli', 'moduli', 'fatti', 'pianoGiorno', 'sessioni', 'ospedale'];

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
  const mancavano = (dati.sessioni?.length ?? 0) > (remoto.dati?.sessioni?.length ?? 0)
    || (dati.ospedale?.acquisti?.length ?? 0) > (remoto.dati?.ospedale?.acquisti?.length ?? 0);
  return { usa: 'remoto', dati: mancavano ? dati : remoto.dati, carica: mancavano };
}

// Storico delle sessioni e acquisti dell'ospedale si uniscono sempre (per id): sono solo in aggiunta,
// due dispositivi non si sovrascrivono.
function conSessioni(vince, altro) {
  let out = vince;
  if (vince?.sessioni || altro?.sessioni) out = { ...out, sessioni: unisciSessioni(vince?.sessioni, altro?.sessioni) };
  if (vince?.ospedale || altro?.ospedale) out = { ...out, ospedale: unisciOspedale(vince?.ospedale, altro?.ospedale) };
  return out;
}

// Configurazione iniziale: corso e anno, lezioni e insegnamenti seguiti, ore di studio.
export const PASSI = ['corso', 'esami', 'lezioni', 'ore', 'ospedale']; // 'ospedale': nome utente, nome e facciata (si può rimandare)
export const serveConfigurazione = (impostazioni) => !impostazioni?.configurato;
export const passoConfigurazione = (impostazioni) => (PASSI.includes(impostazioni?.passo) ? impostazioni.passo : 'corso');

// Unione "a tre vie" tra dispositivo e account. base = l'ultima versione concordata con l'account su questo
// dispositivo. Per ogni dato: se è cambiato da una parte sola vince quella parte; se è cambiato da entrambe
// si scende nei campi (una spunta su iPhone e un'ora cambiata su iPad restano tutte e due); se lo stesso campo
// è cambiato da entrambe vince il dispositivo in uso. Le sessioni Focus si uniscono sempre per id.
const uguali = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const oggetto = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);

// Elenchi di oggetti con un id (impegni, eventi di un giorno, registrazioni dei pasti): si uniscono elemento per
// elemento, mai sostituendo l'elenco intero. Aggiunto da una parte: resta; tolto da una parte e uguale all'altra:
// resta tolto; cambiato da una parte sola: vale quella; cambiato da entrambe (o tolto e cambiato): vince il dispositivo in uso.
const conId = (a) => Array.isArray(a) && a.every((x) => oggetto(x) && typeof x.id === 'string');
function unisciPerId(base, locale, remoto) {
  const per = (a) => new Map((a ?? []).map((x) => [x.id, x]));
  const [b, l, r] = [per(base), per(locale), per(remoto)];
  const out = [];
  for (const id of new Set([...l.keys(), ...r.keys()])) {
    const x = unisci(b.get(id), l.get(id), r.get(id));
    if (x !== undefined) out.push(x);
  }
  return out;
}

// Elenchi di stringhe che sono insiemi (le fasce già chieste oggi, i pasti tolti per oggi): aggiunto da una parte resta,
// tolto da una parte sola e invariato dall'altra resta tolto. Mai sostituiti dall'elenco di un solo dispositivo.
const INSIEMI = new Set(['pastiChiesti', 'pastiNo', 'pastiSaltati']);
function unisciInsieme(base, locale, remoto) {
  const b = new Set(Array.isArray(base) ? base : []);
  const l = new Set(locale); const r = new Set(remoto);
  return [...new Set([...locale, ...remoto])].filter((x) => (l.has(x) && r.has(x)) || (l.has(x) && !b.has(x)) || (r.has(x) && !b.has(x)));
}

function unisci(base, locale, remoto) {
  if (uguali(locale, remoto)) return locale;
  // il server senza questo dato (riga vuota o chiave assente) non è una cancellazione: si tiene il dispositivo
  if (uguali(locale, base)) return remoto === undefined ? locale : remoto;
  if (uguali(remoto, base)) return locale;
  if (conId(locale) && conId(remoto) && (base === undefined || conId(base))) return unisciPerId(base, locale, remoto);
  if (oggetto(locale) && oggetto(remoto)) {
    const out = {};
    for (const k of new Set([...Object.keys(locale), ...Object.keys(remoto)])) {
      if (INSIEMI.has(k) && Array.isArray(locale[k]) && Array.isArray(remoto[k])) { out[k] = unisciInsieme(oggetto(base) ? base[k] : undefined, locale[k], remoto[k]); continue; }
      const v = unisci(oggetto(base) ? base[k] : undefined, locale[k], remoto[k]);
      if (v !== undefined) out[k] = v;
    }
    return out;
  }
  return locale;
}

export function unisciStati(base = {}, locale = {}, remoto = {}) {
  const out = {};
  for (const k of CHIAVI_SINCRONIZZATE) {
    let v;
    if (k === 'sessioni') v = locale?.sessioni || remoto?.sessioni ? unisciSessioni(locale?.sessioni, remoto?.sessioni) : undefined;
    else if (k === 'ospedale') {
      // nome e facciata con l'unione a tre vie, acquisti sempre uniti per id
      v = locale?.ospedale || remoto?.ospedale
        ? { ...unisci(base?.ospedale, locale?.ospedale, remoto?.ospedale), ...(({ acquisti, progetti, mappa, avvisi }) => ({ acquisti, ...(progetti ? { progetti } : {}), ...(mappa ? { mappa } : {}), ...(avvisi ? { avvisi } : {}) }))(unisciOspedale(locale?.ospedale, remoto?.ospedale)) }
        : undefined;
    } else v = unisci(base?.[k], locale?.[k], remoto?.[k]);
    if (v !== undefined) out[k] = v;
  }
  return out;
}
