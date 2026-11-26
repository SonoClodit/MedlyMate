import { test } from 'node:test';
import assert from 'node:assert/strict';
import { statoAmico, presenzaDaSessione } from '../src/core/insieme.js';
import { punti } from '../src/core/traguardi.js';

const adesso = Date.parse('2026-11-26T10:30:00Z');

test('statoAmico: sta studiando da quanto, in pausa, o niente se il segno di vita è vecchio', () => {
  assert.deepEqual(statoAmico({ stato: 'studio', inizio: '2026-11-26T10:05:00Z' }, adesso), { inStudio: true, inPausa: false, daMin: 25, testo: 'Studia da 25 min' });
  assert.deepEqual(statoAmico({ stato: 'pausa', inizio: '2026-11-26T09:20:00Z' }, adesso), { inStudio: true, inPausa: true, daMin: 70, testo: 'In pausa · in Focus da 1 h 10' });
  assert.equal(statoAmico(null, adesso), null);
});

test('presenzaDaSessione: dalla sessione Focus aperta allo stato da mostrare agli amici', () => {
  const s = { stato: 'attiva', inizio: Date.parse('2026-11-26T10:00:00Z'), segmenti: [{ tipo: 'studio', da: 1, a: null }] };
  assert.deepEqual(presenzaDaSessione(s), { stato: 'studio', inizio: '2026-11-26T10:00:00.000Z' });
  assert.deepEqual(presenzaDaSessione({ ...s, stato: 'pausa' }), { stato: 'pausa', inizio: '2026-11-26T10:00:00.000Z' });
  assert.equal(presenzaDaSessione(null), null);
  assert.equal(presenzaDaSessione({ ...s, stato: 'finita' }), null);
});

test('punti: il bonus "studio insieme" calcolato dal database entra come voce a sé', () => {
  const senza = punti({});
  const con = punti({ bonusInsieme: 4 });
  assert.equal(con.totale, senza.totale + 4);
  assert.ok(con.voci.some((v) => v.voce === 'Studio insieme agli amici' && v.punti === 4));
  assert.ok(!senza.voci.some((v) => v.voce === 'Studio insieme agli amici'), 'la voce compare solo se c’è bonus');
});
