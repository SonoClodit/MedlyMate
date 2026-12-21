// Ad ogni avvio del Focus il piano di oggi riparte dall'ora reale d'avvio (non solo al primo del giorno),
// senza mai attraversare pranzo e cena previsti. Le sessioni già fatte restano dove sono.
import test from 'node:test';
import assert from 'node:assert/strict';
import { registraRipartenza } from '../src/core/giorno.js';
import { giornata } from '../src/core/oggi.js';

const oggi = '2026-12-21';
const h = (x) => { const [a, b = 0] = String(x).split(':').map(Number); return a * 60 + b; };
const esami = [{ id: 'ANAT', nome: 'ANATOMIA UMANA', data: '2027-01-25' }];
const pianificati = [{ esameId: 'ANAT', data: oggi, minuti: 240, tipo: 'studio' }];
const pranzo = { data: oggi, daMin: h('13'), aMin: h('13:45'), tipo: 'impegno', titolo: 'Pranzo', margine: 0, viaggio: false };
const cena = { data: oggi, daMin: h('20'), aMin: h('20:45'), tipo: 'impegno', titolo: 'Cena', margine: 0, viaggio: false };
const calcola = (perGiorno, fatti = {}) => giornata({ oggi, occupazioni: [pranzo, cena], pianificati, esami, fatti, opzioni: { perGiorno } });
const minutiTotali = (g) => g.daFare.reduce((t, s) => t + s.minuti, 0);

test('avvio alle 10:20: nessuna sessione prima dell’avvio', () => {
  const g = calcola({ [oggi]: registraRipartenza({}, h('10:20')) });
  assert.ok(g.daFare.length > 0);
  assert.ok(g.daFare.every((s) => s.daMin >= h('10:20')), JSON.stringify(g.daFare.map((s) => [s.daMin, s.aMin])));
});

test('quattro ore dalle 10:20 con pranzo alle 13: nessuna sessione attraversa il pranzo', () => {
  const g = calcola({ [oggi]: registraRipartenza({}, h('10:20')) });
  for (const s of g.daFare) {
    const attraversa = s.daMin < h('13:45') && s.aMin > h('13');
    assert.equal(attraversa, false, `sessione ${s.daMin}-${s.aMin} attraversa il pranzo`);
  }
  assert.equal(minutiTotali(g), 240, 'le quattro ore restano intere, spostate dopo il pranzo');
});

test('un secondo avvio riparte dall’ora nuova: il piano segue l’ultimo avvio', () => {
  const primo = registraRipartenza({}, h('10:20'));
  const secondo = registraRipartenza(primo, h('11:05'));
  assert.equal(secondo.ripartenza, h('11:05'));
  const g = calcola({ [oggi]: secondo });
  assert.ok(g.daFare.every((s) => s.daMin >= h('11:05')));
});

test('le sessioni già fatte restano dove sono e il resto non parte prima dell’avvio', () => {
  const fatti = { [`ANAT|${oggi}|studio#0`]: { esameId: 'ANAT', minuti: 60, data: oggi, daMin: h('10:20'), aMin: h('11:20') } };
  const base = calcola({}, fatti);
  const g = calcola({ [oggi]: registraRipartenza({}, h('11:20')) }, fatti);
  assert.ok(g.daFare.filter((s) => !s.fatto).every((s) => s.daMin >= h('11:20')));
  assert.equal(minutiTotali(g), minutiTotali(base));
});

test('studia da adesso: dalle 10:20 riempie la mattina fino a pranzo, poi continua dopo pranzo', () => {
  const g = calcola({ [oggi]: registraRipartenza({}, h('10:20')) });
  const pezzi = g.daFare.map((s) => [s.daMin, s.aMin]).sort((a, b) => a[0] - b[0]);
  assert.deepEqual(pezzi, [[h('10:20'), h('13')], [h('13:45'), h('15:05')]]);
});

test('avvio alle 07:30: il piano parte da lì, anche prima dell’inizio giornata abituale', () => {
  const g = calcola({ [oggi]: registraRipartenza({}, h('07:30')) });
  assert.equal(Math.min(...g.daFare.map((s) => s.daMin)), h('07:30'));
});

test('avvio a ogni ora: nessuna sessione prima dell’avvio e nessuna sul pranzo', () => {
  for (const ora of ['07:30', '09:00', '12:30', '14:00', '15:00', '17:30', '19:30', '20:30']) {
    const g = calcola({ [oggi]: registraRipartenza({}, h(ora)) });
    assert.ok(g.daFare.every((s) => s.daMin >= h(ora)), `avvio ${ora}`);
    assert.ok(g.daFare.every((s) => !(s.daMin < h('13:45') && s.aMin > h('13'))), `avvio ${ora}: pranzo`);
  }
});

test('avvio alle 21:30: lo studio può andare oltre la fine della giornata (fino a mezzanotte)', () => {
  const g = calcola({ [oggi]: registraRipartenza({}, h('21:30')) });
  const minuti = g.daFare.reduce((t, s) => t + s.minuti, 0);
  assert.ok(minuti > 30, `solo ${minuti} minuti dopo le 21:30`);
  assert.ok(g.daFare.some((s) => s.aMin > h('22')), 'nessuna sessione dopo le 22');
  assert.ok(g.daFare.every((s) => s.aMin <= h('23:59')));
});
