import { eachDay, weekdayOf } from './dates.js';
import { fasciaDi } from './abitudini.js';

export const INIZIO_MIN = 8 * 60; // giornata utile 08:00–22:00
export const FINE_MIN = 22 * 60;
export const MARGINE_MIN = 30; // prima e dopo ogni impegno: spostarsi, mangiare
export const MINIMO_MIN = 30; // un buco più corto non serve per studiare
export const PREPARAZIONE_MIN = 60; // prima del primo impegno del giorno: prepararsi e raggiungere la sede

// La giornata di ognuno: quando inizia e finisce, quanto serve per prepararsi, se preferisce studiare di mattina o di sera.
export const GIORNATA_BASE = { inizioMin: INIZIO_MIN, fineMin: FINE_MIN, preparazioneMin: PREPARAZIONE_MIN, preferenza: 'sera' };
export const giornataDi = (opzioni = {}) => ({ ...GIORNATA_BASE, ...Object.fromEntries(Object.entries(opzioni).filter(([, v]) => v !== undefined && v !== null)) });

// Finestre in cui si può studiare in un giorno, [daMin, aMin]. Regole uniche per piano e schermata Oggi:
// margine attorno a ogni impegno, prima del primo impegno il tempo per prepararsi, buchi sotto MINIMO_MIN scartati.
// Le occupazioni annullate non contano.
export function finestreStudio(occupazioni, opzioni = {}) {
  const { inizioMin, fineMin, preparazioneMin, margineMin = MARGINE_MIN, minimoMin = MINIMO_MIN } = giornataDi(opzioni);
  const valide = occupazioni.filter((o) => o.stato !== 'annullata');
  // il tempo per prepararsi vale prima del primo impegno da raggiungere (lezione, tirocinio, impegno), non prima di una pausa
  const conViaggio = valide.filter((o) => o.viaggio !== false);
  const primoInizio = conViaggio.length ? Math.min(...conViaggio.map((o) => o.daMin)) : null;
  const occupati = valide
    .map((o) => {
      const m = o.margine ?? margineMin;
      const prima = o.viaggio !== false && o.daMin === primoInizio ? Math.max(m, preparazioneMin) : m;
      return [Math.max(inizioMin, o.daMin - prima), Math.min(fineMin, o.aMin + m)];
    })
    .filter(([a, b]) => b > a)
    .sort((x, y) => x[0] - y[0]);
  const buchi = [];
  let t = inizioMin;
  for (const [a, b] of occupati) {
    if (a > t) buchi.push([t, a]);
    t = Math.max(t, b);
  }
  if (fineMin > t) buchi.push([t, fineMin]);
  return buchi.filter(([a, b]) => b - a >= minimoMin);
}

export function espandiTirocinio({ reparto, dal, al, giorni, esclusi = [], daMin, aMin }) {
  return eachDay(dal, al)
    .filter((d) => giorni.includes(weekdayOf(d)) && !esclusi.includes(d))
    .map((data) => ({ data, daMin, aMin, tipo: 'tirocinio', titolo: reparto }));
}

// Ore di studio di un giorno della settimana: TUTTO_IL_GIORNO = nessun limite oltre al tempo libero.
export const TUTTO_IL_GIORNO = 24;

// Sessione d'esami: periodi [{ dal, al }] in cui il limite giornaliero è oreSessione (null = tutto il tempo libero).
export const inSessione = (data, sessioni = []) => sessioni.some((x) => x.dal <= data && data <= x.al);

export function validaSessione({ dal, al }) {
  if (!dal || !al) return 'Indica inizio e fine della sessione';
  if (al < dal) return 'La fine viene prima dell’inizio';
  return null;
}

// Modifiche rapide di un giorno (schermata Oggi): perGiorno = { 'AAAA-MM-GG': { inizioMin, eventi: [{ id, tipo, daMin, aMin }] } }
const TITOLI_EVENTI = { pausa: 'Pausa', pasto: 'Pasto', uscita: 'Uscita' };

// Energia del check-in → lunghezza massima delle sessioni (stessa tabella di src/core/giorno.js)
const SESSIONE_ENERGIA = { 1: 45, 2: 45, 3: 60, 4: 120, 5: 240 }; // blocco massimo per energia: con poca energia blocchi più corti

export function opzioniDel(data, opzioni = {}) {
  const giorno = opzioni.perGiorno?.[data];
  const inizio = giorno?.inizioMin;
  const sessioneMax = SESSIONE_ENERGIA[giorno?.checkin?.energia];
  return giornataDi({ ...opzioni, ...(Number.isFinite(inizio) ? { inizioMin: inizio } : {}), ...(sessioneMax ? { sessioneMax } : {}) });
}

