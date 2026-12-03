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
