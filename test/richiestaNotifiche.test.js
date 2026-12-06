import { test } from 'node:test';
import assert from 'node:assert/strict';
import { daChiedereNotifiche, dopoNonOra, GIORNI_NON_ORA } from '../src/core/richiestaNotifiche.js';

const base = { configurato: true, conAppelli: true, stato: 'da-attivare', inFocus: false, oggi: '2026-12-01', nonOraFinoA: null };

test('si chiede solo a chi ha configurato, ha almeno un appello scelto e non le ha attive', () => {
  assert.equal(daChiedereNotifiche(base), true);
  assert.equal(daChiedereNotifiche({ ...base, configurato: false }), false);
  assert.equal(daChiedereNotifiche({ ...base, conAppelli: false }), false, 'senza appelli non c’è ancora nulla da annunciare');
  assert.equal(daChiedereNotifiche({ ...base, stato: 'attive' }), false);
  assert.equal(daChiedereNotifiche({ ...base, stato: 'non-supportate' }), false);
  assert.equal(daChiedereNotifiche({ ...base, stato: null }), false, 'stato ancora da leggere');
  assert.equal(daChiedereNotifiche({ ...base, inFocus: true }), false);
});

test('chi non può attivarle ora (iPhone dal browser, permesso negato) viene comunque avvisato', () => {
  assert.equal(daChiedereNotifiche({ ...base, stato: 'aggiungi-home' }), true);
  assert.equal(daChiedereNotifiche({ ...base, stato: 'negate' }), true);
});

test('"Non ora" rimanda di 3 giorni la prima volta e di 7 le volte dopo', () => {
  assert.deepEqual(GIORNI_NON_ORA, [3, 7]);
  const uno = dopoNonOra({ oggi: '2026-12-01', volte: 0 });
  assert.deepEqual(uno, { nonOraFinoA: '2026-12-04', volte: 1 });
  const due = dopoNonOra({ oggi: '2026-12-04', volte: 1 });
  assert.deepEqual(due, { nonOraFinoA: '2026-12-11', volte: 2 });
  assert.equal(dopoNonOra({ oggi: '2026-12-11', volte: 9 }).nonOraFinoA, '2026-12-18', 'dopo la seconda resta 7');
});

test('durante il rinvio non si chiede; arrivata la data si richiede', () => {
  assert.equal(daChiedereNotifiche({ ...base, nonOraFinoA: '2026-12-04' }), false);
  assert.equal(daChiedereNotifiche({ ...base, oggi: '2026-12-03', nonOraFinoA: '2026-12-04' }), false);
  assert.equal(daChiedereNotifiche({ ...base, oggi: '2026-12-04', nonOraFinoA: '2026-12-04' }), true);
});

test('"Continua senza notifiche" non si richiede più, anche con appelli e permesso da dare', () => {
  assert.equal(daChiedereNotifiche({ ...base, senzaNotifiche: true }), false);
  assert.equal(daChiedereNotifiche({ ...base, senzaNotifiche: true, stato: 'negate' }), false);
});
