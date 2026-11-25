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

import { ORE_PER_CFU_PRATICO } from '../src/core/carico.js';
test('moduli pratici (TAF F: tirocini e laboratori): 3 ore per CFU invece di 15', () => {
  assert.equal(ORE_PER_CFU_PRATICO, 3);
  assert.equal(fabbisognoMin({ cfu: 10, cfuPratici: 7, tipo: 'misto' }), (3 * 15 + 7 * 3) * 60);
  assert.equal(fabbisognoMin({ cfu: 1, cfuPratici: 1, tipo: 'misto' }), 3 * 60, 'mai zero');
  assert.equal(fabbisognoMin({ cfu: 4, tipo: 'pratico' }), 4 * 15 * 60, 'senza moduli pratici non cambia nulla');
  assert.equal(fabbisognoMin({ cfu: 10, cfuPratici: 7, tipo: 'misto', fattore: 2 }), (3 * 15 + 7 * 3) * 60 * 2, 'il fattore vale per tutto');
});
