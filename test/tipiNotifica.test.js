import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ID_TIPI, TIPO_DI_PROGRAMMATA, tipiSpenti, attiva, cambia } from '../src/core/tipiNotifica.js';

test('chi non ha scelto riceve tutto', () => {
  for (const id of ID_TIPI) assert.equal(attiva(undefined, id), true);
});

test('si spegne e si riaccende un tipo senza toccare gli altri', () => {
  const s = cambia([], 'amici-studiano', false);
  assert.deepEqual(s, ['amici-studiano']);
  assert.equal(attiva(s, 'amici-studiano'), false);
  assert.equal(attiva(s, 'stanze'), true);
  assert.deepEqual(cambia(cambia(s, 'esami', false), 'amici-studiano', true), ['esami']);
});

test('id sconosciuti e doppioni escono dall’elenco', () => {
  assert.deepEqual(tipiSpenti(['esami', 'esami', 'boh', 7]), ['esami']);
  assert.deepEqual(tipiSpenti('esami'), []);
});

test('ogni notifica programmata corrisponde a un tipo che si può spegnere', () => {
  for (const t of Object.values(TIPO_DI_PROGRAMMATA)) assert.ok(ID_TIPI.includes(t));
});
