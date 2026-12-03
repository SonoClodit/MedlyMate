// Mappa isometrica 2.5D semi-libera dell'ospedale (Fase 3): nove zone, ognuna con una griglia di slot; i reparti si spostano
// su slot liberi senza perdere livello né storia. Le sinergie dipendono dalla vicinanza e riducono la durata dei progetti a tempo
// (mai punti, mai velocità a pagamento). Dati puri: la scena 3D la legge dopo.
import { ZONE, SINERGIE } from './progressione.js';

const COLONNE_ZONA = 3;           // ogni zona è una griglia di 3 colonne
const PASSO_ZONA = 5;             // distanza tra le origini delle zone (3 slot + 2 di corridoio)
const ORDINE_ZONE = Object.keys(ZONE);

export function slotDellaZona(zona) {
  const n = ZONE[zona]?.reparti.length + 2;
  return Number.isFinite(n) ? Array.from({ length: n }, (_, slot) => ({ zona, slot })) : [];
}

export function coordinate({ zona, slot }) {
  const k = ORDINE_ZONE.indexOf(zona);
  const ox = (k % 3) * PASSO_ZONA, oy = Math.floor(k / 3) * (PASSO_ZONA + 1);
  return { x: ox + (slot % COLONNE_ZONA), y: oy + Math.floor(slot / COLONNE_ZONA) };
}

// dove sta all'inizio un reparto: nella sua zona, nell'ordine del catalogo
export function posizioneIniziale(id) {
  for (const [zona, d] of Object.entries(ZONE)) { const i = d.reparti.indexOf(id); if (i >= 0) return { zona, slot: i }; }
  return null;
}

export const distanza = (a, b) => { const p = coordinate(a), q = coordinate(b); return Math.max(Math.abs(p.x - q.x), Math.abs(p.y - q.y)); };

// mappa = { [repartoId]: { zona, slot, livello, costruitoIl, ... } }
export function sposta(mappa, id, zona, slot) {
  const x = mappa?.[id];
  if (!x) return { mappa, errore: 'Reparto non costruito' };
  if (!slotDellaZona(zona).some((s) => s.slot === slot)) return { mappa, errore: 'Posto inesistente' };
  if (Object.entries(mappa).some(([altro, p]) => altro !== id && p.zona === zona && p.slot === slot)) return { mappa, errore: 'Posto occupato' };
  return { mappa: { ...mappa, [id]: { ...x, zona, slot } }, errore: null };
}

// reparti costruiti vicini (stessa zona o slot adiacenti: distanza al massimo 1)
export const vicini = (mappa, id) => Object.entries(mappa).filter(([altro, p]) => altro !== id && mappa[id] && distanza(mappa[id], p) <= 1).map(([altro]) => altro);

// quante sinergie del reparto sono attive: l'altro reparto della coppia c'è ed è vicino
export function sinergieAttive(mappa, id, coppie = SINERGIE) {
  const v = new Set(vicini(mappa, id));
  return coppie.filter(([a, b]) => (a === id && v.has(b)) || (b === id && v.has(a))).length;
}

export const riduzioneDurata = (sinergie) => Math.min(0.3, 0.1 * Math.max(0, sinergie));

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

