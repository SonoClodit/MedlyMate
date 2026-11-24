// DATI D'ESEMPIO, solo per vedere le schermate prima del login e dell'importazione orari.
// Esami presi dal piano di studi vero (piani.json) per corso e anno scelti; lezioni, date d'esame, appelli
// e ore già studiate sono inventati, relativi a oggi. Da togliere quando arrivano i dati veri.
import { addDays, eachDay, weekdayOf } from '../core/dates.js';
import { fabbisognoMin } from '../core/carico.js';
import { minutiLiberi, espandiTirocinio } from '../core/occupazioni.js';
import { costruisciPiano } from '../core/piano.js';
import { filtraSeguite } from '../core/orari.js';

const h = (hh, mm = 0) => hh * 60 + mm;
const AULA = 'Aula 1A [Edificio H3]';

// Settimana tipo (0 = domenica). Il primo numero è l'indice dell'esame a cui si riferisce la lezione.
const SETTIMANA = {
  1: [[2, h(9), h(11)], [1, h(11), h(13)], [0, h(14), h(16)]],
  2: [[0, h(9), h(13)], [0, h(14), h(17)], [1, h(17), h(19)]],
  3: [[1, h(9), h(12)], [2, h(14), h(16)]],
  4: [[0, h(9), h(13)], [1, h(15), h(18)]],
  5: [[2, h(9), h(11)], [0, h(11), h(13)]],
};
// data d'esame e appelli (giorni da oggi), quota già studiata
const PROFILI = [
  { tra: 20, appelli: [10, 20, 48], quota: 0.8 },
  { tra: 57, appelli: [36, 57, 85], quota: 0.15 },
  { tra: 70, appelli: [70, 92], quota: 0.5 },
];

export const IMPOSTAZIONI_INIZIALI = {
  corso: 'medicina',
  anno: 2,
  oreStudio: { 0: 5, 1: 3, 2: 3, 3: 4, 4: 3, 5: 4, 6: 5 },
  seguiti: null, // null = tutti gli insegnamenti
  linkOrari: '',
  tirocini: [],
  appelliScelti: {},
};

// lezioniVere: quelle importate da orari.units.it; se ci sono, prendono il posto di quelle inventate.
export function demo(oggi, piani, imp = IMPOSTAZIONI_INIZIALI, lezioniVere = null) {
  const ieri = addDays(oggi, -1);
  const delAnno = piani
    .filter((e) => e.corso === imp.corso && e.anno === imp.anno)
    .sort((a, b) => b.cfu - a.cfu || a.nome.localeCompare(b.nome))
    .slice(0, 3);

  const esami = delAnno.map((e, i) => {
    const p = PROFILI[i];
    const id = `e${i}`;
    const appelli = p.appelli.map((n) => addDays(oggi, n));
    const scelto = imp.appelliScelti?.[id];
    const base = { id, nome: e.nome, cfu: e.cfu, tipo: e.tipo, appelli, data: appelli.includes(scelto) ? scelto : addDays(oggi, p.tra) };
    return { ...base, fabbisognoMin: fabbisognoMin(base) };
  });

  const lezioni = lezioniVere?.length ? lezioniVere : eachDay(addDays(oggi, -14), addDays(oggi, 120)).flatMap((data) =>
    (SETTIMANA[weekdayOf(data)] ?? [])
      .filter(([i]) => delAnno[i])
      .map(([i, daMin, aMin]) => ({ data, daMin, aMin, tipo: 'lezione', titolo: delAnno[i].nome, insegnamento: delAnno[i].nome, docente: '', aula: AULA, stato: 'normale' })),
  );
  const tirocini = (imp.tirocini ?? []).flatMap((t) => espandiTirocinio(t));
  const occupazioni = [...filtraSeguite(lezioni, imp.seguiti ?? null), ...tirocini];

  const fattiMin = Object.fromEntries(esami.map((e, i) => [e.id, Math.round((e.fabbisognoMin * PROFILI[i].quota) / 60) * 60]));
  const liberi = (d) => minutiLiberi(d, imp.oreStudio, occupazioni);

  // Ieri: fatto tutto il piano tranne il blocco più corto, che oggi diventa recupero.
  const pianoIeri = costruisciPiano({ esami, oggi: ieri, liberi, fattiMin });
  const diIeri = pianoIeri.blocchi.filter((b) => b.data === ieri);
  const saltato = diIeri.reduce((min, b) => (!min || b.minuti < min.minuti ? b : min), null);
  const fattiFinoAIeri = { ...fattiMin };
  for (const b of diIeri) if (b !== saltato) fattiFinoAIeri[b.esameId] = (fattiFinoAIeri[b.esameId] ?? 0) + b.minuti;
  const recuperi = saltato ? [{ esameId: saltato.esameId, minuti: saltato.minuti, daData: ieri }] : [];

  // Il piano si ricalcola ogni giorno da quanto è stato davvero fatto.
  const piano = costruisciPiano({ esami, oggi, liberi, fattiMin: fattiFinoAIeri, recuperi });
  return { esami, lezioni, occupazioni, piano, pianificati: piano.blocchi, rischi: piano.rischi, liberi, fattiMin: fattiFinoAIeri };
}
