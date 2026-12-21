// Anno di corso dalla coorte: la coorte 2025 (anno accademico 2025/26) è al 1° anno nel 2025/26, al 2° nel 2026/27, e così via.
// L'anno accademico cambia il 1° settembre. Il passo al nuovo anno lo conferma la prima lezione dell'anno nuovo.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ANNI_CORSO, annoAccademico, annoDaCoorte, coorteDaAnno, prossimoAnno } from '../src/core/annoCorso.js';

test('anno accademico: dal 1° settembre comincia l’anno nuovo', () => {
  assert.equal(annoAccademico('2026-08-31'), 2025);
  assert.equal(annoAccademico('2026-09-01'), 2026);
  assert.equal(annoAccademico('2027-01-15'), 2026);
  assert.equal(annoAccademico('2025-09-01'), 2025);
});

test('annoDaCoorte: la coorte 2025 è al 1° nel 2025/26, al 2° nel 2026/27, al 3° nel 2027/28', () => {
  assert.equal(annoDaCoorte('2025', '2025-12-21'), 1);
  assert.equal(annoDaCoorte('2025', '2026-12-21'), 2);
  assert.equal(annoDaCoorte('2025', '2027-12-21'), 3);
});

test('annoDaCoorte: l’anno cambia il 1° settembre, non prima', () => {
  assert.equal(annoDaCoorte('2025', '2026-08-31'), 1);
  assert.equal(annoDaCoorte('2025', '2026-09-01'), 2);
});

test('annoDaCoorte: fermo al sesto anno', () => {
  assert.equal(annoDaCoorte('2025', '2030-11-01'), ANNI_CORSO);
  assert.equal(annoDaCoorte('2025', '2031-11-01'), ANNI_CORSO);
});

test('annoDaCoorte: una coorte che non è ancora iniziata non ha anno', () => {
  assert.equal(annoDaCoorte('2026', '2026-08-31'), null);
  assert.equal(annoDaCoorte('2026', '2026-09-01'), 1);
});

test('coorteDaAnno: le impostazioni vecchie danno la coorte da anno e data salvati', () => {
  assert.equal(coorteDaAnno({ anno: 2, annoDal: 2026 }), '2025');
  assert.equal(coorteDaAnno({ anno: 1, annoDal: 2025 }), '2025');
});

test('coorteDaAnno: senza data salvata vale l’anno accademico di oggi', () => {
  assert.equal(coorteDaAnno({ anno: 2 }, '2026-12-21'), '2025');
});

// prossimoAnno: il passo avanti serve la data giusta e una lezione dell'anno nuovo che non c'è già nell'anno attuale
const attuale = ['Anatomia umana', 'Fisiologia'];
const successivo = ['Patologia generale', 'Farmacologia'];
const lezione = (insegnamento) => ({ insegnamento });

test('prossimoAnno: prima del 1° settembre non cambia, anche con lezioni nuove', () => {
  assert.equal(prossimoAnno({ anno: 1, coorte: '2025', oggi: '2026-08-31', lezioni: [lezione('Patologia generale')], esamiAttuale: attuale, esamiSuccessivo: successivo }), 1);
});

test('prossimoAnno: dal 1° settembre passa con la prima lezione dell’anno nuovo', () => {
  assert.equal(prossimoAnno({ anno: 1, coorte: '2025', oggi: '2026-09-01', lezioni: [lezione('Patologia generale')], esamiAttuale: attuale, esamiSuccessivo: successivo }), 2);
});

test('prossimoAnno: senza lezioni dell’anno nuovo resta dov’è', () => {
  assert.equal(prossimoAnno({ anno: 1, coorte: '2025', oggi: '2026-09-15', lezioni: [], esamiAttuale: attuale, esamiSuccessivo: successivo }), 1);
});

test('prossimoAnno: una lezione condivisa con l’anno attuale non conferma', () => {
  const lezioni = [lezione('Anatomia umana'), lezione('Fisiologia')];
  assert.equal(prossimoAnno({ anno: 1, coorte: '2025', oggi: '2026-09-15', lezioni, esamiAttuale: attuale, esamiSuccessivo: [...successivo, 'Fisiologia'] }), 1);
});

test('prossimoAnno: il nome si confronta senza maiuscole, accenti e spazi doppi', () => {
  const lezioni = [lezione('  patologia  GENERALE ')];
  assert.equal(prossimoAnno({ anno: 1, coorte: '2025', oggi: '2026-09-15', lezioni, esamiAttuale: attuale, esamiSuccessivo: ['Patologia generale'] }), 2);
});

test('prossimoAnno: non va oltre un anno per volta', () => {
  assert.equal(prossimoAnno({ anno: 1, coorte: '2025', oggi: '2028-01-10', lezioni: [lezione('Patologia generale')], esamiAttuale: attuale, esamiSuccessivo: successivo }), 2);
});

test('prossimoAnno: se la data non lo richiede non cambia, né al sesto anno', () => {
  assert.equal(prossimoAnno({ anno: 1, coorte: '2026', oggi: '2026-12-01', lezioni: [lezione('Patologia generale')], esamiAttuale: attuale, esamiSuccessivo: successivo }), 1);
  assert.equal(prossimoAnno({ anno: ANNI_CORSO, coorte: '2025', oggi: '2031-10-01', lezioni: [lezione('Patologia generale')], esamiAttuale: attuale, esamiSuccessivo: successivo }), ANNI_CORSO);
});
