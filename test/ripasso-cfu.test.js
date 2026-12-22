// Studio che comincia subito (e, più sotto, ripasso finale in base ai CFU). Riferimento: i 400 piani di quote.test.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { costruisciPiano } from '../src/core/piano.js';
import { addDays } from '../src/core/dates.js';

const RIF = JSON.parse(readFileSync(new URL('./riferimento/piani400.json', import.meta.url)));
const oggi = RIF.oggi;
const casi = RIF.piani.map((p) => {
  const vuoti = new Set(p.giorniVuoti.map((g) => addDays(oggi, g)));
  const liberi = (d) => (vuoti.has(d) ? 0 : p.oreGiorno * 60);
  const esami = p.esami.map((e, i) => ({ id: `E${i}`, tipo: 'misto', cfu: e.cfu, fabbisognoMin: e.ore * 60, data: addDays(oggi, e.giorni) }));
  return { perse: p.perseMin, liberi, esami, piano: costruisciPiano({ esami, oggi, liberi }) };
});

test('6 esami, 225 h, 6 h libere al giorno: oggi non è vuoto e nessuna ora persa', () => {
  const esami = [[3, 17, 24], [5, 54, 46], [9, 45, 43], [4, 48, 20], [12, 26, 30], [4, 35, 49]]
    .map(([cfu, ore, giorni], i) => ({ id: `E${i}`, tipo: 'misto', cfu, fabbisognoMin: ore * 60, data: addDays(oggi, giorni) }));
  const p = costruisciPiano({ esami, oggi, liberi: () => 360 });
  assert.deepEqual(p.rischi, []);
  assert.ok(p.blocchi.some((b) => b.tipo === 'studio' && b.data === oggi), 'oggi vuoto');
});

test('nei piani senza ore perse lo studio comincia oggi, se oggi c’è tempo', () => {
  for (const [i, { perse, liberi, piano }] of casi.entries()) {
    if (perse || liberi(oggi) < 60) continue;
    assert.ok(piano.blocchi.some((b) => b.tipo === 'studio' && b.data === oggi), `piano ${i}: oggi vuoto`);
  }
});
