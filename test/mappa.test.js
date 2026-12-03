// Durata dei lavori e sinergie: dal 03/12/2026 le posizioni sono nel terreno libero (test/terreno.test.js); le vecchie prove su zone e slot
// numerati sono state tolte perché quel sistema non esiste più.
import test from 'node:test';
import assert from 'node:assert/strict';
import { riduzioneDurata } from '../src/core/mappa.js';

test('riduzione della durata: 10% per sinergia attiva, al massimo 30%', () => {
  assert.equal(riduzioneDurata(0), 0); assert.equal(riduzioneDurata(1), 0.1); assert.equal(riduzioneDurata(2), 0.2);
  assert.equal(riduzioneDurata(3), 0.3); assert.equal(riduzioneDurata(9), 0.3);
});
