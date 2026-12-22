// I pasti non hanno orario: contano solo come ore totali tolte dal tempo libero del giorno.
import test from 'node:test';
import assert from 'node:assert/strict';
import { calcolaGiornata } from '../src/core/calcolo.js';
import { basePasti, minutiPasti, cambiaDurata } from '../src/core/abitudini.js';

const oggi = '2026-12-07'; // lunedì
const h = (x, m = 0) => x * 60 + m;
const unOra = { pranzo: { daMin: h(13), aMin: h(14) }, cena: { daMin: h(20), aMin: h(21) } };
const tutto = { 0: 24, 1: 24, 2: 24, 3: 24, 4: 24, 5: 24, 6: 24 };
const calcola = (extra = {}) => calcolaGiornata({
  oggi, piani: [], chiave: 'medicina|2',
  imp: { corso: 'medicina', anno: 2, oreStudio: tutto, pastiAbituali: unOra, ...extra },
});

test('pranzo e cena di 1 ora tolgono 2 ore dal tempo libero del giorno (08:00–22:00)', () => {
  assert.equal(calcola().liberi(oggi), h(14) - h(2));
  assert.equal(calcola().liberi('2026-12-20'), h(12), 'anche nei giorni futuri');
});

test('i pasti non hanno orario: nessuna occupazione, e tolgono 2 ore anche con una lezione a cavallo del pranzo', () => {
  const impegni = [{ nome: 'Corso', ricorrente: false, data: oggi, daMin: h(12), aMin: h(15), senzaMargine: true }];
  const r = calcola({ impegni });
  assert.equal(r.occupazioni.some((o) => o.tipo === 'pasto'), false);
  assert.equal(r.liberi(oggi), h(14) - h(3) - h(2));
});

test('i pasti segnati prima con un orario non si contano due volte', () => {
  const perGiorno = { [oggi]: { eventi: [{ id: 'a', tipo: 'pasto', daMin: h(12), aMin: h(14) }], pastiNo: ['cena'] } };
  assert.equal(calcola({ perGiorno }).liberi(oggi), h(12));
});

test('il tetto di ore resta un massimo sul tempo che rimane, e non si va sotto zero', () => {
  assert.equal(calcola({ oreStudio: { 1: 4 } }).liberi(oggi), h(4));
  assert.equal(calcola({ oreStudio: { 1: 13 } }).liberi(oggi), h(12));
  assert.equal(calcola({ giornata: { inizioMin: h(20), fineMin: h(21) } }).liberi(oggi), 0);
});

test('durata dei pasti: predefinita 45 minuti, si cambia senza toccare l’altra fascia', () => {
  assert.equal(minutiPasti({}), 90);
  const nuovo = cambiaDurata({}, 'pranzo', 60);
  assert.equal(minutiPasti(nuovo), 105);
  assert.deepEqual(basePasti(nuovo).cena, basePasti({}).cena);
  assert.equal(minutiPasti(cambiaDurata(nuovo, 'pranzo', 0)), 45);
});
