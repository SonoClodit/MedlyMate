// Collegamento del nuovo sistema all'ospedale (Fase C, 03/12/2026).
// T = istante di attivazione dei punti da Focus (null finché non si attiva). Con T nullo, o non ancora raggiunto, ogni funzione
// dà esattamente lo stesso risultato delle regole di sempre (`ospedale.js`, `traguardi.js`): nulla cambia per lo studente.
// Dopo T:
// - i punti storici (guadagnati prima) contano per livello e classifica ma NON si spendono; si spendono solo i punti da Focus;
// - i reparti già costruiti restano e non costano nulla; lo stadio non scende mai per chi lo aveva;
// - ogni reparto nuovo parte come progetto a tempo (serve un costruttore libero), il costo si addebita all'avvio;
// - si sale di stadio con il livello e tutti i principali degli stadi prima; i secondari non bloccano mai nulla.
import { STADI, REPARTI, OSPEDALE_INIZIALE, statoOspedale, saldo } from './ospedale.js';
import { stadioRaggiunto, prerequisitoSoddisfatto, ZONE, zonaDi, SINERGIE } from './progressione.js';
import { posizioneIniziale, sinergieAttive, slotDellaZona, coordinate, vicini } from './mappa.js';
import { COSTRUTTORI, progettiInCorso, avviaProgetto, puoPotenziare, requisitoPotenziamentoMin, LIVELLO_MASSIMO } from './costruzione.js';
import { puntiFocus as calcolaFocus } from './puntifocus.js';
import { PUNTI_PER_LIVELLO, punti as puntiVecchi } from './traguardi.js';

const ms = (t) => (t == null ? null : typeof t === 'number' ? t : Date.parse(t));
export const attivo = (T, adesso) => { const t = ms(T); return t != null && Number.isFinite(t) && adesso >= t; };

const reparto = (id) => REPARTI.find((r) => r.id === id);
const indiceStadio = (id) => STADI.findIndex((s) => s.id === id);
const repartiAcquistati = (o) => (o?.acquisti ?? []).filter((a) => a.tipo === 'reparto');

// Reparti finiti: acquistati e senza un progetto di costruzione ancora in corso. Chi non ha progetti (ospedale di oggi) li ha tutti.
export function costruitiFocus(o, adesso) {
  const incorso = new Set(progettiInCorso(o?.progetti, adesso).filter((p) => p.tipo === 'reparto').map((p) => p.reparto));
  return repartiAcquistati(o).map((a) => a.voce).filter((id) => !incorso.has(id));
}


export function contoOspedale({ attivazione, adesso, ospedale, puntiLegacy = 0, livelloLegacy = 1, storici = 0, puntiFocus = 0, corso = 'medicina' }) {
  const o = ospedale ?? OSPEDALE_INIZIALE;
  if (!attivo(attivazione, adesso)) {
    const s = statoOspedale(o, livelloLegacy);
    return { modo: 'storico', livello: livelloLegacy, punti: puntiLegacy, guadagnati: puntiLegacy, spesi: s.spesi, saldo: saldo(puntiLegacy, o), stadio: s.indiceStadio,
      costruttoriLiberi: Infinity, costruiti: s.reparti };
  }
  const punti = storici + puntiFocus;
  const livello = 1 + Math.floor(punti / PUNTI_PER_LIVELLO);
  const costruiti = costruitiFocus(o, adesso);
  const vecchi = { ...o, acquisti: (o.acquisti ?? []).filter((a) => !a.focus) };                       // acquistati prima di T
  const ereditato = statoOspedale(vecchi, 1 + Math.floor(storici / PUNTI_PER_LIVELLO)).indiceStadio;     // la regola di prima: mai indietro
  const stadio = Math.max(ereditato, stadioRaggiunto(costruiti, livello, corso));
  const spesi = repartiAcquistati(o).filter((a) => a.focus).reduce((t, a) => t + (a.costo ?? 0), 0);
  const liberi = Math.max(0, COSTRUTTORI[stadio] - progettiInCorso(o.progetti, adesso).length);
  return { modo: 'focus', livello, punti, guadagnati: puntiFocus, spesi, saldo: Math.max(0, puntiFocus - spesi), stadio, costruttoriLiberi: liberi, costruiti };
}

