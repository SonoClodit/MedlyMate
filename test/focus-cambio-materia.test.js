import { test } from 'node:test';
import assert from 'node:assert/strict';
import { avvia, pausa, riprendi, cambiaAttivita, correggiMateria, termina, tempi, riepilogo } from '../src/core/focus.js';

const MIN = 60_000;
const T0 = Date.parse('2026-11-24T10:00:00Z');
const A = { esameId: 'ANATOMIA', argomento: 'Studio', bloccoId: 'ANATOMIA|2026-11-24|studio', minuti: 60 };
const B = { esameId: 'FISIOLOGIA', argomento: 'Studio', bloccoId: null };
const C = { esameId: 'ISTOLOGIA', argomento: 'Studio', bloccoId: null };
const nuova = () => avvia({ id: 's', ora: T0, attivita: A });
const perEsame = (s, ora) => Object.fromEntries(riepilogo(s, ora).perAttivita.map((a) => [a.esameId, a.minuti]));

test('ho iniziato a studiare altro: il tratto precedente resta, la nuova materia parte da adesso', () => {
  const s = cambiaAttivita(nuova(), T0 + 20 * MIN, B);
  assert.deepEqual(perEsame(s, T0 + 30 * MIN), { ANATOMIA: 20, FISIOLOGIA: 10 });
  assert.equal(tempi(s, T0 + 30 * MIN).studioMs, 30 * MIN);
});

test('ho corretto la materia: il tratto precedente passa alla nuova, nessun minuto perso o doppio', () => {
  const prima = nuova();
  const s = correggiMateria(prima, T0 + 20 * MIN, B);
  assert.deepEqual(perEsame(s, T0 + 30 * MIN), { FISIOLOGIA: 30 });
  assert.deepEqual(tempi(s, T0 + 30 * MIN), tempi(prima, T0 + 30 * MIN));
  assert.equal(s.cambi, 0, 'una correzione non è un cambio');
  assert.equal(s.segmenti[0].bloccoId, null);
  assert.equal('minuti' in s.segmenti[0], false, 'i minuti pianificati della materia sbagliata non restano');
});

test('correzione dopo pausa e ripresa: tutto il tratto della materia sbagliata, pause invariate', () => {
  const prima = riprendi(pausa(nuova(), T0 + 10 * MIN), T0 + 15 * MIN);
  const s = correggiMateria(prima, T0 + 25 * MIN, B);
  assert.deepEqual(perEsame(s, T0 + 30 * MIN), { FISIOLOGIA: 25 });
  assert.deepEqual(tempi(s, T0 + 30 * MIN), { studioMs: 25 * MIN, pausaMs: 5 * MIN, interruzioniMs: 0 });
});

test('correzione: si riassegna solo dall’ultimo cambio, il tratto di una materia precedente resta suo', () => {
  const s = correggiMateria(cambiaAttivita(nuova(), T0 + 20 * MIN, B), T0 + 30 * MIN, C);
  assert.deepEqual(perEsame(s, T0 + 40 * MIN), { ANATOMIA: 20, ISTOLOGIA: 20 });
});

test('correzione in pausa: resta in pausa, riprende con la materia corretta', () => {
  let s = correggiMateria(pausa(nuova(), T0 + 10 * MIN), T0 + 12 * MIN, B);
  assert.equal(s.stato, 'pausa');
  s = riprendi(s, T0 + 15 * MIN);
  assert.deepEqual(perEsame(s, T0 + 20 * MIN), { FISIOLOGIA: 15 });
});

test('correzione di una sessione finita: non cambia nulla', () => {
  const s = termina(nuova(), T0 + MIN);
  assert.equal(correggiMateria(s, T0 + 2 * MIN, B), s);
});
