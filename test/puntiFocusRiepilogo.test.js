// I MedlyPoints mostrati nel riepilogo di Focus (app/src/schermate/focus/Riepilogo.jsx) usano le stesse costanti di punti().
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { punti, PUNTI, FOCUS_MINIMO_MIN } from '../src/core/traguardi.js';

const voci = (min) => punti({ sessioni: [{ studioMin: min, giorno: '2026-11-25' }] }).voci ?? punti({ sessioni: [{ studioMin: min, giorno: '2026-11-25' }] }).dettaglio;
const focusPunti = (min) => voci(min).filter((v) => v.voce.startsWith('Sessioni Focus')).reduce((t, v) => t + v.punti, 0);

test('sotto i minuti minimi la sessione non dà punti Focus', () => assert.equal(focusPunti(FOCUS_MINIMO_MIN - 1), 0));
test('da 10 minuti: PUNTI.focus', () => assert.equal(focusPunti(FOCUS_MINIMO_MIN), PUNTI.focus));
test('da 90 minuti: PUNTI.focus + PUNTI.focusProfondo', () => assert.equal(focusPunti(90), PUNTI.focus + PUNTI.focusProfondo));
