import { test } from 'node:test';
import assert from 'node:assert/strict';
import { settimanaDaRiepilogare, riepilogoSettimana, prossimiAppelli } from '../src/core/riepilogo.js';

test('settimanaDaRiepilogare: la domenica dalle 17 la settimana in corso, il lunedì e il martedì quella appena finita, poi niente', () => {
  assert.equal(settimanaDaRiepilogare('2026-11-29', 18 * 60), '2026-11-23'); // domenica sera
  assert.equal(settimanaDaRiepilogare('2026-11-29', 10 * 60), null); // domenica mattina: la settimana non è finita
  assert.equal(settimanaDaRiepilogare('2026-11-30', 8 * 60), '2026-11-23'); // lunedì
  assert.equal(settimanaDaRiepilogare('2026-12-01', 8 * 60), '2026-11-23'); // martedì
  assert.equal(settimanaDaRiepilogare('2026-12-02', 8 * 60), null); // mercoledì
});

const fatti = {
  'b1#1': { esameId: 'IMMUNOLOGIA', minuti: 90, data: '2026-11-23' },
  'b2#1': { esameId: 'MICROBIOLOGIA', minuti: 60, data: '2026-11-25' },
  'f|focus|1': { esameId: 'IMMUNOLOGIA', minuti: 120, data: '2026-11-25' },
  'b3#1': { esameId: 'IMMUNOLOGIA', minuti: 100, data: '2026-11-17' }, // settimana prima
  'b4#1': { esameId: 'IMMUNOLOGIA', minuti: 30, data: '2026-11-30' }, // settimana dopo
  'manuale|IMMUNOLOGIA': { esameId: 'IMMUNOLOGIA', minuti: 600, data: '2026-11-24', manuale: true },
};
const sessioni = [
  { id: 's1', data: '2026-11-25', studioMin: 120 },
  { id: 's0', data: '2026-11-18', studioMin: 40 },
];

test('riepilogoSettimana: ore, giorni, esami, giorno migliore, Focus e confronto, senza le ore inserite a mano', () => {
  const r = riepilogoSettimana({ fatti, sessioni, dal: '2026-11-23' });
  assert.equal(r.dal, '2026-11-23');
  assert.equal(r.al, '2026-11-29');
  assert.equal(r.minuti, 270);
  assert.equal(r.giorni, 2);
  assert.deepEqual(r.perEsame, [{ esameId: 'IMMUNOLOGIA', minuti: 210 }, { esameId: 'MICROBIOLOGIA', minuti: 60 }]);
  assert.deepEqual(r.migliore, { data: '2026-11-25', minuti: 180 });
  assert.equal(r.focus.sessioni, 1);
  assert.equal(r.focus.minuti, 120);
  assert.equal(r.prima, 100);
  assert.ok(r.punti > 0);
});

test('riepilogoSettimana: esami superati in quella settimana, dagli esiti', () => {
  const imp = { esiti: { 'medicina|2|IMMUNOLOGIA': [{ data: '2026-11-27', esito: 'superato', voto: 28 }], 'medicina|2|X': [{ data: '2026-11-10', esito: 'superato' }], 'medicina|2|Y': [{ data: '2026-11-26', esito: 'non-superato' }] } };
  const r = riepilogoSettimana({ fatti, sessioni, dal: '2026-11-23', imp });
  assert.deepEqual(r.superati, ['IMMUNOLOGIA']);
});

test('riepilogoSettimana di una settimana vuota', () => {
  const r = riepilogoSettimana({ fatti: {}, sessioni: [], dal: '2026-11-23' });
  assert.equal(r.minuti, 0);
  assert.equal(r.migliore, null);
});

test('prossimiAppelli: esami nel piano con l\'appello nei 14 giorni dopo la settimana, dal più vicino', () => {
  const esami = [
    { id: 'A', nome: 'A', data: '2026-12-05', stato: 'in-linea', fabbisognoMin: 600, fattiMin: 300 },
    { id: 'B', nome: 'B', data: '2026-12-20', stato: 'a-rischio' },
    { id: 'C', nome: 'C', data: null, stato: 'senza-data' },
    { id: 'D', nome: 'D', data: '2026-12-01', stato: 'a-rischio', fabbisognoMin: 600, fattiMin: 0 },
  ];
  assert.deepEqual(prossimiAppelli(esami, '2026-11-29').map((e) => [e.id, e.giorni]), [['D', 2], ['A', 6]]);
});
