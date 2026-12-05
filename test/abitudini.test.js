import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rifiutaPasto } from '../src/core/abitudini.js';

// (pastiAbituali, la vecchia proposta dopo 3 pranzi in 7 giorni, non era più usata dall'app: rimossa con i suoi test.)
test('rifiutaPasto: vale solo per quel pasto di quel giorno', () => {
  assert.deepEqual(rifiutaPasto({ eventi: [] }, 'pranzo'), { eventi: [], pastiNo: ['pranzo'] });
  assert.deepEqual(rifiutaPasto({ pastiNo: ['pranzo'] }, 'pranzo'), { pastiNo: ['pranzo'] });
  assert.deepEqual(rifiutaPasto({ pastiNo: ['pranzo'] }, 'cena'), { pastiNo: ['pranzo', 'cena'] });
});