// Perché un reparto si può o non si può avviare: 'pronto' | 'fatto' | 'incorso' | 'stadio' | 'prerequisito' | 'monete' | 'costruttori'
function verificaFocus(o, id, conto, adesso) {
  const r = reparto(id);
  if (!r) return { stato: 'sconosciuto', errore: 'Reparto sconosciuto' };
  if (repartiAcquistati(o).some((a) => a.voce === id)) {
    const incorso = progettiInCorso(o?.progetti, adesso).some((p) => p.tipo === 'reparto' && p.reparto === id);
    return incorso ? { stato: 'incorso', errore: 'Si sta già costruendo', voce: r } : { stato: 'fatto', errore: 'Questo reparto c’è già', voce: r };
  }
  if (indiceStadio(r.stadio) > conto.stadio) return { stato: 'stadio', errore: `Serve prima ${STADI[indiceStadio(r.stadio)].conArticolo}`, voce: r };
  if (!prerequisitoSoddisfatto(id, conto.costruiti)) return { stato: 'prerequisito', errore: 'Serve prima il reparto da cui dipende', voce: r };
  if (conto.saldo < r.costo) return { stato: 'monete', errore: `Ti mancano ${r.costo - conto.saldo} MedlyPoints`, voce: r };
  if (conto.costruttoriLiberi < 1) return { stato: 'costruttori', errore: 'Tutti i costruttori sono al lavoro', voce: r };
  return { stato: 'pronto', errore: null, voce: r };
}

export const negozioFocus = ({ ospedale, conto, adesso }) => REPARTI.map((r) => {
  const v = verificaFocus(ospedale, r.id, conto, adesso);
  return { tipo: 'reparto', ...r, stato: v.stato, motivo: v.errore };
});

export function acquistaFocus(o, id, conto, adesso, idProgetto, posto) {
  const v = verificaFocus(o, id, conto, adesso);
  if (v.errore) return { ospedale: o, errore: v.errore };
  const base = o ?? OSPEDALE_INIZIALE;
  const { posti: attuali, occ } = occupazione(base, adesso);
  const dove = posto ?? primoLibero(occ, zonaDi(id));
  if (!slotValido(dove)) return { ospedale: o, errore: 'Posto inesistente' };
  if (occ.has(chiaveSlot(dove))) return { ospedale: o, errore: 'Posto occupato' };
  const finiti = new Set(costruitiFocus(base, adesso));
  const posti = { ...Object.fromEntries(Object.entries(attuali).filter(([k]) => finiti.has(k))), [id]: dove };
  const sinergie = sinergieAttive(posti, id);
  const { progetti, errore } = avviaProgetto(base.progetti ?? [], { id: idProgetto, tipo: 'reparto', reparto: id, stadio: indiceStadio(v.voce.stadio), sinergie }, adesso, conto.stadio);
  if (errore) return { ospedale: o, errore };
  const acquisto = { id: `reparto:${id}`, tipo: 'reparto', voce: id, costo: v.voce.costo, quando: new Date(adesso).toISOString(), focus: true };
  return { ospedale: { ...base, acquisti: [...(base.acquisti ?? []), acquisto], progetti, mappa: { ...(base.mappa ?? {}), [id]: { zona: dove.zona, slot: dove.slot, quando: adesso } } }, errore: null };
}

export const livelloReparto = (o, id, adesso) => 1 + (o?.progetti ?? []).filter((p) => p.tipo === 'potenziamento' && p.reparto === id && p.fine <= adesso).length;

export function potenziaFocus({ ospedale, id, focusMinDopo, adesso, stadioOspedale, idProgetto }) {
  const o = ospedale ?? OSPEDALE_INIZIALE;
  const r = reparto(id);
  if (!r || !costruitiFocus(o, adesso).includes(id)) return { ospedale: o, errore: 'Il reparto non è ancora costruito' };
  if ((o.progetti ?? []).some((p) => p.reparto === id && p.fine > adesso)) return { ospedale: o, errore: 'Il reparto è già in lavori' };
  const attuale = livelloReparto(o, id, adesso);
  const stadio = indiceStadio(r.stadio);
  const p = puoPotenziare({ stadio, livello: attuale, focusMinDopo });
  if (!p.ok) return { ospedale: o, errore: p.motivo === 'livello-massimo' ? `Livello massimo (${LIVELLO_MASSIMO})` : `Mancano ${p.mancanoMin} minuti di Focus dopo la costruzione` };
  const finiti = new Set(costruitiFocus(o, adesso));
  const posti = Object.fromEntries(Object.entries(occupazione(o, adesso).posti).filter(([k]) => finiti.has(k)));
  const { progetti, errore } = avviaProgetto(o.progetti ?? [], { id: idProgetto, tipo: 'potenziamento', reparto: id, stadio, livello: attuale + 1, sinergie: sinergieAttive(posti, id) }, adesso, stadioOspedale);
  return errore ? { ospedale: o, errore } : { ospedale: { ...o, progetti }, errore: null };
}

