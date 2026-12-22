// Statistiche dello studio, calcolate dai dati: blocchi spuntati e minuti di Focus (fatti) e storico delle sessioni.
// Le ore inserite a mano in Esami non contano: non sono studio registrato giorno per giorno. Nemmeno i richiami.
import { addDays, weekdayOf } from './dates.js';
import { eRichiamo, sessioniSenzaRichiami } from './richiamo.js';

const manuale = (id, f) => Boolean(f?.manuale) || id.startsWith('manuale|');
const validi = (fatti = {}) => Object.entries(fatti).filter(([id, f]) => !manuale(id, f) && !eRichiamo(id, f) && f?.minuti > 0 && f.data).map(([, f]) => f);

export const lunediDi = (iso) => addDays(iso, -((weekdayOf(iso) + 6) % 7));

function perGiorno(fatti) {
  const m = new Map();
  for (const f of validi(fatti)) m.set(f.data, (m.get(f.data) ?? 0) + f.minuti);
  return m;
}

// n settimane (da lunedì), la più vecchia prima: { dal, minuti, giorni, inCorso }
export function settimane(fatti, oggi, n = 8) {
  const g = perGiorno(fatti);
  const ora = lunediDi(oggi);
  return Array.from({ length: n }, (_, i) => {
    const dal = addDays(ora, -7 * (n - 1 - i));
    let minuti = 0; let giorni = 0;
    for (let k = 0; k < 7; k++) { const v = g.get(addDays(dal, k)) ?? 0; minuti += v; if (v > 0) giorni++; }
    return { dal, minuti, giorni, inCorso: dal === ora };
  });
}

// gli ultimi n giorni, oggi compreso: { data, minuti }
export function ultimiGiorni(fatti, oggi, n = 28) {
  const g = perGiorno(fatti);
  return Array.from({ length: n }, (_, i) => { const data = addDays(oggi, i - n + 1); return { data, minuti: g.get(data) ?? 0 }; });
}

// minuti per esame dalla data indicata in poi, dal più studiato
export function perEsame(fatti, dal) {
  const m = new Map();
  for (const f of validi(fatti)) if (!dal || f.data >= dal) m.set(f.esameId, (m.get(f.esameId) ?? 0) + f.minuti);
  return [...m].map(([esameId, minuti]) => ({ esameId, minuti })).sort((a, b) => b.minuti - a.minuti || a.esameId.localeCompare(b.esameId));
}

export const FASCE = [
  { nome: 'Mattina', da: 5, a: 13 },
  { nome: 'Pomeriggio', da: 13, a: 19 },
  { nome: 'Sera', da: 19, a: 24 },
  { nome: 'Notte', da: 0, a: 5 },
];

// minuti di Focus per fascia del giorno, dall'ora locale di inizio della sessione
export function fasceFocus(sessioni = []) {
  const tot = FASCE.map((f) => ({ ...f, minuti: 0 }));
  for (const s of sessioniSenzaRichiami(sessioni)) {
    if (!s?.inizio || !(s.studioMin > 0)) continue;
    const h = new Date(s.inizio).getHours();
    const f = tot.find((x) => h >= x.da && h < x.a);
    if (f) f.minuti += s.studioMin;
  }
  return tot.map(({ nome, minuti }) => ({ nome, minuti }));
}

export function riassunto({ fatti = {}, sessioni = [], oggi }) {
  const [scorsa, settimana] = settimane(fatti, oggi, 2);
  const conStudio = sessioniSenzaRichiami(sessioni).filter((s) => s?.studioMin > 0);
  return {
    settimana: settimana.minuti,
    scorsa: scorsa.minuti,
    differenza: settimana.minuti - scorsa.minuti,
    focusMedia: conStudio.length ? Math.round(conStudio.reduce((a, s) => a + s.studioMin, 0) / conStudio.length) : 0,
    giorniUltimi28: ultimiGiorni(fatti, oggi, 28).filter((g) => g.minuti > 0).length,
  };
}
