// Fase 1: chi inizia in ritardo trova le sessioni non ancora iniziate traslate dello stesso ritardo.
import test from 'node:test';
import assert from 'node:assert/strict';
import { giornata, idSessione } from '../src/core/oggi.js';

const oggi = '2026-11-25';
const h = (x) => { const [a, b = 0] = String(x).split(':').map(Number); return a * 60 + b; };
const esami = [{ id: 'A', nome: 'A', data: '2027-01-15' }, { id: 'B', nome: 'B', data: '2027-01-20' }];
const pianificati = [{ esameId: 'A', data: oggi, minuti: 180, tipo: 'studio' }, { esameId: 'B', data: oggi, minuti: 120, tipo: 'studio' }];
const pranzo = { data: oggi, daMin: h('12'), aMin: h('13'), tipo: 'impegno', titolo: 'Pranzo', margine: 0, viaggio: false };
const calcola = ({ ritardo, fatti = {}, occ = [pranzo], blocchi = pianificati } = {}) => giornata({
  oggi, occupazioni: occ, pianificati: blocchi, esami, fatti,
  opzioni: { perGiorno: ritardo ? { [oggi]: { ritardo } } : {} },
});
const orari = (g) => g.daFare.map((s) => [s.id, s.daMin, s.aMin]);
const tot = (g) => g.daFare.reduce((t, s) => t + s.minuti, 0);
const senzaSovrapposizioni = (g) => g.daFare.every((s, i, v) => i === 0 || s.daMin >= v[i - 1].aMin);

test('senza ritardo la giornata è quella di sempre', () => {
  const g = calcola();
  assert.deepEqual(orari(g).map((x) => x[1]), [h('13'), h('14:45'), h('16:45'), h('18')]);
});

test('avvio 30 minuti dopo: le sessioni slittano di 30 minuti, stesse durate, stesso ordine, stesse pause', () => {
  const base = calcola();
  const g = calcola({ ritardo: { da: h('13'), a: h('13:30') } });
  assert.deepEqual(g.daFare.map((s) => [s.id, s.daMin, s.aMin]), base.daFare.map((s) => [s.id, s.daMin + 30, s.aMin + 30]));
  assert.deepEqual(g.pause.map((p) => [p.daMin, p.aMin]), base.pause.map((p) => [p.daMin + 30, p.aMin + 30]));
  assert.equal(tot(g), tot(base));
});

test('la sessione già fatta resta dove è stata fatta, il resto slitta e le quantità non cambiano', () => {
  const blocco = `A|${oggi}|studio`;
  const fatti = { [idSessione(blocco, 0)]: { esameId: 'A', minuti: 90, data: oggi, daMin: h('13:30'), aMin: h('15') } };
  const g = calcola({ ritardo: { da: h('13'), a: h('13:30') }, fatti });
  const fatta = g.daFare.filter((s) => s.fatto);
  assert.deepEqual(fatta.map((s) => [s.id, s.daMin, s.aMin]), [[idSessione(blocco, 0), h('13:30'), h('15')]]);
  assert.deepEqual(g.daFare.filter((s) => !s.fatto).map((s) => s.daMin), [h('15:15'), h('17:15'), h('18:30')]);
  assert.equal(tot(g), 300);
  assert.equal(new Set(g.daFare.map((s) => s.id)).size, g.daFare.length);
  assert.ok(senzaSovrapposizioni(g));
});

test('se lo slittamento non entra nella giornata si riorganizza con l’algoritmo di sempre, senza perdere minuti né sovrapporre', () => {
  const occ = [pranzo, { data: oggi, daMin: h('16'), aMin: h('17'), tipo: 'impegno', titolo: 'Palestra', margine: 0, viaggio: false }];
  const g = calcola({ ritardo: { da: h('13'), a: h('13:30') }, occ });
  assert.ok(senzaSovrapposizioni(g));
  assert.ok(g.daFare.every((s) => s.aMin <= h('16') || s.daMin >= h('17')), 'mai dentro l’impegno');
  assert.ok(g.daFare.every((s) => s.daMin >= h('13:30')), 'niente nel passato rispetto all’avvio reale');
  assert.equal(tot(g) + g.avvisi.filter((a) => a.tipo === 'senza-spazio').length * 0, 300);
});

