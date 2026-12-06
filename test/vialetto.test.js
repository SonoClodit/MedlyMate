import { test } from 'node:test';
import assert from 'node:assert/strict';
import { raggioVialetto, fuoriDaiRettangoli } from '../src/core/vialetto.js';

// Gli edifici del corpo come in parti() di app/src/ospedale3d/scena.js (stadio da cui compaiono)
const EDIFICI = [
  [0, { x: 0, z: 0, w: 4, d: 3 }], [1, { x: -3.6, z: 0.4, w: 3, d: 2.4 }], [2, { x: 3.6, z: 0.4, w: 3, d: 2.4 }],
  [3, { x: 0, z: 2.6, w: 2.4, d: 1.4 }], [4, { x: -1.2, z: -2.6, w: 2.2, d: 2 }], [5, { x: 2.6, z: -2.8, w: 2.6, d: 1.8 }],
];
const corpo = (stadio) => EDIFICI.filter(([da]) => da <= stadio).map(([, e]) => e);

test('il percorso sta fuori da ogni angolo degli edifici, a ogni stadio e senza reparti', () => {
  for (let stadio = 0; stadio <= 5; stadio++) {
    const ed = corpo(stadio);
    const r = raggioVialetto(ed);
    for (const e of ed) for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      assert.ok(Math.hypot(e.x + sx * e.w / 2, e.z + sz * e.d / 2) < r, `stadio ${stadio}`);
    }
  }
});

test('sta fuori anche dai padiglioni: i più esterni, con la loro sporgenza, restano dentro il raggio', () => {
  const anelli = [7, 9.6, 12.2];
  anelli.forEach((raggio, k) => {
    const pad = Array.from({ length: 8 }, (_, i) => ({ x: Math.sin(i) * raggio, z: Math.cos(i) * raggio }));
    const r = raggioVialetto(corpo(5), pad);
    for (const p of pad) assert.ok(Math.hypot(p.x, p.z) + 1.45 < r, `anello ${k}`);
  });
});

test('un punto dentro un ostacolo esce dal lato più vicino, uno fuori non si muove', () => {
  const r = [{ x0: 0, x1: 2, z0: 0, z1: 2 }];
  assert.deepEqual(fuoriDaiRettangoli(1.9, 1, r, 0), { x: 2, z: 1 });
  assert.deepEqual(fuoriDaiRettangoli(3, 3, r), { x: 3, z: 3 });
});
