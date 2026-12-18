import { test } from 'node:test';
import assert from 'node:assert/strict';
import { giornata } from '../src/core/oggi.js';

const esami = [{ id: 'fis', nome: 'Fisica', data: '2026-12-20', fabbisognoMin: 1200 }];
const ripasso = { esameId: 'fis', data: '2026-11-24', tipo: 'ripasso', minuti: 60, fatto: false };

test('ripasso di oggi: avviso "adesso è il momento del ripasso", una volta per esame', () => {
  const g = giornata({ oggi: '2026-11-24', occupazioni: [], pianificati: [ripasso, { ...ripasso, minuti: 30 }], esami, rischi: [] });
  const avvisi = g.avvisi.filter((a) => a.tipo === 'ripasso');
  assert.equal(avvisi.length, 1);
  assert.equal(avvisi[0].titolo, 'Adesso è il momento del ripasso di Fisica');
  assert.match(avvisi[0].testo, /non contano/);
});

test('nessun ripasso oggi: nessun avviso di ripasso', () => {
  const g = giornata({ oggi: '2026-11-24', occupazioni: [], pianificati: [], esami, rischi: [] });
  assert.equal(g.avvisi.filter((a) => a.tipo === 'ripasso').length, 0);
});
