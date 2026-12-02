// Quando proporre di aggiungere MedlyMate alla schermata Home. Funzioni pure.
// Se l'app è aperta dall'icona (display-mode standalone) non si propone mai. Su iOS l'app installata ha una
// memoria separata da Safari: dal browser non si può sapere se l'icona c'è già, quindi conta la risposta dello studente.
import { addDays } from './dates.js';

export const PROMEMORIA_DOPO_GIORNI = [3, 7, 14];

// Come è aperta MedlyMate in questo momento, dai segnali del browser (mai da dati dell'account: vale per questo
// dispositivo e basta). 'installata' = dall'icona (standalone, a tutto schermo, finestra dell'app, TWA); 'browser' = in una scheda.
export function modalita({ displayMode = false, standaloneIos = false, daAppAndroid = false } = {}) {
  return displayMode || standaloneIos === true || daAppAndroid ? 'installata' : 'browser';
}

// 'ios' (iPhone, iPad anche quando si presenta come Mac), 'android' (anche i tablet che chiedono il "sito desktop":
// Linux con schermo tattile), 'interno' (browser dentro Instagram, Facebook, TikTok…: lì non si può aggiungere
// alla Home), 'computer'. clientPiattaforma: navigator.userAgentData?.platform, dove c'è.
export function piattaforma(userAgent = '', puntiTocco = 0, clientPiattaforma = '') {
  const ua = String(userAgent);
  if (/Instagram|FBAN|FBAV|FB_IAB|TikTok|Line\/|Snapchat|Twitter|LinkedInApp/i.test(ua)) return 'interno';
  if (/iPhone|iPad|iPod/i.test(ua) || (/Macintosh/i.test(ua) && puntiTocco > 1)) return 'ios';
  if (/Android/i.test(ua) || /^Android$/i.test(String(clientPiattaforma))) return 'android';
  if (/Linux/i.test(ua) && !/CrOS/i.test(ua) && puntiTocco > 1) return 'android'; // tablet Android con "sito desktop"
  return 'computer';
}

// Come si può aggiungere alla Home da qui: 'prompt' (il browser offre il pulsante Installa), 'istruzioni' (si guida lo
// studente passo per passo), 'non-disponibile' (browser dentro un'altra app: prima va aperta nel browser).
export function modoInstallazione({ piattaforma: p, puoInstallare = false }) {
  if (p === 'interno') return 'non-disponibile';
  return puoInstallare && p !== 'ios' ? 'prompt' : 'istruzioni';
}

// stato: { proposte, prossima: 'AAAA-MM-GG', basta, aggiunta } salvato SOLO su questo dispositivo (mai nell'account:
// un'installazione su un dispositivo non dice nulla sugli altri).
// Cosa si sa di questo dispositivo, oggi:
//  'installata'     aperta dall'icona adesso
//  'non-pronta'     configurazione non finita: niente proposte
//  'dichiarata'     lo studente (o l'installazione stessa) ha detto "aggiunta" su questo dispositivo
//  'ignorata'       "Non chiedermelo più" o promemoria finiti
//  'da-proporre'    aperta nel browser e mai proposta
//  'mostrata'       già proposta, il prossimo promemoria non è ancora dovuto
//  'promemoria'     già proposta, il promemoria è dovuto
export function statoInstallazione({ installata, configurato, oggi, stato = {} }) {
  if (installata) return 'installata';
  if (!configurato) return 'non-pronta';
  if (stato.aggiunta) return 'dichiarata';
  if (stato.basta) return 'ignorata';
  if (!stato.proposte) return 'da-proporre';
  return stato.prossima && oggi >= stato.prossima ? 'promemoria' : 'mostrata';
}

// Ritorna 'primo' (foglio con le istruzioni), 'promemoria' (scheda discreta in Oggi) o null.
export function daProporre(dati) {
  const s = statoInstallazione(dati);
  return s === 'da-proporre' ? 'primo' : s === 'promemoria' ? 'promemoria' : null;
}

// Il browser offre il pulsante Installa (beforeinstallprompt) solo se l'app NON è installata qui: quindi un "aggiunta"
// salvato prima (installata e poi tolta, o segnata per sbaglio) non è più vero e va tolto.
export function dopoPromptDisponibile(stato = {}) {
  if (!stato.aggiunta) return stato;
  const { aggiunta, ...resto } = stato; // eslint-disable-line no-unused-vars
  return resto;
}

// risposta: 'piu-tardi' | 'mai' | 'fatto'
export function dopoRisposta(stato = {}, risposta, oggi) {
  if (risposta === 'mai') return { ...stato, basta: true };
  if (risposta === 'fatto') return { ...stato, aggiunta: true };
  const proposte = (stato.proposte ?? 0) + 1;
  if (proposte > PROMEMORIA_DOPO_GIORNI.length) return { ...stato, proposte, basta: true };
  return { proposte, prossima: addDays(oggi, PROMEMORIA_DOPO_GIORNI[proposte - 1]) };
}
