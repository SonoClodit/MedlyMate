// Taratura dei prezzi dell'ospedale: simula settimane di studio di tre tipi di studente e guarda quando arriva
// ogni stadio, quando è tutto costruito e quanto si aspetta tra un acquisto e l'altro.
// I punti a settimana vengono dalle regole vere (traguardi.js, PUNTI): cambiando le regole cambia la taratura.
// Quando ci saranno dati veri d'uso, basta mettere qui le abitudini osservate al posto di queste stime.
import { PUNTI, PUNTI_PER_LIVELLO } from './traguardi.js';
import { STADI, REPARTI, OSPEDALE_INIZIALE, acquista, statoOspedale, saldo } from './ospedale.js';

// giorni a settimana, sessioni al giorno, quota fatta in Focus, quota di Focus da almeno 90 minuti, ore a sessione
export const PROFILI = {
  leggero: { giorni: 4, sessioni: 2, focus: 0, profonde: 0, ore: 1.25 },
  regolare: { giorni: 5, sessioni: 3, focus: 0.5, profonde: 0.5, ore: 1.25 },
  intenso: { giorni: 6, sessioni: 4, focus: 1, profonde: 0.8, ore: 1.4 },
};
// timbri (3 × 20) e sigillo (50) di un esame medio da 8 CFU (120 ore): punti per ora di studio
const PREMI_PER_ORA = (3 * PUNTI.timbro + PUNTI.pronto) / 120;

export function puntiSettimana(p) {
  const n = p.giorni * p.sessioni;
  const focus = n * p.focus;
  return Math.round(n * PUNTI.sessione + focus * PUNTI.focus + focus * p.profonde * PUNTI.focusProfondo
    + p.giorni * PUNTI.giorno + n * p.ore * PREMI_PER_ORA);
}

// Strategia di uno studente tipo: appena può compra il prossimo stadio (se ha il livello ma non i punti,
// mette da parte); altrimenti compra il reparto più economico che può permettersi.
export function simula(perSettimana, { settimane = 200 } = {}) {
  let o = OSPEDALE_INIZIALE;
  let guadagnati = 0;
  const stadi = {}; const acquisti = [];
  let tutto = null;
  for (let w = 1; w <= settimane; w++) {
    guadagnati += perSettimana;
    const conto = { guadagnati, livello: 1 + Math.floor(guadagnati / PUNTI_PER_LIVELLO) };
    for (;;) {
      const s = statoOspedale(o);
      const prossimo = STADI[s.indiceStadio + 1];
      if (prossimo && conto.livello >= prossimo.livello) {
        const r = acquista(o, { tipo: 'stadio', id: prossimo.id }, conto, `s${w}`);
        if (!r.errore) { o = r.ospedale; stadi[prossimo.id] = w; acquisti.push(w); continue; }
        break; // mette da parte per lo stadio
      }
      const liberi = REPARTI.filter((x) => STADI.findIndex((st) => st.id === x.stadio) <= s.indiceStadio && !s.reparti.includes(x.id))
        .sort((a, b) => a.costo - b.costo);
      const scelto = liberi.find((x) => x.costo <= saldo(guadagnati, o));
      if (!scelto) break;
      o = acquista(o, { tipo: 'reparto', id: scelto.id }, conto, `s${w}`).ospedale;
      acquisti.push(w);
    }
    const s = statoOspedale(o);
    if (!tutto && s.indiceStadio === STADI.length - 1 && s.reparti.length === REPARTI.length) { tutto = w; break; }
  }
  const attese = acquisti.map((w, i) => (i ? w - acquisti[i - 1] : w));
  return { stadi, tutto, primo: acquisti[0] ?? null, attesaMassima: Math.max(0, ...attese), acquisti: acquisti.length };
}
