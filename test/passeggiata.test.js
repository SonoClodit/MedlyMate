import { test } from 'node:test';
import assert from 'node:assert/strict';
import { passo, metaCasuale, GIRO_MAX } from '../src/core/passeggiata.js';

const dentro = (p, r) => p.x > r.x0 && p.x < r.x1 && p.z > r.z0 && p.z < r.z1;
function cammina(p, meta, ostacoli, altri = [], secondi = 40, dt = 0.05) {
  const traccia = [];
  for (let t = 0; t < secondi; t += dt) { p = passo(p, meta, ostacoli, altri, dt); traccia.push(p); if (Math.hypot(p.x - meta.x, p.z - meta.z) < 0.3) break; }
  return { p, traccia };
}

test('di fronte a un muro lo aggira senza entrarci e arriva alla meta', () => {
  const muro = { x0: -3, x1: 3, z0: 0, z1: 0.6 };
  const { p, traccia } = cammina({ x: 0, z: -2, rot: 0 }, { x: 0, z: 3 }, [muro]);
  assert.ok(traccia.every((q) => !dentro(q, muro)));
  assert.ok(Math.hypot(p.x, p.z - 3) < 0.4, `arrivato a ${p.x.toFixed(2)}, ${p.z.toFixed(2)}`);
});

test('gira gradualmente: in un passo la direzione cambia al più GIRO_MAX * dt', () => {
  const muro = { x0: -1, x1: 1, z0: 0.5, z1: 1.5 };
  let p = { x: 0, z: -0.2, rot: 0 };
  for (let i = 0; i < 40; i++) { const q = passo(p, { x: 0, z: 4 }, [muro], [], 0.05); assert.ok(Math.abs(q.rot - p.rot) <= GIRO_MAX * 0.05 + 1e-9); p = q; }
});

test('più ostacoli: non ne attraversa nessuno', () => {
  const ost = [{ x0: -2, x1: -1, z0: 1, z1: 2 }, { x0: 1, x1: 2, z0: 1, z1: 2 }, { x0: -0.5, x1: 0.5, z0: 3, z1: 4 }];
  let seme = 7; const caso = () => (seme = (seme * 16807) % 2147483647) / 2147483647;
  const zona = { x0: -5, x1: 5, z0: -2, z1: 6 };
  let p = { x: 0, z: -1.5, rot: 0 };
  for (let k = 0; k < 12; k++) {
    const meta = metaCasuale(zona, ost, p, caso);
    assert.ok(meta);
    const r = cammina(p, meta, ost, [], 60);
    assert.ok(r.traccia.every((q) => ost.every((o) => !dentro(q, o))), `meta ${k}`);
    p = r.p;
  }
});

test('due persone una verso l’altra si superano senza sovrapporsi', () => {
  let a = { x: -3, z: 0, rot: Math.PI / 2 }, b = { x: 3, z: 0, rot: -Math.PI / 2 };
  let minimo = 9;
  for (let t = 0; t < 12; t += 0.05) {
    const na = passo(a, { x: 3, z: 0 }, [], [b], 0.05), nb = passo(b, { x: -3, z: 0 }, [], [a], 0.05);
    a = na; b = nb; minimo = Math.min(minimo, Math.hypot(a.x - b.x, a.z - b.z));
  }
  assert.ok(minimo > 0.35, `distanza minima ${minimo.toFixed(2)}`);
  assert.ok(a.x > 1.5 && b.x < -1.5, 'sono passate oltre');
});

test('la meta casuale non cade dentro un ostacolo', () => {
  const ost = [{ x0: -4, x1: 4, z0: -4, z1: 4 }];
  for (let i = 0; i < 50; i++) {
    const m = metaCasuale({ x0: -5, x1: 5, z0: -5, z1: 5 }, ost, null);
    if (m) assert.ok(!dentro(m, ost[0]));
  }
});
