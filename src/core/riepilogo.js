// Riepilogo della settimana: si propone la domenica dalle 17, il lunedì e il martedì (per la settimana appena finita).
// Tutto calcolato dai dati; le ore inserite a mano in Esami e i richiami non contano. I punti sono quelli guadagnati studiando
// quella settimana (sessioni del piano, Focus, giorni con studio), con le regole di traguardi.js.
import { addDays, weekdayOf, daysBetween } from './dates.js';
import { lunediDi, perEsame } from './statistiche.js';
import { punti } from './traguardi.js';
import { eRichiamo, sessioniSenzaRichiami } from './richiamo.js';

const DOMENICA_DA_MIN = 17 * 60;
const manuale = (id, f) => Boolean(f?.manuale) || id.startsWith('manuale|');
const studio = (id, f) => !manuale(id, f) && !eRichiamo(id, f) && f?.minuti > 0;

export function settimanaDaRiepilogare(oggi, oraMin) {
  const g = weekdayOf(oggi); // 0 domenica, 1 lunedì…
  if (g === 0) return oraMin >= DOMENICA_DA_MIN ? lunediDi(oggi) : null;
  if (g === 1 || g === 2) return lunediDi(addDays(oggi, -7));
  return null;
}

const nella = (dal, al) => (d) => Boolean(d) && d >= dal && d <= al;

export function riepilogoSettimana({ fatti = {}, sessioni = [], dal, imp = {} }) {
  const al = addDays(dal, 6);
  const dentro = nella(dal, al);
  const fattiSett = Object.fromEntries(Object.entries(fatti).filter(([id, f]) => studio(id, f) && dentro(f.data)));
  const perGiorno = new Map();
  for (const f of Object.values(fattiSett)) perGiorno.set(f.data, (perGiorno.get(f.data) ?? 0) + f.minuti);
  const minuti = [...perGiorno.values()].reduce((a, b) => a + b, 0);
  const migliore = [...perGiorno].reduce((m, [data, min]) => (!m || min > m.minuti ? { data, minuti: min } : m), null);
  const sessSett = sessioniSenzaRichiami(sessioni).filter((s) => dentro(s.data) && s.studioMin > 0);
  const primaDal = addDays(dal, -7);
  const prima = Object.entries(fatti).filter(([id, f]) => studio(id, f) && nella(primaDal, addDays(dal, -1))(f.data)).reduce((a, [, f]) => a + f.minuti, 0);
  const superati = Object.entries(imp.esiti ?? {})
    .filter(([, l]) => l.some((x) => x.esito === 'superato' && dentro(x.data)))
    .map(([k]) => k.split('|').slice(2).join('|'));
  return {
    dal, al, minuti, giorni: perGiorno.size, migliore,
    perEsame: perEsame(fattiSett),
    focus: { sessioni: sessSett.length, minuti: sessSett.reduce((a, s) => a + s.studioMin, 0) },
    prima,
    punti: punti({ fatti: fattiSett, sessioni: sessSett }).totale,
    superati,
  };
}

// gli esami nel piano con l'appello nei 14 giorni dopo la domenica `al`
export function prossimiAppelli(esami = [], al) {
  return esami
    .filter((e) => e.data && (e.stato === 'in-linea' || e.stato === 'a-rischio') && e.data > al && daysBetween(al, e.data) <= 14)
    .map((e) => ({ ...e, giorni: daysBetween(al, e.data) }))
    .sort((a, b) => a.data.localeCompare(b.data));
}
