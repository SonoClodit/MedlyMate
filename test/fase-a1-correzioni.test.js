// Fase A.1: correzioni emerse dalla revisione (modello dei pasti nei giorni futuri, «Non ora» ≠ «No», cambio degli orari
// in Profilo, un solo pasto per fascia nel piano, ritardo con piano che cambia dopo la registrazione).
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  modelloPasti, registraPasto, domandaPasto, segnaPastoSaltato, cambiaAbituale, occupazioniPasti, storicoPasti,
} from '../src/core/abitudini.js';
import { occupazioniDaGiorni } from '../src/core/occupazioni.js';
import { giornata } from '../src/core/oggi.js';
import { addDays } from '../src/core/dates.js';

const h = (hh, mm = 0) => hh * 60 + mm;
const OGGI = '2026-11-25';
const BASE = { pranzo: { daMin: h(13), aMin: h(13, 45) }, cena: { daMin: h(20), aMin: h(20, 45) } };
const conRegistrazioni = (voci, extra = {}) => {
  let imp = { pastiAbituali: BASE, ...extra };
  for (const [fa, daMin] of voci) imp = { ...imp, pastiStorico: registraPasto(imp, { data: addDays(OGGI, -fa), daMin, aMin: daMin + 45 }) };
  return imp;
};

test('i pasti dei giorni futuri usano lo stesso modello di oggi (le registrazioni non scadono giorno dopo giorno)', () => {
  // dopo i passi giornalieri (abitudini.js: passoPasti) il pranzo previsto è arrivato a 13:30
  const imp = conRegistrazioni(Array.from({ length: 7 }, (_, i) => [i + 10, h(13, 30)]), { pastiMobili: { pranzo: { daMin: h(13, 30), aMin: h(14, 15), dal: OGGI } } });
  const occ = occupazioniPasti(imp, OGGI, addDays(OGGI, 60)).filter((o) => o.titolo === 'Pranzo');
  assert.equal(occ.length, 61);
  assert.ok(occ.every((o) => o.daMin === h(13, 30)), 'anche fra 60 giorni il pranzo è alle 13:30, non torna alla base');
});

test('senza orari impostati le registrazioni non scadono (il modello non sparisce in silenzio)', () => {
  const voci = Array.from({ length: 7 }, (_, i) => [60 + i, h(13, 30)]);
  let imp = {};
  for (const [fa, daMin] of voci) imp = { ...imp, pastiStorico: registraPasto(imp, { data: addDays(OGGI, -fa), daMin, aMin: daMin + 45 }) };
  assert.equal(modelloPasti(storicoPasti(imp), null, OGGI).pranzo?.daMin, h(13, 30));
  // con una base impostata le registrazioni di due mesi fa non contano più
  assert.equal(modelloPasti(storicoPasti(imp), BASE, OGGI).pranzo.daMin, h(13));
});

test('«Non ora» non conta come saltare il pasto: solo il «No» esplicito ferma le domande', () => {
  const chiesti = (n, chiave) => Object.fromEntries(Array.from({ length: n }, (_, i) => [addDays(OGGI, -(i + 1)), { eventi: [], pastiChiesti: ['pranzo'], ...(chiave ? { [chiave]: ['pranzo'] } : {}) }]));
  assert.equal(domandaPasto({ pastiAbituali: BASE, perGiorno: chiesti(5) }, OGGI, h(14))?.fascia, 'pranzo', 'tre «Non ora» o più non fermano la domanda');
  assert.equal(domandaPasto({ pastiAbituali: BASE, perGiorno: chiesti(3, 'pastiSaltati') }, OGGI, h(14)), null, 'tre «No» di fila fermano la domanda');
  assert.equal(domandaPasto({ pastiAbituali: BASE, perGiorno: chiesti(2, 'pastiSaltati') }, OGGI, h(14))?.fascia, 'pranzo');
  const g = segnaPastoSaltato({ eventi: [] }, 'pranzo');
  assert.deepEqual(g.pastiSaltati, ['pranzo']);
  assert.deepEqual(g.pastiChiesti, ['pranzo'], 'il «No» è anche una domanda già fatta oggi');
  assert.equal(segnaPastoSaltato(g, 'pranzo'), g);
});

test('cambiare l’orario abituale dal Profilo ha effetto subito: le registrazioni precedenti di quella fascia si tolgono', () => {
  const imp = conRegistrazioni(Array.from({ length: 7 }, (_, i) => [i + 1, h(13, 30)]));
  assert.equal(modelloPasti(storicoPasti(imp), imp.pastiAbituali, OGGI).pranzo.daMin, h(13, 30));
  const nuovo = cambiaAbituale(imp, 'pranzo', { daMin: h(12), aMin: h(12, 45) }, OGGI);
  assert.deepEqual(nuovo.pastiAbituali.pranzo, { daMin: h(12), aMin: h(12, 45) });
  assert.deepEqual(nuovo.pastiAbituali.cena, BASE.cena, 'l’altra fascia non cambia');
  assert.equal(modelloPasti(nuovo.pastiStorico, nuovo.pastiAbituali, OGGI).pranzo.daMin, h(12));
  assert.equal(nuovo.pastiStorico.cena.length, storicoPasti(imp).cena.length, 'la cena resta intatta');
  const oggiRegistrato = conRegistrazioni([[0, h(13, 10)], [3, h(14)]]);
  const dopo = cambiaAbituale(oggiRegistrato, 'pranzo', { daMin: h(12), aMin: h(12, 45) }, OGGI);
  assert.deepEqual(dopo.pastiStorico.pranzo.map((r) => r.data), [OGGI], 'quella di oggi resta');
});

