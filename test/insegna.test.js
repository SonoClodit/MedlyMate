import { test } from 'node:test';
import assert from 'node:assert/strict';
import { righeInsegna } from '../src/core/insegna.js';

// misura finta: ogni carattere largo 0,6 volte l'altezza delle lettere
const misura = (t, h) => t.length * h * 0.6;

test('nome corto: una riga, lettere grandi, larghezza dal testo', () => {
  const d = righeInsegna('San Giusto', misura, { max: 3.8 });
  assert.deepEqual(d.righe, ['San Giusto']);
  assert.equal(d.lettere, 0.52);
  assert.ok(d.larghezza <= 3.8);
});

test('nome lungo: va a capo e non supera mai la larghezza del tetto', () => {
  const d = righeInsegna('Policlinico Universitario di Trieste Cattinara', misura, { max: 3.8 });
  assert.ok(d.righe.length >= 2 && d.righe.length <= 3);
  assert.ok(d.larghezza <= 3.8 + 1e-9);
  for (const r of d.righe) assert.ok(misura(r, d.lettere) + 0.5 <= 3.8 + 1e-9, `${r} troppo larga`);
  assert.equal(d.righe.join(' '), 'Policlinico Universitario di Trieste Cattinara');
});

test('una parola sola lunghissima: lettere più piccole, mai oltre il tetto', () => {
  const d = righeInsegna('Supercalifragilistichespiralidoso', misura, { max: 3.8 });
  assert.equal(d.righe.length, 1);
  assert.ok(d.larghezza <= 3.8 + 1e-9);
});

test('nome vuoto: il nome predefinito', () => {
  assert.equal(righeInsegna('   ', misura, { max: 3.8 }).righe.join(' '), 'Il mio ospedale');
});
