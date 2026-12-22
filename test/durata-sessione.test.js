// Durata mostrata per una sessione (08/12/2026): una sessione chiusa in parte indica quanto è stato accreditato
// di quanto era previsto («1 h di 3 h»); le altre mostrano la sola durata, come prima.
import test from 'node:test';
import assert from 'node:assert/strict';
import { durataSessione } from '../src/core/testi.js';
import { avanzamentoOggi } from '../src/core/avanzamento.js';

test('sessione chiusa in parte: accreditato di previsto', () => {
  assert.equal(durataSessione({ minuti: 180, registratiMin: 60, fatto: true }), '1 h di 3 h');
  assert.equal(durataSessione({ minuti: 180, registratiMin: 45, fatto: true }), '45 min di 3 h');
  assert.equal(durataSessione({ minuti: 180, registratiMin: 0, fatto: true }), '0 min di 3 h');
});

test('sessione completata per intera o non fatta: solo la durata', () => {
  assert.equal(durataSessione({ minuti: 180, fatto: true }), '3 h');
  assert.equal(durataSessione({ minuti: 180, registratiMin: 180, fatto: true }), '3 h');
  assert.equal(durataSessione({ minuti: 90, registratiMin: 30, fatto: false }), '1 h 30');
  assert.equal(durataSessione({ minuti: 90, fatto: false }), '1 h 30');
});

const oggi = '2026-11-25';
const blocco = `A|${oggi}|studio`;
const quote = [{ esameId: 'A', data: oggi, minuti: 180, tipo: 'studio' }];
const esami = [{ id: 'A', nome: 'A', data: '2027-01-15' }];
const di = (fatti) => avanzamentoOggi({ quote, fatti, oggi, esami }).materie[0];
const focus = (minuti) => ({ 'A|focus|s1|0': { esameId: 'A', minuti, data: oggi, bloccoId: blocco } });

test('blocco chiuso in parte dalla versione di prima: contano i minuti reali, il resto resta da fare', () => {
  const m = di({ [blocco]: { esameId: 'A', minuti: 0, data: oggi, chiuso: true }, ...focus(60) });
  assert.deepEqual([m.quota, m.fatto, m.resta], [180, 60, 120]);
});

test('niente di registrato o blocco intero: previsto invariato', () => {
  assert.deepEqual([di({}).quota, di({}).fatto], [180, 0]);
  assert.equal(di({ [blocco]: { esameId: 'A', minuti: 180, data: oggi } }).resta, 0);
});

test('minuti oltre la quota: restano contati a parte', () => {
  const m = di(focus(250));
  assert.deepEqual([m.fatto, m.resta, m.inPiu], [250, 0, 70]);
});
