import { test } from 'node:test';
import assert from 'node:assert/strict';
import { avvia, pausa, fineBlocco } from '../src/core/focus.js';

const MIN = 60_000;
const T0 = Date.parse('2026-11-24T10:00:00Z');
const att = { esameId: 'IMMUNOLOGIA', argomento: 'Risposta adattativa', bloccoId: 'IMMUNOLOGIA|2026-11-24|studio' };
const prog = (min) => avvia({ id: 's1', ora: T0, attivita: att, modo: 'programmato', obiettivoMin: min });

test('fine blocco: obiettivo di 50 min, dopo 10 min di studio scatta tra 40', () => {
  assert.equal(fineBlocco(prog(50), T0 + 10 * MIN), T0 + 50 * MIN);
});

test('fine blocco: le pause spostano la fine (si conta solo lo studio)', () => {
  const s = pausa(prog(50), T0 + 10 * MIN); // 10 min di studio, poi pausa
  assert.equal(fineBlocco(s, T0 + 30 * MIN), null); // in pausa: nessuna notifica da programmare
});

test('fine blocco: senza obiettivo (libero) non c’è una fine', () => {
  assert.equal(fineBlocco(avvia({ id: 's2', ora: T0, attivita: att }), T0 + MIN), null);
});

test('fine blocco: obiettivo già raggiunto non programma nulla', () => {
  assert.equal(fineBlocco(prog(10), T0 + 15 * MIN), null);
});
