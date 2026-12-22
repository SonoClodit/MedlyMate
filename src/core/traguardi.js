// Gamification discreta (PRD §9): livelli di preparazione, timbri sul libretto, costanza della settimana,
// punti e traguardi. Tutto si calcola dai dati che l'app ha già (studio registrato, storico Focus, esami):
// niente da salvare, niente da perdere tra dispositivi. Regole: niente penalità per le pause, niente serie
// che si azzerano, le ore inserite a mano contano per il piano ma non danno punti.
import { addDays, weekdayOf } from './dates.js';
import { eRichiamo } from './richiamo.js';

export const LIVELLI = [['Pronto', 1], ['Consolidato', 0.6], ['In corso', 0.25], ['Avvio', 0]];
export const SOGLIE_TIMBRI = [0.25, 0.5, 0.75];
export const PUNTI_PER_LIVELLO = 200;
export const PUNTI = { sessione: 10, focus: 15, focusProfondo: 10, giorno: 5, timbro: 20, pronto: 50 };
const FOCUS_PROFONDO_MIN = 90;
// una sessione Focus vale punti da 10 minuti di studio (stessa regola nel database, privato.punti_base)
export const FOCUS_MINIMO_MIN = 10;

const quotaDi = ({ fattiMin = 0, fabbisognoMin = 0 }) => (fabbisognoMin > 0 ? Math.min(1, fattiMin / fabbisognoMin) : 0);
const manuale = (id, f) => Boolean(f?.manuale) || id.startsWith('manuale|');
const daFocus = (id) => id.includes('|focus|');

export function livelloPreparazione(e) {
  const quota = quotaDi(e);
  const i = LIVELLI.findIndex(([, soglia]) => (soglia === 1 ? e.fabbisognoMin > 0 && quota >= 1 : quota >= soglia));
  const [nome] = LIVELLI[i];
  if (i === 0) return { nome, quota, prossimo: null };
  const [prossimo, soglia] = LIVELLI[i - 1];
  return { nome, quota, prossimo: { nome: prossimo, mancaMin: Math.max(0, Math.ceil(soglia * e.fabbisognoMin - (e.fattiMin ?? 0))) } };
}

export function timbri(e) {
  const quota = quotaDi(e);
  const t = SOGLIE_TIMBRI.map((s) => quota >= s);
  return { timbri: t, sigillo: e.fabbisognoMin > 0 && quota >= 1, quanti: t.filter(Boolean).length };
}

// Le schede degli esami contano lo studio fino a ieri; per i premi conta anche quello di oggi.
export function progressoEsami(esami, fatti, oggi) {
  const diOggi = {};
  for (const [id, f] of Object.entries(fatti)) if (f?.data === oggi && !eRichiamo(id, f)) diOggi[f.esameId] = (diOggi[f.esameId] ?? 0) + f.minuti;
  return esami.map((e) => ({ ...e, fattiMin: Math.min(e.fabbisognoMin ?? Infinity, (e.fattiMin ?? 0) + (diOggi[e.id] ?? 0)) }));
}

export function giorniConStudio(fatti = {}, sessioni = []) {
  const giorni = new Set();
  for (const [id, f] of Object.entries(fatti)) if (!manuale(id, f) && f?.minuti > 0 && f.data) giorni.add(f.data);
  for (const s of sessioni) if (s?.studioMin > 0 && s.data) giorni.add(s.data);
  return giorni;
}

const lunediDi = (data) => addDays(data, -((weekdayOf(data) + 6) % 7));

// Giorni con studio nella settimana in corso (da lunedì). Il lunedì si riparte da zero, senza penalità.
export function costanza(giorni, oggi) {
  const dal = lunediDi(oggi);
  const trascorsi = ((weekdayOf(oggi) + 6) % 7) + 1;
  let n = 0;
  for (let i = 0; i < trascorsi; i++) if (giorni.has(addDays(dal, i))) n += 1;
  return { giorni: n, trascorsi, dal };
}

