import { test } from 'node:test';
import assert from 'node:assert/strict';
import { avvia, pausa, termina, tempi, segno, ripristina, rispondiAssenza, studioFuori, tornaDaFuori, SOGLIA_ASSENZA_MS } from '../src/core/focus.js';

const MIN = 60_000;
const T0 = Date.parse('2026-11-24T10:00:00Z');
const att = { esameId: 'IMMUNOLOGIA', argomento: 'Risposta adattativa', bloccoId: 'IMMUNOLOGIA|2026-11-24|studio' };
const nuova = () => avvia({ id: 's1', ora: T0, attivita: att });

test('studio fuori: la sessione resta attiva e il segmento di studio non si chiude', () => {
  const s = studioFuori(nuova(), T0 + 5 * MIN);
  assert.equal(s.stato, 'attiva');
  assert.equal(s.fuori, true);
  assert.equal(s.segmenti.length, 1);
  assert.equal(s.segmenti[0].a, null);
});

test('studio fuori: il segno di vita non sposta più l’ultimo segno', () => {
  const fuori = studioFuori(nuova(), T0 + 5 * MIN);
  assert.equal(segno(fuori, T0 + 30 * MIN).ultimoSegno, T0 + 5 * MIN);
});

test('studio fuori: al ritorno non chiede conferma, ma ricorda da quando', () => {
  const fuori = studioFuori(nuova(), T0 + 5 * MIN);
  const r = ripristina(fuori, T0 + 5 * MIN + SOGLIA_ASSENZA_MS * 10);
  assert.equal(r.chiedere, false);
  assert.equal(r.fuori, true);
  assert.equal(r.dalle, T0 + 5 * MIN);
});

test('torna a Focus: il tempo fuori resta studio e la sessione continua', () => {
  const fuori = studioFuori(nuova(), T0 + 5 * MIN);
  const back = tornaDaFuori(fuori, T0 + 40 * MIN);
  assert.equal(back.fuori, false);
  assert.equal(back.ultimoSegno, T0 + 40 * MIN);
  assert.equal(tempi(back, T0 + 40 * MIN).studioMs, 40 * MIN);
});

test('torna a Focus senza studio fuori non cambia nulla', () => {
  const s = nuova();
  assert.equal(tornaDaFuori(s, T0 + MIN), s);
});

test('"Non ero io" dopo lo studio fuori: pausa dal momento in cui è uscito', () => {
  const fuori = studioFuori(nuova(), T0 + 5 * MIN);
  const s = rispondiAssenza(fuori, T0 + 40 * MIN, false);
  assert.equal(s.stato, 'pausa');
  assert.equal(tempi(s, T0 + 40 * MIN).studioMs, 5 * MIN);
  assert.equal(tempi(s, T0 + 40 * MIN).interruzioniMs, 35 * MIN);
});

test('studio fuori non vale in pausa o a sessione finita', () => {
  const in_pausa = pausa(nuova(), T0 + MIN);
  assert.equal(studioFuori(in_pausa, T0 + 2 * MIN), in_pausa);
  const finita = termina(nuova(), T0 + MIN);
  assert.equal(studioFuori(finita, T0 + 2 * MIN), finita);
});

test('la pausa e la fine tolgono lo studio fuori', () => {
  const fuori = studioFuori(nuova(), T0 + 5 * MIN);
  assert.equal(pausa(fuori, T0 + 10 * MIN).fuori, false);
  assert.equal(termina(fuori, T0 + 10 * MIN).fuori, false);
});
