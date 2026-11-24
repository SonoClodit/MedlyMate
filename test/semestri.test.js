import { test } from 'node:test';
import assert from 'node:assert/strict';
import { semestreDi, periodiDaCorsi } from '../src/core/semestri.js';

// Insegnamenti pubblicati su orari.units.it con il loro periodo (oggi solo il 1° semestre)
const periodi = periodiDaCorsi([{ periodi: [{ id: '90', label: 'Primo semestre (S1)' }, { id: '91', label: 'Secondo semestre (S2)' }], elenco_anni: [{ valore: 'PDS0-2026|1', elenco_insegnamenti: [
  { label: 'BIOLOGIA', id_periodo: 90 },
  { label: 'FISICA', id_periodo: 90 },
  { label: 'BIOCHIMICA', id_periodo: 91 },
  { label: 'ISTOLOGIA', id_periodo: 90 },
  { label: 'ISTOLOGIA', id_periodo: 91 },
] }] }], 1);

test('periodiDaCorsi: per ogni insegnamento i semestri in cui ha lezioni', () => {
  assert.deepEqual([...periodi.get('BIOLOGIA')], [1]);
  assert.deepEqual([...periodi.get('ISTOLOGIA')].sort(), [1, 2]);
});

test('semestreDi: scelta dello studente, poi regole', () => {
  assert.equal(semestreDi({ nome: 'BIOLOGIA' }, periodi), 1);
  assert.equal(semestreDi({ nome: 'BIOCHIMICA' }, periodi), 2);
  assert.equal(semestreDi({ nome: 'ISTOLOGIA' }, periodi), 2, 'annuale = 2° semestre');
  assert.equal(semestreDi({ nome: 'STATISTICA MEDICA' }, periodi), 2, 'senza lezioni pubblicate = 2° semestre');
  assert.equal(semestreDi({ nome: 'C.I. ANATOMIA UMANA', moduli: ['Neuroanatomia'] }, new Map([['NEUROANATOMIA', new Set([1])]])), 2, 'corso integrato = annuale');
  assert.equal(semestreDi({ nome: 'BIOLOGIA' }, periodi, 2), 2, 'la scelta dello studente vince');
  assert.equal(semestreDi({ nome: 'BIOCHIMICA' }, periodi, 1), 1);
});
