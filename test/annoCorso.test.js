// Anno di corso dalla coorte: la coorte 2025 (anno accademico 2025/26) è al 1° anno nel 2025/26, al 2° nel 2026/27, e così via.
// Cambia a ottobre, con l'inizio dell'anno accademico. Fermo al sesto anno.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ANNI_CORSO, annoAccademico, annoDaCoorte, coorteDaAnno } from '../src/core/annoCorso.js';

test('anno accademico: da ottobre comincia l’anno nuovo', () => {
  assert.equal(annoAccademico('2026-09-30'), 2025);
  assert.equal(annoAccademico('2026-10-01'), 2026);
  assert.equal(annoAccademico('2027-01-15'), 2026);
  assert.equal(annoAccademico('2025-10-01'), 2025);
});

test('annoDaCoorte: la coorte 2025 è al 1° nel 2025/26, al 2° nel 2026/27, al 3° nel 2027/28', () => {
  assert.equal(annoDaCoorte('2025', '2025-12-21'), 1);
  assert.equal(annoDaCoorte('2025', '2026-12-21'), 2);
  assert.equal(annoDaCoorte('2025', '2027-12-21'), 3);
});

test('annoDaCoorte: l’anno cambia a ottobre, non prima', () => {
  assert.equal(annoDaCoorte('2025', '2026-09-30'), 1);
  assert.equal(annoDaCoorte('2025', '2026-10-01'), 2);
});

test('annoDaCoorte: fermo al sesto anno', () => {
  assert.equal(annoDaCoorte('2025', '2030-11-01'), ANNI_CORSO);
  assert.equal(annoDaCoorte('2025', '2031-11-01'), ANNI_CORSO);
});

test('annoDaCoorte: una coorte che non è ancora iniziata non ha anno', () => {
  assert.equal(annoDaCoorte('2026', '2026-09-30'), null);
  assert.equal(annoDaCoorte('2026', '2026-12-21'), 1);
});

test('coorteDaAnno: le impostazioni vecchie danno la coorte da anno e data salvati', () => {
  assert.equal(coorteDaAnno({ anno: 2, annoDal: 2026 }), '2025');
  assert.equal(coorteDaAnno({ anno: 1, annoDal: 2025 }), '2025');
});

test('coorteDaAnno: senza data salvata vale l’anno accademico di oggi', () => {
  assert.equal(coorteDaAnno({ anno: 2 }, '2026-12-21'), '2025');
});
