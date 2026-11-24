import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fattibilitaAppello } from '../src/core/appelli.js';

const liberi = () => 240;
const esami = [
  { id: 'A', tipo: 'mnemonico', data: '2026-12-30', fabbisognoMin: 1800 },
  { id: 'B', tipo: 'pratico', data: '2026-12-21', fabbisognoMin: 3600 },
];
const prova = (dataAppello) => fattibilitaAppello({ esami, esameId: 'A', dataAppello, oggi: '2026-12-01', liberi, fattiMin: {} });

test('appello presto: A ce la fa ma mette a rischio B', () => {
  const r = prova('2026-12-11');
  assert.equal(r.ok, true);
  assert.deepEqual(r.blocca, ['B']);
});
test('appello tardi: tutto ok, nessun danno', () => {
  const r = prova('2026-12-30');
  assert.equal(r.ok, true);
  assert.deepEqual(r.blocca, []);
});
test('appello troppo vicino: non fattibile', () => {
  const r = prova('2026-12-03');
  assert.equal(r.ok, false);
  assert.deepEqual(r.blocca, []);
  assert.equal(r.rischi[0].esameId, 'A');
});
test('esame inesistente', () => {
  assert.throws(() => fattibilitaAppello({ esami, esameId: 'Z', dataAppello: '2026-12-30', oggi: '2026-12-01', liberi, fattiMin: {} }), /esame/);
});
