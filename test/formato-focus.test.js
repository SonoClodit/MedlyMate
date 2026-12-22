// La modalità di Focus scelta nel Profilo e la durata dei cicli scelta in Focus.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { preferenzaFocus, avvioDaPreferenza } from '../src/core/formatoFocus.js';

const c = (studioMin, pausaMin) => ({ studioMin, pausaMin });

test('le tre modalità del Profilo', () => {
  for (const m of ['libero', 'obiettivo', 'cicli']) assert.equal(preferenzaFocus({ formatoFocus: m }).modo, m);
  assert.equal(preferenzaFocus({}).modo, null);
  assert.deepEqual(preferenzaFocus({}).ciclo, c(50, 10));
});

test('i vecchi «cicli con durata fissa» diventano «A cicli» e la durata resta', () => {
  assert.deepEqual(preferenzaFocus({ formatoFocus: 'cicli-25-5' }), { modo: 'cicli', ciclo: c(25, 5) });
  assert.deepEqual(preferenzaFocus({ formatoFocus: 'cicli-50-10' }), { modo: 'cicli', ciclo: c(50, 10) });
});

test('la durata scelta in Focus vince su quella del vecchio valore e resta cambiando modalità', () => {
  assert.deepEqual(preferenzaFocus({ formatoFocus: 'cicli-25-5', cicloFocus: c(45, 15) }).ciclo, c(45, 15));
  assert.deepEqual(preferenzaFocus({ formatoFocus: 'libero', cicloFocus: c(45, 15) }).ciclo, c(45, 15));
});

test('valori che non esistono più: il più vicino', () => {
  assert.equal(preferenzaFocus({ formatoFocus: 'programmato' }).modo, 'obiettivo');
  assert.equal(preferenzaFocus({ formatoFocus: 'pomodoro' }).modo, 'obiettivo');
  assert.equal(preferenzaFocus({ formatoFocus: 'cicli-' }).modo, 'cicli');
});

test('avvio da Oggi: segue la modalità scelta', () => {
  assert.deepEqual(avvioDaPreferenza({ formatoFocus: 'libero' }, 60), { modo: 'libero' });
  assert.deepEqual(avvioDaPreferenza({ formatoFocus: 'obiettivo' }, 60), { modo: 'programmato', obiettivoMin: 60 });
  assert.deepEqual(avvioDaPreferenza({}, 60), { modo: 'programmato', obiettivoMin: 60 });
  assert.deepEqual(avvioDaPreferenza({ formatoFocus: 'obiettivo' }, 0), { modo: 'libero' });
  assert.deepEqual(avvioDaPreferenza({ formatoFocus: 'cicli', cicloFocus: c(90, 20) }, 60), { modo: 'cicli', ciclo: c(90, 20) });
});
