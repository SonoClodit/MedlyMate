// U-14: quando lo studente sceglie una materia diversa dal suggerimento, il piano dice cosa è cambiato oggi.
// Sostituisce se la materia di partenza non resta con ore oggi, aggiunge se resta (TDD: test prima del codice).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { effettoSceltaOggi } from '../src/core/effettoScelta.js';

const oggi = '2027-01-10';
const blocco = (esameId, minuti, data = oggi) => ({ esameId, minuti, data });

test('se la materia di partenza non ha più ore oggi, la scelta sostituisce', () => {
  const prima = { blocchi: [blocco('A', 60)] };
  const dopo = { blocchi: [blocco('B', 60)] };
  assert.deepEqual(effettoSceltaOggi({ prima, dopo, oggi, daEsame: 'A', aEsame: 'B' }), { tipo: 'sostituisce', daMin: 0, aMin: 60 });
});

test('se la materia di partenza resta con ore oggi, la scelta si aggiunge', () => {
  const prima = { blocchi: [blocco('A', 90)] };
  const dopo = { blocchi: [blocco('A', 60), blocco('B', 30)] };
  assert.deepEqual(effettoSceltaOggi({ prima, dopo, oggi, daEsame: 'A', aEsame: 'B' }), { tipo: 'aggiunge', daMin: 60, aMin: 30 });
});

test('conta solo i blocchi di oggi, non quelli di altri giorni', () => {
  const prima = { blocchi: [blocco('A', 60), blocco('A', 60, '2027-01-11')] };
  const dopo = { blocchi: [blocco('B', 60), blocco('A', 60, '2027-01-11')] };
  assert.equal(effettoSceltaOggi({ prima, dopo, oggi, daEsame: 'A', aEsame: 'B' }).tipo, 'sostituisce');
});

test('nessun cambiamento di ore oggi: nessun effetto da mostrare', () => {
  const prima = { blocchi: [blocco('A', 60)] };
  assert.equal(effettoSceltaOggi({ prima, dopo: prima, oggi, daEsame: 'A', aEsame: 'A' }), null);
});
