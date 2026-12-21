// Estendere la giornata: si propone solo dopo più giorni di avvi di Focus oltre la fine della giornata, mai per un caso singolo.
import test from 'node:test';
import assert from 'node:assert/strict';
import { suggerisciFineGiornata, GIORNI_PER_SUGGERIMENTO } from '../src/core/giorno.js';

const h = (x) => { const [a, b = 0] = x.split(':').map(Number); return a * 60 + b; };
const oggi = '2026-12-21';
const giorni = (n) => Array.from({ length: n }, (_, i) => { const d = new Date(Date.UTC(2026, 11, 21 - i)); return d.toISOString().slice(0, 10); });
const tardivi = (orari) => Object.fromEntries(orari.map(([data, ora]) => [data, h(ora)]));

test('un solo avvio tardivo non propone nulla', () => {
  assert.equal(suggerisciFineGiornata({ avviiTardivi: tardivi([[oggi, '21:30']]) }, { oggi, fineAttuale: h('22') }), null);
});

test('avvii tardivi su più giorni: propone la fine a mezz’ora oltre l’avvio mediano, arrotondata a 30 minuti', () => {
  const dati = giorni(GIORNI_PER_SUGGERIMENTO).map((d, i) => [d, ['22:30', '23:10', '22:45', '23:20', '22:50'][i % 5]]);
  const r = suggerisciFineGiornata({ avviiTardivi: tardivi(dati) }, { oggi, fineAttuale: h('22') });
  assert.deepEqual(r, { fine: h('23:30') });
});

test('avvii dentro la giornata non contano', () => {
  const dati = giorni(GIORNI_PER_SUGGERIMENTO).map((d) => [d, '18:00']);
  assert.equal(suggerisciFineGiornata({ avviiTardivi: tardivi(dati) }, { oggi, fineAttuale: h('22') }), null);
});

test('giorni fuori dalla finestra recente non contano', () => {
  const vecchi = giorni(GIORNI_PER_SUGGERIMENTO + 10).slice(-GIORNI_PER_SUGGERIMENTO).map((d) => [d, '22:30']);
  assert.equal(suggerisciFineGiornata({ avviiTardivi: tardivi(vecchi) }, { oggi, fineAttuale: h('22') }), null);
});

test('la fine proposta non scende sotto quella attuale e non supera mezzanotte', () => {
  const dati = giorni(GIORNI_PER_SUGGERIMENTO).map((d) => [d, '23:50']);
  const r = suggerisciFineGiornata({ avviiTardivi: tardivi(dati) }, { oggi, fineAttuale: h('22') });
  assert.ok(r.fine <= 24 * 60 - 1);
  assert.ok(r.fine > h('22'));
});