// Chi non ha un profilo di gioco quando T scatta non ha una riga nel database: i suoi "punti storici" sono quelli che le vecchie regole
// dànno allo studio fatto PRIMA del giorno T (come farà il database quando creerà il profilo: niente premi dichiarati, niente bonus).
// Quello che viene dopo T non entra mai negli storici, e i punti storici non si spendono.
const giornoRoma = (ms) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Rome' }).format(new Date(ms));
export function storiciSenzaProfilo({ fatti = {}, sessioni = [], T }) {
  const dataT = giornoRoma(ms(T));
  const prima = (d) => typeof d === 'string' && d < dataT;
  const f = Object.fromEntries(Object.entries(fatti ?? {}).filter(([, v]) => prima(v?.data)));
  const s = (sessioni ?? []).filter((x) => x && prima(x.data));
  const t = puntiVecchi({ fatti: f, sessioni: s, esami: [], bonusInsieme: 0 }).totale;
  return Number.isFinite(t) && t > 0 ? t : 0;
}

// Stato del potenziamento di un reparto per l'interfaccia. Il Focus utile è quello fatto dopo la fine dei lavori di costruzione
// (per i reparti ereditati: dopo T, mai prima). Stati: 'in-costruzione' | 'incorso' | 'massimo' | 'focus' | 'possibile'.
export function statoPotenziamento({ ospedale, id, sessioni = [], T, adesso }) {
  const o = ospedale ?? OSPEDALE_INIZIALE;
  const r = reparto(id);
  const stadio = indiceStadio(r.stadio);
  const livello = livelloReparto(o, id, adesso);
  const costruzione = (o.progetti ?? []).find((p) => p.tipo === 'reparto' && p.reparto === id);
  const da = Math.max(ms(T) ?? 0, costruzione?.fine ?? 0);
  const haiMin = Math.floor(calcolaFocus(sessioni, { da }).minuti);
  const lavoro = progettiInCorso(o.progetti, adesso).find((p) => p.reparto === id);
  const base = { livello, stadio, haiMin, da };
  if (!costruitiFocus(o, adesso).includes(id)) return { ...base, stato: 'in-costruzione', restaMs: Math.max(0, (lavoro?.fine ?? adesso) - adesso) };
  if (lavoro) return { ...base, stato: 'incorso', restaMs: lavoro.fine - adesso, livelloNuovo: lavoro.livello };
  if (livello >= LIVELLO_MASSIMO) return { ...base, stato: 'massimo' };
  const serveMin = requisitoPotenziamentoMin(stadio, livello + 1);
  const mancanoMin = Math.max(0, serveMin - haiMin);
  return { ...base, serveMin, mancanoMin, livelloNuovo: livello + 1, stato: mancanoMin ? 'focus' : 'possibile' };
}

// ---- Mappa a zone (semi-libera): posizioni, scelta del posto, spostamenti, sinergie ----
// Posto di un reparto = mappa[id] ({ zona, slot, quando }, scritto all'acquisto o a uno spostamento) oppure, per chi c'era già prima di T, il
// posto del suo catalogo. Uno spostamento in corso tiene il reparto dov'era (`da`) e riserva il posto di arrivo fino alla fine (`fino`).
// Se due dispositivi scelgono lo stesso posto, vince chi l'ha scelto prima e l'altro passa al primo posto libero: mai due reparti nello stesso posto.
const FISSI = ['giardino', 'eliporto']; // il giardino copre il telo e l'eliporto sta sulla torre: non si spostano
export const chiaveSlot = (p) => `${p.zona}:${p.slot}`;
export const slotValido = (p) => Boolean(p) && Boolean(ZONE[p.zona]) && slotDellaZona(p.zona).some((s) => s.slot === p.slot);
export const tuttiGliSlot = () => Object.keys(ZONE).flatMap((z) => slotDellaZona(z));
function primoLibero(occ, zonaPreferita) {
  const ordine = [...(zonaPreferita ? slotDellaZona(zonaPreferita) : []), ...tuttiGliSlot()];
  return ordine.find((p) => !occ.has(chiaveSlot(p)));
}
export function occupazione(o, adesso) {
  const acq = repartiAcquistati(o).map((a) => a.voce);
  const occ = new Map(); const posti = {};
  const metti = (id, p, reale) => { const q = occ.has(chiaveSlot(p)) || !slotValido(p) ? primoLibero(occ, p?.zona) : p; occ.set(chiaveSlot(q), id); if (reale) posti[id] = { zona: q.zona, slot: q.slot }; return q; };
  const esplicite = Object.entries(o?.mappa ?? {}).filter(([id, p]) => acq.includes(id) && p && Number.isInteger(p.slot) && ZONE[p.zona])
    .sort(([i, p], [j, q]) => (p.quando ?? 0) - (q.quando ?? 0) || (i < j ? -1 : 1));
  for (const [id, p] of esplicite) {
    if (p.fino && p.fino > adesso && p.da) { metti(id, p.da, true); occ.set(chiaveSlot(p), id); } // in viaggio: ancora a casa, arrivo riservato
    else metti(id, p, true);
  }
  for (const id of acq.filter((x) => !esplicite.some(([k]) => k === x))) metti(id, posizioneIniziale(id) ?? primoLibero(occ), true);
  return { posti, occ };
}
export const posizioni = (o, adesso) => occupazione(o, adesso).posti;

