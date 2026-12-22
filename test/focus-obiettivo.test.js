// Obiettivo raggiunto: il messaggio con «Termina» e «Continua comunque», poi stessa materia o un'altra.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { avvia, pausa, tempi, riepilogo, tappaRaggiunta, dialogoObiettivo, sceltaObiettivo } from '../src/core/focus.js';

const MIN = 60_000;
const T0 = Date.parse('2026-12-22T09:00:00Z');
const A = { esameId: 'ana', argomento: 'Studio', bloccoId: 'ana|2026-12-22|studio' };
const B = { esameId: 'fis', argomento: 'Sessione libera', bloccoId: null };
const sessione = () => ({ ...avvia({ id: 'o', ora: T0, attivita: A, modo: 'programmato', obiettivoMin: 50 }), ultimoSegno: T0 + 50 * MIN });
const perEsame = (s, ora) => Object.fromEntries(riepilogo(s, ora).perAttivita.map((a) => [a.esameId, a.minuti]));
const raggiunto = T0 + 50 * MIN;
const scelta = T0 + 52 * MIN;
const dopo = (s, ora) => ({ ...s, ultimoSegno: ora });

test('obiettivo raggiunto: messaggio con «Termina» principale e «Continua comunque» secondario', () => {
  assert.equal(tappaRaggiunta(sessione(), raggiunto).tipo, 'obiettivo');
  const d = dialogoObiettivo('raggiunto', 'Anatomia');
  assert.equal(d.titolo, 'Obiettivo raggiunto');
  assert.deepEqual([d.si.testo, d.no.testo], ['Termina', 'Continua comunque']);
  assert.deepEqual([d.si.scelta, d.no.scelta], ['termina', 'continua']);
});

test('«Continua comunque»: due scelte, con la stessa materia o cambiandola', () => {
  const d = dialogoObiettivo('continua', 'Anatomia');
  assert.deepEqual([d.si.testo, d.no.testo], ['Continua con Anatomia', 'Cambia materia']);
  assert.deepEqual([d.si.scelta, d.no.scelta], ['stessa', 'cambia']);
});

test('«Termina» chiude la sessione, con il tempo fino al tocco', () => {
  const s = sceltaObiettivo(sessione(), scelta, 'termina');
  assert.equal(s.stato, 'finita');
  assert.equal(s.fine, scelta);
  assert.equal(riepilogo(s).studioMin, 52);
});

test('«Continua con la stessa materia»: nessun cambio e l’avviso non torna', () => {
  const s = sceltaObiettivo(sessione(), scelta, 'stessa');
  assert.equal(s.stato, 'attiva');
  assert.equal(s.cambi, 0);
  assert.deepEqual(s.segmenti, sessione().segmenti);
  assert.equal(tappaRaggiunta(dopo(s, T0 + 60 * MIN), T0 + 60 * MIN), null);
});

test('«Cambia materia»: la nuova parte dal momento della scelta, senza minuti persi o doppi', () => {
  const s = sceltaObiettivo(sessione(), scelta, 'cambia', B);
  assert.equal(s.cambi, 1);
  assert.deepEqual(perEsame(s, T0 + 62 * MIN), { ana: 52, fis: 10 });
  assert.equal(tempi(s, T0 + 62 * MIN).studioMs, 62 * MIN);
  assert.equal(tappaRaggiunta(dopo(s, T0 + 62 * MIN), T0 + 62 * MIN), null);
});

test('«Cambia materia» scegliendo quella in corso: non è un cambio', () => {
  const s = sceltaObiettivo(sessione(), scelta, 'cambia', A);
  assert.equal(s.cambi, 0);
  assert.equal(s.segmenti.length, 1);
});

test('in pausa, «Continua con la stessa materia» riprende lo studio', () => {
  const s = sceltaObiettivo(pausa(sessione(), raggiunto), scelta, 'stessa');
  assert.equal(s.stato, 'attiva');
  assert.deepEqual(tempi(s, scelta), { studioMs: 50 * MIN, pausaMs: 2 * MIN, interruzioniMs: 0 });
});

test('il popup dell’app usa questo dialogo e il foglio di scelta della materia', () => {
  const t = readFileSync(new URL('../app/src/componenti/AvvisoTappa.jsx', import.meta.url), 'utf8');
  assert.match(t, /dialogoObiettivo\(/);
  assert.match(t, /f\.sceltaObiettivo\(/);
  assert.match(t, /<SceltaAttivita/);
});
