// Anno di corso: cambia a ottobre (inizio dell'anno accademico). Ottobre 2025 è 1° anno, ottobre 2026 è 2° anno.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { annoAccademico, avanzaAnno, impostaAnno } from '../src/core/annoCorso.js';

test('anno accademico: da ottobre comincia l’anno nuovo', () => {
  assert.equal(annoAccademico('2026-09-30'), 2025);
  assert.equal(annoAccademico('2026-10-01'), 2026);
  assert.equal(annoAccademico('2027-01-15'), 2026);
  assert.equal(annoAccademico('2025-10-01'), 2025);
});

test('avanzaAnno: nessun cambio dentro lo stesso anno accademico', () => {
  assert.equal(avanzaAnno({ anno: 1, annoDal: 2025 }, '2026-09-30'), null);
  assert.equal(avanzaAnno({ anno: 1, annoDal: 2025 }, '2025-12-21'), null);
});

test('avanzaAnno: da ottobre 2026 il primo anno diventa secondo', () => {
  assert.deepEqual(avanzaAnno({ anno: 1, annoDal: 2025 }, '2026-10-01'), { anno: 2, annoDal: 2026 });
});

test('avanzaAnno: più anni accademici passati insieme, fermo al sesto', () => {
  assert.deepEqual(avanzaAnno({ anno: 1, annoDal: 2025 }, '2028-11-01'), { anno: 4, annoDal: 2028 });
  assert.deepEqual(avanzaAnno({ anno: 5, annoDal: 2025 }, '2027-11-01'), { anno: 6, annoDal: 2027 });
});

test('avanzaAnno: impostazioni senza data di riferimento non cambiano anno (si parte da oggi)', () => {
  assert.deepEqual(avanzaAnno({ anno: 2 }, '2026-12-21'), { annoDal: 2026 });
});

test('impostaAnno: l’anno scelto vale per l’anno accademico in corso', () => {
  assert.deepEqual(impostaAnno(3, '2026-12-21'), { anno: 3, annoDal: 2026 });
  assert.deepEqual(impostaAnno(1, '2026-09-01'), { anno: 1, annoDal: 2025 });
});
