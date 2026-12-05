// Logica pura della scena dell'ospedale (long-press, cantieri che crescono, sinergie nuove): src/core/scenaLogica.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { progressoCantiere, progressiCantieri, deveSollevare, coppieNuove, pianiCantiere, LONG_PRESS_MS, LONG_PRESS_PX } from '../src/core/scenaLogica.js';

test('progressoCantiere: 0 all\'inizio, 1 alla fine, dai timestamp', () => {
  const p = { inizio: 1000, fine: 3000 };
  assert.equal(progressoCantiere(p, 1000), 0);
  assert.equal(progressoCantiere(p, 2000), 0.5);
  assert.equal(progressoCantiere(p, 3000), 1);
  assert.equal(progressoCantiere(p, 9999), 1);
  assert.equal(progressoCantiere(p, 0), 0);
});
test('progressoCantiere: dati mancanti o durata nulla non rompono', () => {
  assert.equal(progressoCantiere(null, 5), 0);
  assert.equal(progressoCantiere({}, 5), 0);
  assert.equal(progressoCantiere({ inizio: 10, fine: 10 }, 5), 0);
  assert.equal(progressoCantiere({ inizio: 10, fine: 10 }, 10), 1);
  assert.equal(progressoCantiere({ inizio: 'a', fine: 3 }, 2), 0);
});
test('progressiCantieri: per reparto, solo lavori in corso di reparto o spostamento', () => {
  const progetti = [
    { id: 'a', tipo: 'reparto', reparto: 'tac', inizio: 0, fine: 100, stato: 'incorso' },
    { id: 'b', tipo: 'potenziamento', reparto: 'lab', inizio: 0, fine: 100, stato: 'incorso' },
    { id: 'c', tipo: 'spostamento', reparto: 'cuore', inizio: 0, fine: 200, stato: 'incorso' },
    { id: 'd', tipo: 'reparto', reparto: 'vecchio', inizio: 0, fine: 10, stato: 'incorso' },
  ];
  const r = progressiCantieri(progetti, 50);
  assert.deepEqual(Object.keys(r).sort(), ['cuore', 'tac']);
  assert.equal(r.tac.progresso, 0.5);
  assert.equal(r.cuore.progresso, 0.25);
});
test('deveSollevare: serve pressione lunga e dito fermo', () => {
  assert.equal(LONG_PRESS_MS, 450);
  assert.equal(LONG_PRESS_PX, 7);
  assert.equal(deveSollevare(449, 0), false);
  assert.equal(deveSollevare(450, 0), true);
  assert.equal(deveSollevare(600, 7), true);
  assert.equal(deveSollevare(600, 7.5), false);
  assert.equal(deveSollevare(1000, 30), false);
});
test('coppieNuove: solo le coppie che prima non c\'erano', () => {
  const prima = [['a', 'b'], ['c', 'd']];
  const dopo = [['a', 'b'], ['c', 'e'], ['d', 'c']];
  assert.deepEqual(coppieNuove(prima, dopo), [['c', 'e']]); // ['d','c'] è la stessa coppia di ['c','d']
  assert.deepEqual(coppieNuove(null, [['a', 'b']]), [['a', 'b']]);
  assert.deepEqual(coppieNuove(prima, prima), []);
  assert.deepEqual(coppieNuove(prima, null), []);
});
test('pianiCantiere: l\'edificio sale per piani con il progresso', () => {
  assert.equal(pianiCantiere(0, 3), 0);
  assert.equal(pianiCantiere(1, 3), 3);
  assert.equal(pianiCantiere(0.5, 3), 1.5);
  assert.equal(pianiCantiere(2, 3), 3);
  assert.equal(pianiCantiere(-1, 3), 0);
});

// ---- Ritmo ridotto per le scene pesanti ferme (solo rotazione lenta)
import { CHIAMATE_PESANTE, INTERVALLO_CALMO_MS, scenaPesante, saltaFotogramma } from '../src/core/scenaLogica.js';
test('scenaPesante: oltre la soglia di chiamate di disegno', () => {
  assert.equal(CHIAMATE_PESANTE, 450);
  assert.equal(scenaPesante(450), false);
  assert.equal(scenaPesante(451), true);
  assert.equal(scenaPesante(undefined), false);
});
test('saltaFotogramma: solo scena pesante, in sola rotazione, e se l\'ultimo disegno è recente', () => {
  const base = { pesante: true, autoRotate: true, animando: false, ultimoMs: 1000, oraMs: 1000 + INTERVALLO_CALMO_MS - 1 };
  assert.equal(saltaFotogramma(base), true);
  assert.equal(saltaFotogramma({ ...base, oraMs: 1000 + INTERVALLO_CALMO_MS }), false, 'passato l\'intervallo si disegna');
  assert.equal(saltaFotogramma({ ...base, pesante: false }), false, 'scena leggera: ritmo pieno');
  assert.equal(saltaFotogramma({ ...base, autoRotate: false }), false, 'durante un gesto o la modifica: ritmo pieno');
  assert.equal(saltaFotogramma({ ...base, animando: true }), false, 'animazioni in corso: ritmo pieno');
  assert.equal(saltaFotogramma({ ...base, ultimoMs: 0 }), false, 'il primo disegno non si salta mai');
});
