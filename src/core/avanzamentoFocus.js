// Testo dell'avviso di avanzamento di Focus: solo calcolo dai timestamp, nessuna chiamata a Notification.
// La notifica (app/src/dati/avanzamentoNotifica.js) usa sempre lo stesso tag: si aggiorna senza accumularsi.
import * as focus from './focus.js';

export const TAG_AVANZAMENTO = 'focus-avanzamento';
const minuti = (ms) => Math.floor(ms / 60_000);

export function testoAvanzamento(s, ora) {
  if (!s || s.stato === 'finita') return null;
  if (s.stato === 'pausa') {
    return { titolo: 'In pausa', corpo: `In pausa da ${minuti(focus.pausaInCorsoMs(s, ora))} min`, tag: TAG_AVANZAMENTO };
  }
  const studio = minuti(focus.tempi(s, ora).studioMs);
  const titolo = `Studio · ${studio} min`;
  if (s.modo === 'programmato' && s.obiettivoMin) {
    const manca = s.obiettivoMin - studio;
    const corpo = manca > 0 ? `Obiettivo ${s.obiettivoMin} min · mancano ${manca} min` : `Obiettivo ${s.obiettivoMin} min · obiettivo raggiunto`;
    return { titolo, corpo, tag: TAG_AVANZAMENTO };
  }
  const c = focus.statoCiclo(s, ora);
  if (c) return { titolo, corpo: `Tratto ${c.numero} · ${c.fase} ${minuti(c.trascorsoMs)} di ${minuti(c.durataMs)} min`, tag: TAG_AVANZAMENTO };
  return { titolo, corpo: 'Sessione libera', tag: TAG_AVANZAMENTO };
}
