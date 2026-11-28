// Importazione delle lezioni dall'iCal di orari.units.it, con confronto rispetto a quanto già visto.
// Un file vuoto o un sito irraggiungibile non cancellano mai nulla (vedi riconciliaLezioni).
import { parseOrari, elencoInsegnamenti, riconciliaLezioni } from './orari.js';

const AGGIORNA_OGNI_MS = 6 * 3600e3;

// Nomi di esami e moduli del corso e anno: aiutano a separare l'insegnamento dal docente.
export function nomiNoti(piani, corso, anno) {
  const nomi = new Set();
  for (const e of piani.filter((x) => x.corso === corso && x.anno === anno)) {
    nomi.add(e.nome.toUpperCase());
    nomi.add(e.nome.replace(/^C\.I\.\s+/i, '').toUpperCase());
    for (const m of e.moduli ?? []) nomi.add(String(m.nome ?? m).toUpperCase());
  }
  return [...nomi];
}

const conta = (n, uno, molti) => `${n} ${n === 1 ? uno : molti}`;

export function importaOrari({ testo, nomi = [], viste = [], esclusioni = [], utente = [] }) {
  const { lezioni: dalSito, sospensioni } = parseOrari(testo, { nomiNoti: nomi });
  const { lezioni, nuoveViste } = riconciliaLezioni({ dalSito, viste, esclusioni, utente });
  const insegnamenti = elencoInsegnamenti(lezioni);
  const annullate = lezioni.filter((l) => l.stato === 'annullata').length;
  const cambiate = lezioni.filter((l) => l.stato === 'cambiata').length;
  const parti = [`${conta(lezioni.length, 'lezione', 'lezioni')} di ${conta(insegnamenti.length, 'insegnamento', 'insegnamenti')}`];
  if (cambiate) parti.push(conta(cambiate, 'cambiata', 'cambiate'));
  if (annullate) parti.push(conta(annullate, 'annullata', 'annullate'));
  return { lezioni, nuoveViste, sospensioni, insegnamenti, vuoto: dalSito.length === 0, messaggio: parti.join(', ') };
}

export const serveAggiornare = (ultimaMs, oraMs) => !ultimaMs || oraMs - ultimaMs > AGGIORNA_OGNI_MS;

// Dalla lista dei seguiti a quella dei non seguiti: con gli insegnamenti conosciuti adesso, quelli non nella lista
// diventano "non seguiti"; i corsi che arriveranno dopo saranno seguiti da soli.
export function migraSeguiti(imp, insegnamenti) {
  if (Array.isArray(imp?.seguiti)) return { seguiti: null, nonSeguiti: insegnamenti.filter((n) => !imp.seguiti.includes(n)) };
  return { seguiti: null, nonSeguiti: imp?.nonSeguiti ?? [] };
}

// Dopo un'importazione: tiene solo gli insegnamenti seguiti che esistono ancora; null = tutti.
export function seguitiValidi(seguiti, insegnamenti) {
  if (!seguiti) return null;
  const ok = seguiti.filter((s) => insegnamenti.includes(s));
  return ok.length ? ok : null;
}
