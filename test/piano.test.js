import { test } from 'node:test';
import assert from 'node:assert/strict';
import { costruisciPiano, daRecuperare } from '../src/core/piano.js';

const liberi = () => 240;
const somma = (bl, id) => bl.filter((b) => b.esameId === id).reduce((s, b) => s + b.minuti, 0);

test('esame pratico: tutto il fabbisogno, nessun rischio, spalmato, prova prima', () => {
  const p = costruisciPiano({ esami: [{ id: 'B', tipo: 'pratico', data: '2026-12-21', fabbisognoMin: 3600 }], oggi: '2026-12-01', liberi, fattiMin: {} });
  assert.equal(somma(p.blocchi, 'B'), 3600);
  assert.deepEqual(p.rischi, []);
  assert.ok(new Set(p.blocchi.map((b) => b.data)).size >= 15);
  const prova = p.blocchi.find((b) => b.tipo === 'prova');
  assert.ok(prova && prova.data <= '2026-12-18');
});
test('esame mnemonico: ripassi a 1, 3, 7 giorni', () => {
  const p = costruisciPiano({ esami: [{ id: 'M', tipo: 'mnemonico', data: '2026-12-31', fabbisognoMin: 1800 }], oggi: '2026-12-01', liberi, fattiMin: {} });
  for (const d of ['2026-12-30', '2026-12-28', '2026-12-24']) {
    const r = p.blocchi.find((b) => b.tipo === 'ripasso' && b.data === d);
    assert.equal(r?.minuti, 45, d);
  }
  assert.equal(somma(p.blocchi, 'M'), 1800);
});
test('tempo insufficiente: rischio con minuti mancanti', () => {
  const p = costruisciPiano({ esami: [{ id: 'B', tipo: 'pratico', data: '2026-12-08', fabbisognoMin: 3600 }], oggi: '2026-12-01', liberi, fattiMin: {} });
  assert.deepEqual(p.rischi, [{ esameId: 'B', mancantiMin: 1920 }]);
  assert.equal(somma(p.blocchi, 'B'), 1680);
});
test('esame di oggi o passato: scaduto', () => {
  const p = costruisciPiano({ esami: [{ id: 'X', tipo: 'misto', data: '2026-12-01', fabbisognoMin: 600 }], oggi: '2026-12-01', liberi, fattiMin: {} });
  assert.deepEqual(p.scaduti, ['X']);
  assert.equal(p.blocchi.length, 0);
});
test('il già fatto riduce il fabbisogno', () => {
  const p = costruisciPiano({ esami: [{ id: 'B', tipo: 'pratico', data: '2026-12-21', fabbisognoMin: 3600 }], oggi: '2026-12-01', liberi, fattiMin: { B: 600 } });
  assert.equal(somma(p.blocchi, 'B'), 3000);
});
test('capacità condivisa tra esami: mai oltre i minuti liberi del giorno', () => {
  const esami = [
    { id: 'A', tipo: 'misto', data: '2026-12-10', fabbisognoMin: 1500 },
    { id: 'B', tipo: 'misto', data: '2026-12-15', fabbisognoMin: 1500 },
  ];
  const p = costruisciPiano({ esami, oggi: '2026-12-01', liberi, fattiMin: {} });
  const perGiorno = {};
  for (const b of p.blocchi) perGiorno[b.data] = (perGiorno[b.data] ?? 0) + b.minuti;
  for (const [d, m] of Object.entries(perGiorno)) assert.ok(m <= 240, d);
});
test('daRecuperare: blocchi passati non fatti', () => {
  const pianificati = [
    { esameId: 'A', data: '2026-12-01', minuti: 60, tipo: 'studio', fatto: false },
    { esameId: 'A', data: '2026-12-02', minuti: 60, tipo: 'studio', fatto: true },
    { esameId: 'A', data: '2026-12-03', minuti: 60, tipo: 'studio', fatto: false },
  ];
  assert.deepEqual(daRecuperare({ pianificati, oggi: '2026-12-03' }).map((b) => b.data), ['2026-12-01']);
});
