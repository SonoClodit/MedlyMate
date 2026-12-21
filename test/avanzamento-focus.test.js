// Testo dell'avviso di avanzamento di Focus (solo dal motore, nessuna chiamata a Notification).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { avvia, pausa, termina } from '../src/core/focus.js';
import { testoAvanzamento, TAG_AVANZAMENTO } from '../src/core/avanzamentoFocus.js';

const MIN = 60_000;
const T0 = Date.parse('2026-12-21T10:00:00Z');
const att = { esameId: 'IMMUNOLOGIA', argomento: 'Risposta adattativa' };

test('nessun avviso senza sessione o a sessione finita', () => {
  assert.equal(testoAvanzamento(null, T0), null);
  const s = termina(avvia({ id: 's1', ora: T0, attivita: att }), T0 + 5 * MIN);
  assert.equal(testoAvanzamento(s, T0 + 6 * MIN), null);
});

test('in studio libero: minuti di studio e tag fisso', () => {
  const s = avvia({ id: 's1', ora: T0, attivita: att });
  const t = testoAvanzamento(s, T0 + 34 * MIN + 20_000);
  assert.equal(t.titolo, 'Studio · 34 min');
  assert.equal(t.corpo, 'Sessione libera');
  assert.equal(t.tag, TAG_AVANZAMENTO);
});

test('in studio programmato: obiettivo e minuti che mancano', () => {
  const s = avvia({ id: 's1', ora: T0, attivita: att, modo: 'programmato', obiettivoMin: 90 });
  const t = testoAvanzamento(s, T0 + 34 * MIN);
  assert.equal(t.titolo, 'Studio · 34 min');
  assert.equal(t.corpo, 'Obiettivo 90 min · mancano 56 min');
});

test('oltre l\'obiettivo non mostra minuti negativi', () => {
  const s = avvia({ id: 's1', ora: T0, attivita: att, modo: 'programmato', obiettivoMin: 30 });
  assert.equal(testoAvanzamento(s, T0 + 40 * MIN).corpo, 'Obiettivo 30 min · obiettivo raggiunto');
});

test('in pausa: titolo di pausa e da quanto', () => {
  const s = pausa(avvia({ id: 's1', ora: T0, attivita: att }), T0 + 30 * MIN);
  const t = testoAvanzamento(s, T0 + 42 * MIN);
  assert.equal(t.titolo, 'In pausa');
  assert.equal(t.corpo, 'In pausa da 12 min');
});

test('modo cicli: tratto in corso con la sua durata', () => {
  const s = avvia({ id: 's1', ora: T0, attivita: att, modo: 'cicli', ciclo: { studioMin: 25, pausaMin: 5 } });
  const t = testoAvanzamento(s, T0 + 10 * MIN);
  assert.equal(t.titolo, 'Studio · 10 min');
  assert.equal(t.corpo, 'Tratto 1 · studio 10 di 25 min');
});
