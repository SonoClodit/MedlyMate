import { test } from 'node:test';
import assert from 'node:assert/strict';
import { riepilogoEsami } from '../src/core/esami.js';
import { costruisciPiano } from '../src/core/piano.js';

const liberi = () => 240;
const oggi = '2026-12-01';
const esami = [
  { id: 'A', nome: 'C.I. ANATOMIA UMANA', tipo: 'mnemonico', data: '2026-12-30', fabbisognoMin: 1800, appelli: ['2026-12-11', '2026-12-30', '2027-01-20'] },
  { id: 'B', nome: 'IMMUNOLOGIA', tipo: 'pratico', data: '2026-12-21', fabbisognoMin: 3600, appelli: ['2026-11-20', '2026-12-03', '2026-12-21'] },
];
const fattiMin = { A: 300 };
const piano = costruisciPiano({ esami, oggi, liberi, fattiMin });
const riepilogo = () => riepilogoEsami({ esami, oggi, liberi, fattiMin, piano });

test('riepilogo: ordinati per data, giorni mancanti, stato', () => {
  const r = riepilogo();
  assert.deepEqual(r.map((e) => [e.id, e.nome, e.giorniMancanti, e.stato]), [
    ['B', 'Immunologia', 20, 'in-linea'],
    ['A', 'C.I. Anatomia umana', 29, 'in-linea'],
  ]);
});

test('riepilogo: fatto + pianificato + mancante = fabbisogno, sempre', () => {
  for (const e of riepilogo()) assert.equal(e.fattiMin + e.pianificatiMin + e.mancantiMin, e.fabbisognoMin, e.id);
  const a = riepilogo().find((e) => e.id === 'A');
  assert.equal(a.fattiMin, 300);
  assert.equal(a.pianificatiMin, 1500);
});

test('riepilogo: a rischio quando il piano non basta', () => {
  const stretti = [{ ...esami[1], data: '2026-12-08' }];
  const p = costruisciPiano({ esami: stretti, oggi, liberi, fattiMin: {} });
  const [b] = riepilogoEsami({ esami: stretti, oggi, liberi, fattiMin: {}, piano: p });
  assert.equal(b.stato, 'a-rischio');
  assert.equal(b.mancantiMin, 1980); // un’ora in più di prima: è il ripasso protetto
  assert.equal(b.fattiMin + b.pianificatiMin + b.mancantiMin, 3600);
});

test('appelli: solo futuri, quello scelto segnato, verdetto per ciascuno', () => {
  const a = riepilogo().find((e) => e.id === 'A');
  assert.deepEqual(a.appelli.map((x) => [x.data, x.scelto, x.ok, x.testo]), [
    ['2026-12-11', false, true, 'Ce la fai, ma metti a rischio Immunologia'],
    ['2026-12-30', true, true, 'Ce la fai'],
    ['2027-01-20', false, true, 'Ce la fai'],
  ]);
  const b = riepilogo().find((e) => e.id === 'B');
  assert.deepEqual(b.appelli.map((x) => x.data), ['2026-12-03', '2026-12-21']);
  const presto = b.appelli[0];
  assert.equal(presto.ok, false);
  assert.match(presto.testo, /^Non ce la fai: mancano \d+ h/);
});

test('esame già passato', () => {
  const vecchi = [{ id: 'X', nome: 'FISICA', tipo: 'pratico', data: '2026-11-20', fabbisognoMin: 600, appelli: [] }];
  const [x] = riepilogoEsami({ esami: vecchi, oggi, liberi, fattiMin: { X: 900 }, piano: costruisciPiano({ esami: vecchi, oggi, liberi }) });
  assert.equal(x.stato, 'passato');
  assert.equal(x.fattiMin, 600);
  assert.equal(x.pianificatiMin, 0);
  assert.equal(x.mancantiMin, 0);
});

test('esame senza data scelta: in fondo, nessun piano, ma verdetto sugli appelli inseriti', () => {
  const tutti = [...esami, { id: 'C', nome: 'MICROBIOLOGIA', tipo: 'mnemonico', data: null, fabbisognoMin: 600, appelli: ['2027-02-20', '2026-12-02'] }];
  const conData = tutti.filter((e) => e.data);
  const p = costruisciPiano({ esami: conData, oggi, liberi, fattiMin });
  const r = riepilogoEsami({ esami: tutti, oggi, liberi, fattiMin: { ...fattiMin, C: 60 }, piano: p });
  assert.deepEqual(r.map((e) => e.id), ['B', 'A', 'C']);
  const c = r.at(-1);
  assert.equal(c.stato, 'senza-data');
  assert.equal(c.pianificatiMin, 0);
  assert.equal(c.mancantiMin, 0);
  assert.equal(c.fattiMin, 60);
  assert.equal(c.giorniMancanti, null);
  assert.deepEqual(c.appelli.map((a) => [a.data, a.scelto, a.ok]), [['2026-12-02', false, false], ['2027-02-20', false, true]]);
});

test('riepilogo: dice il ripasso previsto, anche per un esame a rischio', () => {
  const e = [{ id: 'C', nome: 'FISIOLOGIA', cfu: 13, data: '2026-12-10', fabbisognoMin: 9000, appelli: ['2026-12-10'] }];
  const p = costruisciPiano({ esami: e, oggi, liberi, fattiMin: {} });
  const [r] = riepilogoEsami({ esami: e, oggi, liberi, fattiMin: {}, piano: p });
  assert.equal(r.stato, 'a-rischio');
  assert.equal(r.ripassoPrevistoMin, 780);
});
