// Durata mostrata per una sessione (08/12/2026): una sessione chiusa in parte indica quanto è stato accreditato
// di quanto era previsto («1 h di 3 h»); le altre mostrano la sola durata, come prima.
import test from 'node:test';
import assert from 'node:assert/strict';
import { durataSessione } from '../src/core/testi.js';
import { giornata, pianificatoMin } from '../src/core/oggi.js';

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
const esami = [{ id: 'A', nome: 'A', data: '2027-01-15' }];
const pianificati = [{ esameId: 'A', data: oggi, minuti: 180, tipo: 'studio' }];
const blocco = `A|${oggi}|studio`;

test('giornata: un blocco chiuso con 60 minuti reali accredita 60 sulla sessione, il previsto del giorno diventa 60', () => {
  const fatti = { [blocco]: { esameId: 'A', minuti: 0, data: oggi, chiuso: true }, [`A|focus|s1|0`]: { esameId: 'A', minuti: 60, data: oggi, bloccoId: blocco } };
  const g = giornata({ oggi, occupazioni: [], pianificati, esami, fatti, opzioni: {} });
  assert.ok(g.daFare.every((s) => s.fatto));
  assert.deepEqual(g.daFare.map((s) => s.registratiMin), [60]);
  assert.equal(pianificatoMin(g.daFare), 60);
  assert.equal(durataSessione(g.daFare[0]), '1 h di 3 h');
});

test('giornata: blocco non chiuso o chiuso per intero: nessun registratiMin, previsto invariato', () => {
  const g = giornata({ oggi, occupazioni: [], pianificati, esami, fatti: {}, opzioni: {} });
  assert.deepEqual(g.daFare.map((s) => s.registratiMin), [undefined]);
  assert.equal(pianificatoMin(g.daFare), 180);
  const intero = giornata({ oggi, occupazioni: [], pianificati, esami, fatti: { [blocco]: { esameId: 'A', minuti: 180, data: oggi } }, opzioni: {} });
  assert.equal(pianificatoMin(intero.daFare), 180);
});

test('giornata: su un blocco di due sessioni i minuti reali si ripartono nell’ordine di orario', () => {
  const lungo = [{ esameId: 'A', data: oggi, minuti: 300, tipo: 'studio' }];
  const fatti = { [blocco]: { esameId: 'A', minuti: 0, data: oggi, chiuso: true }, 'A|focus|s1|0': { esameId: 'A', minuti: 250, data: oggi, bloccoId: blocco } };
  const g = giornata({ oggi, occupazioni: [], pianificati: lungo, esami, fatti, opzioni: {} });
  assert.equal(g.daFare.length, 2);
  // 240 + 60 previsti: 250 reali riempiono la prima (240) e 10 la seconda
  assert.deepEqual(g.daFare.map((s) => s.registratiMin), [240, 10]);
  assert.equal(pianificatoMin(g.daFare), 250);
});