test('un ritardo troppo grande: ciò che non entra è dichiarato, non sparisce in silenzio', () => {
  const g = calcola({ ritardo: { da: h('13'), a: h('21') } });
  const fuori = g.avvisi.some((a) => a.tipo === 'senza-spazio');
  assert.ok(fuori || tot(g) === 300);
  assert.ok(senzaSovrapposizioni(g));
});

test('i recuperi restano nel piano di oggi e slittano con il resto', () => {
  const blocchi = [{ esameId: 'A', data: oggi, minuti: 60, tipo: 'recupero', daData: '2026-11-24' }, ...pianificati];
  const base = calcola({ blocchi });
  const g = calcola({ blocchi, ritardo: { da: h('13'), a: h('13:30') } });
  assert.equal(g.daFare.filter((s) => s.tipo === 'recupero').reduce((t, s) => t + s.minuti, 0), 60);
  assert.deepEqual(g.daFare.map((s) => [s.id, s.minuti]), base.daFare.map((s) => [s.id, s.minuti]));
  assert.equal(g.daFare[0].daMin, base.daFare[0].daMin + 30);
});

test('un pasto previsto e un impegno non si spostano: se lo slittamento li urta si riorganizza attorno', () => {
  const occ = [pranzo, { data: oggi, daMin: h('17'), aMin: h('17:30'), tipo: 'pasto', titolo: 'Merenda', margine: 0, viaggio: false, previsto: true }];
  const g = calcola({ ritardo: { da: h('13'), a: h('13:30') }, occ });
  assert.ok(g.daFare.every((s) => s.aMin <= h('17') || s.daMin >= h('17:30')));
  assert.equal(tot(g), 300);
});

test('il risultato è stabile: ricalcolare con gli stessi dati dà la stessa giornata', () => {
  const a = calcola({ ritardo: { da: h('13'), a: h('13:30') } });
  const b = calcola({ ritardo: { da: h('13'), a: h('13:30') } });
  assert.deepEqual(orari(a), orari(b));
});

test('un ritardo senza senso (negativo o zero) non cambia nulla', () => {
  const base = calcola();
  assert.deepEqual(orari(calcola({ ritardo: { da: h('13'), a: h('13') } })), orari(base));
  assert.deepEqual(orari(calcola({ ritardo: { da: h('13'), a: h('12:50') } })), orari(base));
});

import { registraRitardo } from '../src/core/giorno.js';
const aperte = [{ id: 'A#0', blocco: 'A', daMin: h('13'), fatto: false }, { id: 'B#0', blocco: 'B', daMin: h('16'), fatto: false }];

test('registraRitardo: avvio della prima sessione ≥ 5 minuti dopo il previsto', () => {
  assert.deepEqual(registraRitardo({}, aperte, 'A', h('13:30')), { ritardo: { da: h('13'), a: h('13:30') } });
});
test('registraRitardo: solo il primo ritardo della giornata, mai riscritto', () => {
  const g = { ritardo: { da: h('13'), a: h('13:30') } };
  assert.equal(registraRitardo(g, aperte, 'A', h('14')), g);
});
test('registraRitardo: sotto i 5 minuti, in anticipo o su una sessione non prima in elenco: niente', () => {
  assert.deepEqual(registraRitardo({}, aperte, 'A', h('13:04')), {});
  assert.deepEqual(registraRitardo({}, aperte, 'A', h('12:30')), {});
  assert.deepEqual(registraRitardo({}, aperte, 'B', h('16:30')), {});
  assert.deepEqual(registraRitardo({}, aperte, undefined, h('13:30')), {});
});
