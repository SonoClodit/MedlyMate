import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ORE_PER_CFU, FORMA, stimaOre, ricalibra, fattoreUtente, fabbisognoMin } from '../src/core/carico.js';

test('stima: cfu × ore per cfu × fattore, con forma del tipo', () => {
  const s = stimaOre({ cfu: 4, tipo: 'mnemonico' });
  assert.equal(s.oreTotali, 4 * ORE_PER_CFU);
  assert.equal(s.forma, FORMA.mnemonico);
  assert.equal(stimaOre({ cfu: 4, tipo: 'pratico', fattore: 2 }).oreTotali, 120);
});
test('tipo non valido', () => {
  assert.throws(() => stimaOre({ cfu: 4, tipo: 'boh' }), /tipo di studio non valido/);
});
test('ricalibra limita tra 0.5 e 2', () => {
  assert.equal(ricalibra({ previste: 10, effettive: 15 }), 1.5);
  assert.equal(ricalibra({ previste: 10, effettive: 100 }), 2);
  assert.equal(ricalibra({ previste: 10, effettive: 1 }), 0.5);
});
test('fattoreUtente: media, 1 se vuoto', () => {
  assert.equal(fattoreUtente([]), 1);
  assert.equal(fattoreUtente([{ previste: 10, effettive: 12 }, { previste: 10, effettive: 8 }]), 1);
});
test('fabbisogno in minuti', () => {
  assert.equal(fabbisognoMin({ cfu: 4, tipo: 'pratico' }), 4 * ORE_PER_CFU * 60);
  assert.equal(fabbisognoMin({ cfu: 4, tipo: 'pratico', fattore: 2, registri: [{ previste: 10, effettive: 15 }] }), 4 * 15 * 60 * 3);
});
