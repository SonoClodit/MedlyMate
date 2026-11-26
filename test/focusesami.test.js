import { test } from 'node:test';
import assert from 'node:assert/strict';
import { esamiPerFocus, semestreCorrente } from '../src/core/focusesami.js';

// In Focus, "Cosa studi?": solo gli esami dell'anno impostato, per periodo (il semestre in corso prima),
// senza quelli già superati.
const piani = [
  { corso: 'medicina', anno: 2, nome: 'IMMUNOLOGIA', semestre: 2 },
  { corso: 'medicina', anno: 2, nome: 'C.I. ANATOMIA UMANA', semestre: 1 },
  { corso: 'medicina', anno: 2, nome: 'C.I. FISIOLOGIA', semestre: 'annuale' },
  { corso: 'medicina', anno: 2, nome: 'MICROBIOLOGIA', semestre: 2 },
  { corso: 'medicina', anno: 1, nome: 'BIOLOGIA', semestre: 1 },
];
const esami = [
  { id: 'IMMUNOLOGIA', nome: 'IMMUNOLOGIA', gruppo: null, data: '2027-07-01' },
  { id: 'C.I. ANATOMIA UMANA › Neuroanatomia', nome: 'C.I. ANATOMIA UMANA › Neuroanatomia', gruppo: 'C.I. ANATOMIA UMANA', data: '2027-02-10' },
  { id: 'C.I. FISIOLOGIA', nome: 'C.I. FISIOLOGIA', gruppo: null, data: null },
  { id: 'MICROBIOLOGIA', nome: 'MICROBIOLOGIA', gruppo: null, data: '2027-06-15' },
  { id: 'BIOLOGIA', nome: 'BIOLOGIA', gruppo: null, data: '2027-01-20' }, // di un altro anno: non deve comparire
];

test('semestre corrente: da agosto a febbraio il primo, da marzo a luglio il secondo', () => {
  assert.equal(semestreCorrente('2026-11-26'), 1);
  assert.equal(semestreCorrente('2027-02-20'), 1);
  assert.equal(semestreCorrente('2027-03-01'), 2);
  assert.equal(semestreCorrente('2027-07-31'), 2);
  assert.equal(semestreCorrente('2027-08-01'), 1);
});

test('solo l’anno impostato: prima quelli con un appello (dal più vicino), poi 1° semestre, 2° semestre, annuali', () => {
  const r = esamiPerFocus({ esami, piani, corso: 'medicina', anno: 2, oggi: '2026-11-26' });
  assert.deepEqual(r.map((e) => e.id), ['C.I. ANATOMIA UMANA › Neuroanatomia', 'MICROBIOLOGIA', 'IMMUNOLOGIA', 'C.I. FISIOLOGIA']);
  assert.deepEqual(r.map((e) => e.periodo), ['Con appello', 'Con appello', 'Con appello', 'Annuali']);
  const senza = esamiPerFocus({ esami: esami.map((e) => ({ ...e, data: null })), piani, corso: 'medicina', anno: 2, oggi: '2027-03-10' });
  assert.deepEqual(senza.map((e) => e.periodo), ['1° semestre', '2° semestre', '2° semestre', 'Annuali'], 'ordine fisso dei periodi, anche a marzo');
  assert.deepEqual(senza.map((e) => e.id).slice(1, 3), ['IMMUNOLOGIA', 'MICROBIOLOGIA'], 'dentro il periodo per nome');
});

test('ordinePeriodi: per le pagine con le sezioni', async () => {
  const { PERIODI } = await import('../src/core/focusesami.js');
  assert.deepEqual(PERIODI, ['Con appello', '1° semestre', '2° semestre', 'Annuali']);
});

test('gli esami superati spariscono (anche tutti i moduli di un esame superato)', () => {
  const r = esamiPerFocus({ esami, piani, corso: 'medicina', anno: 2, oggi: '2026-11-26', superati: ['IMMUNOLOGIA', 'C.I. ANATOMIA UMANA'] });
  assert.deepEqual(r.map((e) => e.id), ['MICROBIOLOGIA', 'C.I. FISIOLOGIA']);
});