// Pause, pasti e uscite: niente margine attorno e niente tempo per prepararsi (non c'è un'aula da raggiungere).
// Un solo pasto per fascia e per giorno (il primo, lo stesso che mostra la riga del turno): due dispositivi che ne
// scrivono uno ciascuno non devono togliere il doppio del tempo di studio.
const unPastoPerFascia = (eventi) => {
  const visti = new Set();
  return eventi.filter((e) => {
    if (e.tipo !== 'pasto') return true;
    const fascia = fasciaDi(e.daMin); // la stessa fascia della riga del turno; fuori fascia non si toglie nulla
    if (!fascia) return true;
    if (visti.has(fascia)) return false;
    visti.add(fascia);
    return true;
  });
};
export function occupazioniDaGiorni(perGiorno = {}) {
  return Object.entries(perGiorno).flatMap(([data, g]) => unPastoPerFascia(g?.eventi ?? []).map((e) => ({
    data, daMin: e.daMin, aMin: e.aMin, tipo: e.tipo, titolo: TITOLI_EVENTI[e.tipo] ?? 'Pausa', margine: 0, viaggio: false,
  })));
}

export function validaEvento({ tipo, daMin, aMin }) {
  if (!TITOLI_EVENTI[tipo]) return 'Scegli pausa, pasto o uscita';
  if (!(aMin > daMin)) return 'L’orario di fine deve venire dopo quello di inizio';
  return null;
}

export function minutiLiberi(data, oreStudio, occupazioni, opzioni = {}) {
  const studiabili = finestreStudio(occupazioni.filter((o) => o.data === data), opzioniDel(data, opzioni)).reduce((s, [a, b]) => s + (b - a), 0);
  const sessione = inSessione(data, opzioni.sessioni);
  // le ore scelte nel check-in del mattino valgono su tutto il resto, solo per quel giorno
  const checkin = opzioni.perGiorno?.[data]?.checkin;
  const ore = checkin ? checkin.ore : sessione ? (opzioni.oreSessione ?? TUTTO_IL_GIORNO) : (oreStudio[weekdayOf(data)] ?? 0);
  return Math.max(0, Math.min(ore * 60, studiabili));
}

// Controllo del tirocinio inserito a mano: un messaggio per lo studente, oppure null se va bene.
export function validaTirocinio({ reparto, dal, al, giorni, daMin, aMin }) {
  if (!reparto?.trim()) return 'Scrivi il reparto';
  if (!dal || !al) return 'Indica le date di inizio e fine';
  if (al < dal) return 'La data di fine viene prima di quella di inizio';
  if (!giorni?.length) return 'Scegli almeno un giorno della settimana';
  if (!(aMin > daMin)) return 'L’orario di fine deve venire dopo quello di inizio';
  return null;
}

// Impegni personali (sport, uscite, feste…): ogni settimana in certi giorni, oppure una volta sola.
// senzaMargine: lo studente toglie i margini standard (30 minuti attorno e tempo per prepararsi) per quell'impegno.
export function espandiImpegno({ nome, ricorrente, giorni = [], data, daMin, aMin, senzaMargine = false }, dal, al) {
  const occ = (d) => ({ data: d, daMin, aMin, tipo: 'impegno', titolo: nome, ...(senzaMargine ? { margine: 0, viaggio: false } : {}) });
  if (!ricorrente) return data >= dal && data <= al ? [occ(data)] : [];
  return eachDay(dal, al).filter((d) => giorni.includes(weekdayOf(d))).map(occ);
}

export function validaImpegno({ nome, ricorrente, giorni, data, daMin, aMin }) {
  if (!nome?.trim()) return 'Scrivi che impegno è';
  if (ricorrente && !giorni?.length) return 'Scegli almeno un giorno della settimana';
  if (!ricorrente && !data) return 'Scegli il giorno';
  if (!(aMin > daMin)) return 'L’orario di fine deve venire dopo quello di inizio';
  return null;
}

// Modifica un impegno esistente tenendo id e tutti gli altri campi (anche senzaMargine). Se il risultato non è valido non cambia nulla.
export function aggiornaImpegno(impegni, id, cambi) {
  const i = impegni.findIndex((x) => x.id === id);
  if (i < 0) return { impegni, errore: null };
  const nuovo = { ...impegni[i], ...cambi };
  if (nuovo.ricorrente) nuovo.data = null; else nuovo.giorni = [];
  if (!nuovo.senzaMargine) delete nuovo.senzaMargine;
  const errore = validaImpegno(nuovo);
  if (errore) return { impegni, errore };
  return { impegni: impegni.map((x, k) => (k === i ? nuovo : x)), errore: null };
}
