// Storico delle sessioni Focus finite: un record per sessione, sincronizzato con l'account.
// Due dispositivi possono registrare sessioni nello stesso periodo: lo storico si unisce per id, non si sovrascrive.
import { riepilogo } from './focus.js';

export const LIMITE_STORICO = 400;

const due = (n) => String(n).padStart(2, '0');
const giornoDi = (ms) => { const d = new Date(ms); return `${d.getFullYear()}-${due(d.getMonth() + 1)}-${due(d.getDate())}`; };

// risposte: { esiti: { [bloccoId o esameId]: 'completata' | 'parziale' }, pagine, nota, ripasso }
export function archiviaSessione(s, risposte = {}) {
  if (s.stato !== 'finita') return null;
  const r = riepilogo(s);
  if (!(r.studioMin > 0)) return null; // aperta e chiusa senza studio: non lascia traccia
  const esiti = risposte.esiti ?? {};
  const perAttivita = r.perAttivita.filter((a) => a.minuti > 0 || a.esameId).map((a) => ({
    esameId: a.esameId, argomento: a.argomento, bloccoId: a.bloccoId, minuti: a.minuti,
    esito: esiti[a.bloccoId ?? a.esameId] ?? null,
  }));
  const pagine = Number(risposte.pagine);
  return {
    id: s.id, data: giornoDi(s.inizio), inizio: s.inizio, fine: s.fine,
    modo: s.modo, obiettivoMin: s.obiettivoMin ?? null, ciclo: s.ciclo ?? null,
    studioMin: r.studioMin, pausaMin: r.pausaMin, interruzioniMin: r.interruzioniMin,
    segmenti: s.segmenti.length, cambi: s.cambi,
    esami: [...new Set(perAttivita.filter((a) => a.minuti > 0).map((a) => a.esameId).filter(Boolean))],
    perAttivita,
    pagine: Number.isFinite(pagine) && pagine > 0 ? Math.round(pagine) : null,
    nota: String(risposte.nota ?? '').trim() || null,
    ripasso: Boolean(risposte.ripasso),
  };
}

export function riepilogoOggi(storico = [], oggi) {
  const diOggi = storico.filter((x) => x.data === oggi);
  return {
    studioMin: diOggi.reduce((t, x) => t + (x.studioMin ?? 0), 0),
    sessioni: diOggi.length,
    esami: [...new Set(diOggi.flatMap((x) => x.esami ?? []))],
    completate: diOggi.flatMap((x) => x.perAttivita ?? []).filter((a) => a.esito === 'completata').length,
  };
}

export function unisciSessioni(a = [], b = []) {
  const per = new Map();
  for (const x of [...(a ?? []), ...(b ?? [])]) if (x?.id && !per.has(x.id)) per.set(x.id, x);
  return [...per.values()].sort((x, y) => (x.fine ?? 0) - (y.fine ?? 0)).slice(-LIMITE_STORICO);
}
