import { test } from 'node:test';
import assert from 'node:assert/strict';
import { espandiTirocinio, minutiLiberi } from '../src/core/occupazioni.js';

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
