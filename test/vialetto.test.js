import { test } from 'node:test';
import assert from 'node:assert/strict';
import { raggioVialetto } from '../src/core/vialetto.js';

// Gli edifici del corpo come in parti() di app/src/ospedale3d/scena.js (stadio da cui compaiono)
const EDIFICI = [
  [0, { x: 0, z: 0, w: 4, d: 3 }], [1, { x: -3.6, z: 0.4, w: 3, d: 2.4 }], [2, { x: 3.6, z: 0.4, w: 3, d: 2.4 }],
  [3, { x: 0, z: 2.6, w: 2.4, d: 1.4 }], [4, { x: -1.2, z: -2.6, w: 2.2, d: 2 }], [5, { x: 2.6, z: -2.8, w: 2.6, d: 1.8 }],
];

test('il vialetto sta fuori da ogni angolo degli edifici, a ogni stadio e senza reparti', () => {
  for (let stadio = 0; stadio <= 5; stadio++) {
    const ed = EDIFICI.filter(([da]) => da <= stadio).map(([, e]) => e);
    const r = raggioVialetto(ed);
    for (const e of ed) for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      assert.ok(Math.hypot(e.x + sx * e.w / 2, e.z + sz * e.d / 2) < r, `stadio ${stadio}`);
    }
  }
});

test('non scende sotto l’anello dei padiglioni', () => {
  assert.equal(raggioVialetto([{ x: 0, z: 0, w: 4, d: 3 }], 5.65), 5.65);
});
