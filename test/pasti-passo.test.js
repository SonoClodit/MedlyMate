// Spostamento graduale dell'orario previsto dei pasti (09/12/2026, richiesta dello studente).
// L'orario dichiarato è il punto di partenza. Se le registrazioni reali sono affidabili (modello affidabile) e lo
// scarto è sotto il passo, l'orario previsto si sposta da solo di al massimo PASSO_PASTI_MIN al giorno verso quello
// reale. Uno scarto di CAMBIO_DRASTICO_MIN o più non si sposta da solo: diventa una domanda allo studente.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  passoPasti, cambioDrastico, accettaCambio, rifiutaCambio, pastiDelGiorno, cambiaAbituale,
  PASSO_PASTI_MIN, CAMBIO_DRASTICO_MIN,
} from '../src/core/abitudini.js';
import { addDays } from '../src/core/dates.js';

const h = (hh, mm = 0) => hh * 60 + mm;
const OGGI = '2026-12-09';
const BASE = { pranzo: { daMin: h(12), aMin: h(12, 45) }, cena: { daMin: h(20), aMin: h(20, 45) } };
const fmt = (m) => (m == null ? 'nessuno' : `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`);

// Registrazioni di pranzo su `giorni` giorni consecutivi che finiscono a `fine` (incluso), tutte alle `daMin`.
function giorniConsecutivi(n, daMin, fine = OGGI) {
  return Array.from({ length: n }, (_, i) => {
    const data = addDays(fine, -(n - 1 - i));
    return { id: data, data, daMin, aMin: daMin + 45 };
  });
}
const imp = (storico, extra = {}) => ({ corso: 'medicina', anno: 1, pastiAbituali: BASE, pastiStorico: { pranzo: storico, cena: [] }, perGiorno: {}, ...extra });

test('costanti: passo di 15 minuti, cambio drastico da 60', () => {
  assert.equal(PASSO_PASTI_MIN, 15);
  assert.equal(CAMBIO_DRASTICO_MIN, 60);
});

test('senza registrazioni il passo non muove nulla e il pranzo resta alla base', () => {
  const i = imp([]);
  assert.deepEqual(passoPasti(i, OGGI), {});
  assert.equal(fmt(pastiDelGiorno(i, OGGI, OGGI).find((p) => p.fascia === 'pranzo').daMin), '12:00');
});

test('scarto di 30 minuti: il primo giorno affidabile si sposta di 15 minuti, poi di altri 15', () => {
  const storico = giorniConsecutivi(7, h(12, 30));
  const primo = passoPasti(imp(storico), OGGI);
  assert.equal(fmt(primo.pranzo.daMin), '12:15');
  // il giorno dopo, con le stesse registrazioni, il passo continua verso 12:30
  const dopo = passoPasti(imp(storico, { pastiMobili: primo }), addDays(OGGI, 1));
  assert.equal(fmt(dopo.pranzo.daMin), '12:30');
  // a 12:30 il passo è fermo: nessun ulteriore movimento
  const fermo = passoPasti(imp(storico, { pastiMobili: dopo }), addDays(OGGI, 2));
  assert.equal(fmt(fermo.pranzo.daMin), '12:30');
});

test('stesso giorno: chiamare il passo due volte non sposta di due passi', () => {
  const storico = giorniConsecutivi(7, h(12, 30));
  const primo = passoPasti(imp(storico), OGGI);
  const due = passoPasti(imp(storico, { pastiMobili: primo }), OGGI);
  assert.equal(fmt(due.pranzo.daMin), '12:15');
});

test('scarto di 60 minuti o più: nessun movimento automatico, il caso va alla domanda', () => {
  const storico = giorniConsecutivi(7, h(13));
  const i = imp(storico);
  assert.equal(passoPasti(i, OGGI).pranzo, undefined);
  const d = cambioDrastico(i, OGGI);
  assert.equal(fmt(d.pranzo.daMin), '13:00');
  assert.equal(d.pranzo.di, 60);
});

test('registrazioni non affidabili (poche) non spostano e non chiedono', () => {
  const i = imp(giorniConsecutivi(3, h(12, 30)));
  assert.equal(passoPasti(i, OGGI).pranzo, undefined);
  assert.equal(cambioDrastico(i, OGGI), null);
});

test('accettare il cambio porta la base e il passo sull’orario reale', () => {
  const storico = giorniConsecutivi(7, h(13));
  const i = imp(storico);
  const dopo = accettaCambio(i, 'pranzo', { daMin: h(13), aMin: h(13, 45) }, OGGI);
  assert.equal(fmt(dopo.pastiAbituali.pranzo.daMin), '13:00');
  assert.equal(fmt(dopo.pastiMobili.pranzo.daMin), '13:00');
  assert.equal(cambioDrastico({ ...i, ...dopo }, OGGI), null);
});

test('rifiutare il cambio lo tiene fermo finché l’orario reale non si sposta di 15 minuti', () => {
  const i = imp(giorniConsecutivi(7, h(13)));
  const no = rifiutaCambio(i, 'pranzo', h(13), OGGI);
  assert.equal(cambioDrastico({ ...i, ...no }, OGGI), null);
  const spostato = imp(giorniConsecutivi(7, h(13, 20)), no);
  assert.ok(cambioDrastico(spostato, OGGI), 'orario reale spostato di 20 minuti: la domanda torna');
});

test('cambio dal Profilo: il passo riparte dal nuovo orario dichiarato', () => {
  const i = imp(giorniConsecutivi(7, h(12, 30)), { pastiMobili: { pranzo: { daMin: h(12, 15), aMin: h(13), dal: OGGI } } });
  const c = cambiaAbituale(i, 'pranzo', { daMin: h(12, 30), aMin: h(13, 15) }, OGGI);
  assert.equal(fmt(c.pastiMobili.pranzo.daMin), '12:30');
});

test('la previsione del giorno usa l’orario spostato, non la base', () => {
  const i = imp(giorniConsecutivi(7, h(12, 30)), { pastiMobili: { pranzo: { daMin: h(12, 15), aMin: h(13), dal: OGGI } } });
  assert.equal(fmt(pastiDelGiorno(i, OGGI, OGGI).find((p) => p.fascia === 'pranzo').daMin), '12:15');
});

test('senza configurazione iniziale il pranzo predefinito (13:00) è previsto nel piano', () => {
  const senza = { corso: 'medicina', anno: 1, perGiorno: {}, pastiStorico: { pranzo: [], cena: [] } };
  const p = pastiDelGiorno(senza, OGGI, OGGI).find((x) => x.fascia === 'pranzo');
  assert.equal(fmt(p?.daMin), '13:00');
  assert.equal(p?.origine, 'previsto');
});
