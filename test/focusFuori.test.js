// Lo "studio fuori dall'app" non esiste più: una sessione salvata allora (fuori: true) si comporta come le altre,
// e l'assenza non diventa studio senza chiederlo.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as focus from '../src/core/focus.js';

const MIN = 60_000;
const T0 = Date.parse('2026-11-24T10:00:00Z');
const vecchia = () => ({ ...focus.avvia({ id: 's1', ora: T0, attivita: { esameId: 'IMMUNOLOGIA' } }), fuori: true });

test('vecchia sessione "fuori": al ritorno chiede se si stava studiando', () => {
  const r = focus.ripristina(vecchia(), T0 + 40 * MIN);
  assert.equal(r.chiedere, true);
  assert.equal(r.dalle, T0);
});

test('vecchia sessione "fuori": il segno di vita torna a muoversi', () => {
  assert.equal(focus.segno(vecchia(), T0 + 5 * MIN).ultimoSegno, T0 + 5 * MIN);
});

test('il motore non offre più lo studio fuori dall’app', () => {
  assert.equal(focus.studioFuori, undefined);
  assert.equal(focus.tornaDaFuori, undefined);
});
