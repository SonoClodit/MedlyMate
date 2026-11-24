// Quando proporre di aggiungere MedlyMate alla schermata Home. Funzioni pure.
// Se l'app è aperta dall'icona (display-mode standalone) non si propone mai. Su iOS l'app installata ha una
// memoria separata da Safari: dal browser non si può sapere se l'icona c'è già, quindi conta la risposta dello studente.
import { addDays } from './dates.js';

export const PROMEMORIA_DOPO_GIORNI = [3, 7, 14];

// 'ios' (iPhone, iPad anche quando si presenta come Mac), 'android', 'interno' (browser dentro Instagram,
// Facebook, TikTok…: lì non si può aggiungere alla Home), 'computer'.
export function piattaforma(userAgent = '', puntiTocco = 0) {
  const ua = String(userAgent);
  if (/Instagram|FBAN|FBAV|FB_IAB|TikTok|Line\/|Snapchat|Twitter|LinkedInApp/i.test(ua)) return 'interno';
  if (/iPhone|iPad|iPod/i.test(ua) || (/Macintosh/i.test(ua) && puntiTocco > 1)) return 'ios';
  if (/Android/i.test(ua)) return 'android';
  return 'computer';
}

// stato: { proposte, prossima: 'AAAA-MM-GG', basta, aggiunta } salvato sul dispositivo.
// Ritorna 'primo' (foglio con le istruzioni), 'promemoria' (scheda discreta in Oggi) o null.
export function daProporre({ installata, configurato, oggi, stato = {} }) {
  if (installata || !configurato || stato.basta || stato.aggiunta) return null;
  if (!stato.proposte) return 'primo';
  return stato.prossima && oggi >= stato.prossima ? 'promemoria' : null;
}

// risposta: 'piu-tardi' | 'mai' | 'fatto'
export function dopoRisposta(stato = {}, risposta, oggi) {
  if (risposta === 'mai') return { ...stato, basta: true };
  if (risposta === 'fatto') return { ...stato, aggiunta: true };
  const proposte = (stato.proposte ?? 0) + 1;
  if (proposte > PROMEMORIA_DOPO_GIORNI.length) return { ...stato, proposte, basta: true };
  return { proposte, prossima: addDays(oggi, PROMEMORIA_DOPO_GIORNI[proposte - 1]) };
}