// posto nella scena 3D: le 9 zone in cerchio attorno al corpo (il davanti resta libero), ogni zona una griglia di 3 colonne
const PASSO = 2.6, RAGGIO_ZONE = 19, COLONNE = 3;
export function mondo({ zona, slot }) {
  const k = Object.keys(ZONE).indexOf(zona);
  const n = ZONE[zona].reparti.length + 2;
  const a = ((k + 0.5) / Object.keys(ZONE).length) * 2 * Math.PI;
  const righe = Math.ceil(n / COLONNE);
  const col = slot % COLONNE, riga = Math.floor(slot / COLONNE);
  return { x: Math.sin(a) * RAGGIO_ZONE + (col - (COLONNE - 1) / 2) * PASSO, z: Math.cos(a) * RAGGIO_ZONE + (riga - (righe - 1) / 2) * PASSO };
}

// partner delle sinergie attive di un reparto (entrambi finiti e vicini)
export function sinergieDi(o, id, adesso) {
  const finiti = new Set(costruitiFocus(o, adesso));
  if (!finiti.has(id)) return [];
  const posti = Object.fromEntries(Object.entries(posizioni(o, adesso)).filter(([k]) => finiti.has(k)));
  const v = new Set(vicini(posti, id));
  return SINERGIE.filter(([a, b]) => (a === id && v.has(b)) || (b === id && v.has(a))).map(([a, b]) => (a === id ? b : a));
}

export function spostaReparto({ ospedale, id, a, conto, adesso, idProgetto }) {
  const o = ospedale ?? OSPEDALE_INIZIALE;
  const r = reparto(id);
  if (!r) return { ospedale: o, errore: 'Reparto sconosciuto' };
  if (FISSI.includes(id)) return { ospedale: o, errore: 'Questo reparto non si sposta' };
  if (!costruitiFocus(o, adesso).includes(id)) return { ospedale: o, errore: 'Il reparto non è ancora costruito' };
  if ((o.progetti ?? []).some((p) => p.reparto === id && p.fine > adesso)) return { ospedale: o, errore: 'Il reparto è già in lavori' };
  if (!slotValido(a)) return { ospedale: o, errore: 'Posto inesistente' };
  const { posti, occ } = occupazione(o, adesso);
  if (chiaveSlot(posti[id]) === chiaveSlot(a)) return { ospedale: o, errore: 'Il reparto è già lì' };
  if (occ.has(chiaveSlot(a))) return { ospedale: o, errore: 'Posto occupato' };
  const finiti = new Set(costruitiFocus(o, adesso));
  const dopo = { ...Object.fromEntries(Object.entries(posti).filter(([k]) => finiti.has(k))), [id]: a };
  const { progetti, errore } = avviaProgetto(o.progetti ?? [], { id: idProgetto, tipo: 'spostamento', reparto: id, stadio: indiceStadio(r.stadio), sinergie: sinergieAttive(dopo, id), a }, adesso, conto.stadio);
  if (errore) return { ospedale: o, errore };
  const p = progetti.at(-1);
  const voce = { zona: a.zona, slot: a.slot, quando: adesso, ...(p.fine > adesso ? { da: posti[id], fino: p.fine } : {}) };
  return { ospedale: { ...o, progetti, mappa: { ...(o.mappa ?? {}), [id]: voce } }, errore: null };
}
