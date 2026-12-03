// Costruzioni dell'ospedale (Fase 3): costruttori, progetti a tempo e potenziamenti dei reparti. Dati e regole pure.
// Il tempo viene sempre dai timestamp (inizio, fine): nessuna penalità per inattività, nessuna generazione passiva di punti,
// nessuna accelerazione a pagamento. Solo il Focus effettivo e le sinergie architettoniche accorciano o sbloccano.
import { riduzioneDurata } from './mappa.js';

export const ORA = 3600000;
export const GIORNO = 24 * ORA;
export const COSTRUTTORI = [1, 2, 2, 3, 3, 4];                       // per stadio, da Ambulatorio a Policlinico
const GIORNI_REPARTO = [0.5, 1, 1, 2, 2, 3];
const GIORNI_GRANDE_OPERA = [3, 3.5, 4, 5, 6, 7];
const ORE_SPOSTAMENTO = [0, 0.25, 0.5, 1, 1.5, 2];
export const LIVELLO_MASSIMO = 3;

// Durata di un progetto: { tipo: 'reparto'|'potenziamento'|'spostamento'|'grande-opera', stadio (0-5), livello (2|3), sinergie }
export function durataMs({ tipo, stadio = 0, livello = 2, sinergie = 0 }) {
  const i = Math.max(0, Math.min(5, stadio));
  const base = tipo === 'reparto' ? GIORNI_REPARTO[i] * GIORNO
    : tipo === 'potenziamento' ? GIORNI_REPARTO[i] * GIORNO * (livello >= 3 ? 1.5 : 1)
    : tipo === 'grande-opera' ? GIORNI_GRANDE_OPERA[i] * GIORNO
    : ORE_SPOSTAMENTO[i] * ORA;
  return base * (1 - riduzioneDurata(sinergie));
}

// Ore di Focus effettivo dopo la costruzione per passare al livello 2 o 3 (stadio 0-5): 5 h + 2,5 h per stadio, il doppio per il livello 3.
export function requisitoPotenziamentoMin(stadio, livelloNuovo) {
  const ore = (5 + 2.5 * Math.max(0, Math.min(5, stadio))) * (livelloNuovo >= 3 ? 2 : 1);
  return ore * 60;
}
export function puoPotenziare({ stadio, livello, focusMinDopo = 0 }) {
  if (livello >= LIVELLO_MASSIMO) return { ok: false, motivo: 'livello-massimo', mancanoMin: 0 };
  const serve = requisitoPotenziamentoMin(stadio, livello + 1);
  const mancano = Math.max(0, serve - focusMinDopo);
  return { ok: mancano === 0, motivo: mancano ? 'focus' : null, mancanoMin: mancano };
}

export function nuovoProgetto({ id, tipo, reparto = null, stadio = 0, livello, sinergie = 0 }, adesso) {
  return { id, tipo, reparto, stadio, ...(livello ? { livello } : {}), inizio: adesso, fine: adesso + durataMs({ tipo, stadio, livello, sinergie }), stato: 'incorso' };
}
export const progettiInCorso = (progetti = [], adesso) => progetti.filter((p) => p.stato === 'incorso' && p.fine > adesso);
export const completati = (progetti = [], adesso) => progetti.filter((p) => p.fine <= adesso);
export const costruttoriLiberi = (progetti, adesso, stadio) => Math.max(0, COSTRUTTORI[Math.max(0, Math.min(5, stadio))] - progettiInCorso(progetti, adesso).length);

// → { progetti, errore }: stesso id = già avviato (nessuna modifica); senza costruttori liberi non parte e nulla si perde
export function avviaProgetto(progetti = [], richiesta, adesso, stadioOspedale = richiesta.stadio ?? 0) {
  if (progetti.some((p) => p.id === richiesta.id)) return { progetti, errore: null };
  if (costruttoriLiberi(progetti, adesso, stadioOspedale) < 1) return { progetti, errore: 'Tutti i costruttori sono al lavoro' };
  return { progetti: [...progetti, nuovoProgetto(richiesta, adesso)], errore: null };
}