test('un solo pasto per fascia e per giorno nel piano, anche se due dispositivi ne hanno scritto uno ciascuno', () => {
  const perGiorno = { [OGGI]: { eventi: [
    { id: 'a', tipo: 'pasto', daMin: h(13), aMin: h(13, 45) }, { id: 'b', tipo: 'pasto', daMin: h(13, 20), aMin: h(14, 5) },
    { id: 'c', tipo: 'pasto', daMin: h(20), aMin: h(20, 45) }, { id: 'p', tipo: 'pausa', daMin: h(16), aMin: h(16, 15) }, { id: 'q', tipo: 'pausa', daMin: h(17), aMin: h(17, 15) },
  ] } };
  const occ = occupazioniDaGiorni(perGiorno);
  assert.equal(occ.filter((o) => o.tipo === 'pasto').length, 2, 'un pranzo e una cena');
  assert.equal(occ.filter((o) => o.tipo === 'pausa').length, 2, 'le pause non si toccano');
  assert.equal(occ.find((o) => o.titolo === 'Pranzo' || (o.tipo === 'pasto' && o.daMin < h(15))).daMin, h(13), 'vale il primo, come mostra la riga del turno');
});

test('un pasto fuori fascia (10:00, 16:00) non toglie il pranzo o la cena veri', () => {
  const perGiorno = { [OGGI]: { eventi: [
    { id: 'x', tipo: 'pasto', daMin: h(10), aMin: h(10, 20) }, { id: 'a', tipo: 'pasto', daMin: h(13), aMin: h(13, 45) },
    { id: 'y', tipo: 'pasto', daMin: h(16), aMin: h(16, 20) }, { id: 'c', tipo: 'pasto', daMin: h(20), aMin: h(20, 45) },
  ] } };
  const pasti = occupazioniDaGiorni(perGiorno).filter((o) => o.tipo === 'pasto').map((o) => o.daMin);
  assert.deepEqual(pasti, [h(10), h(13), h(16), h(20)], 'tutti e quattro restano: i due fuori fascia non sono né pranzo né cena');
});

// --- ritardo: il piano che si trasla è quello che lo studente vede, e niente resta nel passato ---
const esami = [{ id: 'A', nome: 'A', data: '2027-01-15' }];
const pianificati = [{ esameId: 'A', data: OGGI, minuti: 180, tipo: 'studio' }];
const calcola = ({ fatti = {}, ritardo, opzioni = {} } = {}) => giornata({ oggi: OGGI, occupazioni: [], pianificati, esami, fatti, opzioni: { ...opzioni, perGiorno: ritardo ? { [OGGI]: { ritardo } } : {} } });

test('sessione spuntata fuori orario e primo Focus in ritardo: nessuna sessione non fatta resta prima dell’ora reale', () => {
  // due materie: A (90) e B (90). Il primo Focus parte alle 14:30 invece delle 13:00; la sessione A spuntata copre 14:30–16:00
  const due = [{ esameId: 'A', data: OGGI, minuti: 90, tipo: 'studio' }, { esameId: 'B', data: OGGI, minuti: 90, tipo: 'studio' }];
  const conDue = ({ fatti = {}, ritardo } = {}) => giornata({ oggi: OGGI, occupazioni: [], pianificati: due, esami, fatti, opzioni: { perGiorno: ritardo ? { [OGGI]: { ritardo } } : {} } });
  const prima = conDue().daFare[0];
  const fatti = { [prima.id]: { daMin: h(14, 30), aMin: h(16), minuti: 90 } };
  const reale = h(14, 30);
  const g = conDue({ fatti, ritardo: { da: prima.daMin, a: reale } });
  const aperte = g.daFare.filter((s) => !s.fatto);
  assert.ok(aperte.every((s) => s.daMin >= reale), `sessioni non fatte: ${JSON.stringify(aperte.map((s) => [s.daMin, s.aMin]))}`);
  const totale = g.daFare.reduce((t, s) => t + s.minuti, 0) + (g.avvisi.find((a) => a.tipo === 'senza-spazio') ? 1 : 0);
  assert.ok(totale >= 180, 'i minuti non spariscono');
});

test('le pause slittate restano tra due sessioni: nessuna pausa orfana prima dell’ora reale', () => {
  const g = calcola({ ritardo: { da: calcola().daFare[0].daMin, a: h(14, 30) } });
  for (const p of g.pause ?? []) {
    assert.ok(p.daMin >= h(14, 30), `pausa orfana ${p.daMin}`);
    assert.ok(g.daFare.some((s) => s.aMin === p.daMin) && g.daFare.some((s) => s.daMin >= p.aMin), 'la pausa sta fra due sessioni');
  }
});
