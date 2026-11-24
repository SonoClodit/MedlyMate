import { test } from 'node:test';
import assert from 'node:assert/strict';
import { espandiTirocinio, minutiLiberi, finestreStudio } from '../src/core/occupazioni.js';

test('tirocinio: tutti i giorni tranne martedì e weekend, con esclusi', () => {
  const r = espandiTirocinio({
    reparto: 'Chirurgia', dal: '2026-12-07', al: '2026-12-13',
    giorni: [1, 3, 4, 5], esclusi: ['2026-12-08'], daMin: 480, aMin: 780,
  });
  assert.deepEqual(r.map((x) => x.data), ['2026-12-07', '2026-12-09', '2026-12-10', '2026-12-11']);
  assert.deepEqual(r[0], { data: '2026-12-07', daMin: 480, aMin: 780, tipo: 'tirocinio', titolo: 'Chirurgia' });
});
test('minutiLiberi: ore di studio del giorno meno occupazioni, mai sotto zero', () => {
  const ore = { 1: 4, 2: 4, 0: 0 };
  const occ = [{ data: '2026-12-07', daMin: 480, aMin: 780, tipo: 'tirocinio', titolo: 'x' }];
  assert.equal(minutiLiberi('2026-12-07', ore, []), 240);
  assert.equal(minutiLiberi('2026-12-07', ore, occ), 240); // 840-300=540, tetto 240
  assert.equal(minutiLiberi('2026-12-06', ore, []), 0);
  const tante = [{ data: '2026-12-07', daMin: 480, aMin: 1320, tipo: 'lezione', titolo: 'y' }];
  assert.equal(minutiLiberi('2026-12-07', ore, tante), 0);
});
test('minutiLiberi ignora le lezioni annullate e altri giorni', () => {
  const ore = { 1: 10 };
  const occ = [
    { data: '2026-12-07', daMin: 480, aMin: 780, tipo: 'lezione', titolo: 'a', stato: 'annullata' },
    { data: '2026-12-08', daMin: 480, aMin: 780, tipo: 'lezione', titolo: 'b' },
  ];
  assert.equal(minutiLiberi('2026-12-07', ore, occ), 600);
});

// Le stesse regole valgono per il piano (minutiLiberi) e per la schermata Oggi (finestreStudio):
// 30 min di margine attorno a ogni impegno, niente studio prima del primo impegno, buchi sotto i 30 min non contano.
const h = (hh, mm = 0) => hh * 60 + mm;
const giorno = (fasce) => fasce.map(([a, b]) => ({ data: '2026-12-07', daMin: a, aMin: b, tipo: 'lezione', titolo: 'L' }));

test('finestreStudio: margini, niente mattina prima delle lezioni, buchi corti scartati', () => {
  assert.deepEqual(finestreStudio(giorno([[h(9), h(11)], [h(14), h(16)]])), [[h(11, 30), h(13, 30)], [h(16, 30), h(22)]]);
  assert.deepEqual(finestreStudio(giorno([[h(9), h(10)], [h(11, 20), h(20)]])), [[h(20, 30), h(22)]]);
  assert.deepEqual(finestreStudio([]), [[h(8), h(22)]]);
  assert.deepEqual(finestreStudio(giorno([[h(8), h(22)]])), []);
});
test('minutiLiberi usa le stesse finestre (tetto delle ore di studio a parte)', () => {
  const ore = { 1: 10 };
  // 9–13, 14–17, 17–19: libero solo 19:30–22:00
  assert.equal(minutiLiberi('2026-12-07', ore, giorno([[h(9), h(13)], [h(14), h(17)], [h(17), h(19)]])), 150);
  // 9–11, 14–16: 11:30–13:30 + 16:30–22:00 = 120 + 330; la mattina 08:00–08:30 non conta
  assert.equal(minutiLiberi('2026-12-07', ore, giorno([[h(9), h(11)], [h(14), h(16)]])), 450);
  assert.equal(minutiLiberi('2026-12-07', { 1: 2 }, giorno([[h(9), h(11)], [h(14), h(16)]])), 120);
});
