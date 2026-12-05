// Bozza del piazzamento di un reparto sulla mappa (03/12/2026). Se l'app si chiude mentre lo studente sceglie il posto, la bozza resta
// sul dispositivo e si riprende solo se ha ancora senso. Logica pura: niente browser, niente scrittura.
import { SPECIALI } from './ospedale.js';
import { costruitiFocus, avvisiAperti } from './economia.js';

export const VERSIONE_BOZZA = 1;
const MODI = ['nuovo', 'sposta', 'ricolloca'];

export const nuovaBozza = ({ modo, id, pos, avvio }) => ({ modo, id, pos, avvio, v: VERSIONE_BOZZA });

const posValida = (p) => Boolean(p) && Number.isInteger(p.c) && Number.isInteger(p.r);
export const bozzaBenFormata = (b) => Boolean(b) && typeof b === 'object' && b.v === VERSIONE_BOZZA && MODI.includes(b.modo)
  && typeof b.id === 'string' && b.id.length > 0 && posValida(b.pos) && typeof b.avvio === 'number';

// Il reparto della bozza 'nuovo' è già stato acquistato (per esempio da un altro dispositivo o da un tocco precedente).
export const giaFatto = (ospedale, b) => b?.modo === 'nuovo' && (ospedale?.acquisti ?? []).some((a) => a.id === `reparto:${b.id}`);

// 'riprendi' | 'chiudi' (già andata a buon fine) | 'scarta'. statoNegozio = lo stato del reparto in negozioFocus ('pronto' = acquistabile).
export function decisioneBozza(b, ospedale, adesso, { statoNegozio } = {}) {
  if (!bozzaBenFormata(b)) return 'scarta';
  if (b.modo === 'nuovo') {
    if (giaFatto(ospedale, b)) return 'chiudi';
    return statoNegozio === 'pronto' ? 'riprendi' : 'scarta';
  }
  if (b.modo === 'sposta') {
    if (SPECIALI.some((x) => x.id === b.id)) return (ospedale?.acquisti ?? []).some((a) => a.voce === b.id) ? 'riprendi' : 'scarta';
    const costruito = costruitiFocus(ospedale, adesso).includes(b.id);
    const inLavori = (ospedale?.progetti ?? []).some((p) => p.reparto === b.id && p.fine > adesso);
    return costruito && !inLavori ? 'riprendi' : 'scarta';
  }
  return avvisiAperti(ospedale, adesso).some((v) => v.reparto === b.id) ? 'riprendi' : 'scarta';
}
