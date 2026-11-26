import { test } from 'node:test';
import assert from 'node:assert/strict';
import { vociDaCondividere, proposteAmici } from '../src/core/appelliamici.js';

const miei = {
  IMMUNOLOGIA: { appelli: ['2026-11-20', '2027-01-20', '2027-02-12'], scelto: '2027-01-20' },
  'C.I. ANATOMIA › Neuroanatomia': { appelli: ['2027-02-01'], scelto: null },
  VUOTO: { appelli: [], scelto: null },
};

test('vociDaCondividere: solo esame e data, solo le date da oggi in poi, ordinate', () => {
  assert.deepEqual(vociDaCondividere(miei, '2026-11-26'), [
    { esame: 'C.I. ANATOMIA › Neuroanatomia', data: '2027-02-01' },
    { esame: 'IMMUNOLOGIA', data: '2027-01-20' },
    { esame: 'IMMUNOLOGIA', data: '2027-02-12' },
  ]);
});

test('proposteAmici: per esame, le date degli amici che non ho ancora, future', () => {
  const remoti = [
    { esame: 'IMMUNOLOGIA', data: '2027-01-20', nomi: ['luca.b'] }, // ce l'ho già
    { esame: 'IMMUNOLOGIA', data: '2027-01-27', nomi: ['luca.b', 'sara_m'] },
    { esame: 'MICROBIOLOGIA', data: '2027-02-10', nomi: ['sara_m'] },
    { esame: 'MICROBIOLOGIA', data: '2026-11-01', nomi: ['sara_m'] }, // passata
  ];
  const p = proposteAmici(remoti, miei, '2026-11-26');
  assert.deepEqual(p.get('IMMUNOLOGIA'), [{ data: '2027-01-27', nomi: ['luca.b', 'sara_m'] }]);
  assert.deepEqual(p.get('MICROBIOLOGIA'), [{ data: '2027-02-10', nomi: ['sara_m'] }]);
  assert.equal(proposteAmici(null, miei, '2026-11-26').size, 0);
});
