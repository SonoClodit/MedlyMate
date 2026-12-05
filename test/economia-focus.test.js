// L'economia con i punti solo da Focus deve far completare il Policlinico a uno studente regolare, anche non costante,
// entro il sesto anno (taratura/economia.mjs, seme fisso). Criteri scelti il 03/12/2026 (taratura/ECONOMIA.md).
import test from 'node:test';
import assert from 'node:assert/strict';
import { PROFILI, simulaProfilo } from '../taratura/economia.mjs';

const N = 60;
const r = (nome, corso = 'medicina') => simulaProfilo(PROFILI[nome], {}, N, corso);

test('regolare non costante (9 h di Focus a settimana, 20% di settimane quasi vuote): Policlinico in meno di 4 anni anche nel caso peggiore', () => {
  const x = r('regolare discontinuo'); assert.ok(x.principali90 <= 4, `p90 ${x.principali90}`);
});
test('leggero (5 h a settimana): Policlinico entro 5 anni, quindi entro il sesto anno anche per chi comincia al secondo', () => {
  const x = r('leggero'); assert.ok(x.principali50 <= 5, `p50 ${x.principali50}`);
});
test('regolare discontinuo: anche tutto il catalogo (obiettivo aggiuntivo) entro il sesto anno', () => {
  const x = r('regolare discontinuo'); assert.ok(x.tutti90 <= 6, `p90 ${x.tutti90}`);
});
test('intenso (20 h a settimana): non finisce subito, il Policlinico richiede almeno circa un anno', () => {
  const x = r('intenso'); assert.ok(x.principali50 >= 0.9, `p50 ${x.principali50}`);
});
test('stessa simulazione per chi studia Odontoiatria: stessi criteri', () => {
  const x = simulaProfilo(PROFILI['regolare discontinuo'], {}, N, 'odontoiatria'); assert.ok(x.principali90 <= 4, `p90 ${x.principali90}`);
});
test('la simulazione è ripetibile (seme fisso)', () => {
  assert.deepEqual(r('leggero'), r('leggero'));
});

// ---- Aggiunte: doppio acquisto e coppie di sinergia ----
import { OSPEDALE_INIZIALE as OSP0 } from '../src/core/ospedale.js';
import { GIORNO as G0 } from '../src/core/costruzione.js';
import { contoOspedale as contoO, acquistaFocus as acquista0, coppieSinergia } from '../src/core/economia.js';

test('acquistaFocus ripetuto due volte sullo stesso reparto: il secondo dà errore e non cambia nulla', () => {
  const T0 = Date.parse('2026-12-10T00:00:00Z'), ad = T0 + 5 * G0;
  const c = (o) => contoO({ attivazione: T0, adesso: ad, ospedale: o, storici: 9000, puntiFocus: 100000, corso: 'medicina' });
  const uno = acquista0(OSP0, 'laboratorio', c(OSP0), ad, 'c1');
  assert.equal(uno.errore, null);
  const due = acquista0(uno.ospedale, 'laboratorio', c(uno.ospedale), ad, 'c2');
  assert.ok(due.errore);
  assert.equal(due.ospedale, uno.ospedale);
  assert.equal(c(due.ospedale).saldo, c(uno.ospedale).saldo);
});
test('coppieSinergia: ordinate, uniche, deterministiche e di sola lettura', () => {
  const T0 = Date.parse('2026-12-10T00:00:00Z'), ad = T0 + 5 * G0;
  const o = { ...OSP0, acquisti: ['laboratorio', 'medicina-generale', 'laboratorio-microbiologia'].map((id) => ({ id: `reparto:${id}`, tipo: 'reparto', voce: id, costo: 1, quando: '2026-11-01T10:00:00Z' })) };
  const copia = JSON.stringify(o);
  const x = coppieSinergia(o, ad);
  assert.deepEqual(x, coppieSinergia(o, ad));
  assert.equal(JSON.stringify(o), copia);
  assert.ok(x.every(([a, b]) => a < b));
  assert.deepEqual(x, [...x].sort((p, q) => (p[0] < q[0] ? -1 : p[0] > q[0] ? 1 : p[1] < q[1] ? -1 : p[1] > q[1] ? 1 : 0)));
  assert.equal(new Set(x.map((p) => p.join('|'))).size, x.length);
  assert.ok(x.length >= 1);
});