// esami: con fattiMin e fabbisognoMin (meglio se da progressoEsami)
// bonusInsieme: punti "studio insieme" calcolati dal database (supabase/gioco.sql, bonus_insieme)
export function punti({ fatti = {}, sessioni = [], esami = [], bonusInsieme = 0 }) {
  const sessioniPiano = Object.entries(fatti).filter(([id, f]) => !manuale(id, f) && !daFocus(id)).length;
  const valide = sessioni.filter((s) => (s.studioMin ?? 0) >= FOCUS_MINIMO_MIN);
  const profonde = valide.filter((s) => (s.studioMin ?? 0) >= FOCUS_PROFONDO_MIN).length;
  const giorni = giorniConStudio(fatti, sessioni).size;
  const quantiTimbri = esami.reduce((t, e) => t + timbri(e).quanti, 0);
  const pronti = esami.filter((e) => timbri(e).sigillo).length;
  const voci = [
    { voce: 'Sessioni del piano completate', quante: sessioniPiano, punti: sessioniPiano * PUNTI.sessione },
    { voce: 'Sessioni Focus', quante: valide.length, punti: valide.length * PUNTI.focus },
    { voce: 'Sessioni Focus di almeno 90 minuti', quante: profonde, punti: profonde * PUNTI.focusProfondo },
    { voce: 'Giorni con studio', quante: giorni, punti: giorni * PUNTI.giorno },
    { voce: 'Timbri sul libretto', quante: quantiTimbri, punti: quantiTimbri * PUNTI.timbro },
    { voce: 'Esami pronti', quante: pronti, punti: pronti * PUNTI.pronto },
    ...(bonusInsieme > 0 ? [{ voce: 'Studio insieme agli amici', quante: null, punti: Math.round(bonusInsieme) }] : []),
  ];
  return { voci, totale: voci.reduce((t, v) => t + v.punti, 0) };
}

export function livelloStudente(totale) {
  const livello = 1 + Math.floor(totale / PUNTI_PER_LIVELLO);
  const prossimoA = livello * PUNTI_PER_LIVELLO;
  return { livello, punti: totale, prossimoA, manca: prossimoA - totale };
}

const RIPASSO = /\|ripasso(\||#|$)/;

export function traguardi({ fatti = {}, sessioni = [], esami = [] }) {
  const giorni = giorniConStudio(fatti, sessioni);
  const perSettimana = new Map();
  for (const g of giorni) { const l = lunediDi(g); perSettimana.set(l, (perSettimana.get(l) ?? 0) + 1); }
  const ripassi = Object.entries(fatti).filter(([id, f]) => !manuale(id, f) && RIPASSO.test(id)).length;
  return [
    { id: 'primo-focus', titolo: 'Prima sessione Focus', descrizione: 'Completa una sessione in Focus.', ottenuto: sessioni.length > 0 },
    { id: 'focus-profondo', titolo: 'Focus profondo', descrizione: 'Studia almeno 90 minuti in una sola sessione Focus.', ottenuto: sessioni.some((s) => (s.studioMin ?? 0) >= FOCUS_PROFONDO_MIN) },
    { id: 'costanza', titolo: 'Costanza', descrizione: 'Studia in 5 giorni diversi della stessa settimana.', ottenuto: [...perSettimana.values()].some((n) => n >= 5) },
    { id: 'ripassi', titolo: 'Ripassi', descrizione: 'Completa 10 sessioni di ripasso del piano.', ottenuto: ripassi >= 10 },
    { id: 'dieci-ore', titolo: '10 ore su un esame', descrizione: 'Arriva a 10 ore di studio su un esame.', ottenuto: esami.some((e) => (e.fattiMin ?? 0) >= 600) },
    { id: 'pronto', titolo: 'Pronto per l’esame', descrizione: 'Completa tutte le ore stimate di un esame: arriva il sigillo.', ottenuto: esami.some((e) => timbri(e).sigillo) },
  ];
}

// Cosa c'è di nuovo rispetto all'ultima volta su questo dispositivo, per festeggiarlo una volta sola.
// stato: { timbri: { [esameId]: quanti }, sigilli: [esameId], traguardi: [id] }. Senza visti: niente festa.
export function novita(ora, visti) {
  if (!visti) return [];
  const out = [];
  for (const [esameId, n] of Object.entries(ora.timbri ?? {})) if (n > (visti.timbri?.[esameId] ?? 0)) out.push({ tipo: 'timbro', esameId, numero: n });
  for (const esameId of ora.sigilli ?? []) if (!(visti.sigilli ?? []).includes(esameId)) out.push({ tipo: 'sigillo', esameId });
  for (const id of ora.traguardi ?? []) if (!(visti.traguardi ?? []).includes(id)) out.push({ tipo: 'traguardo', id });
  return out;
}
