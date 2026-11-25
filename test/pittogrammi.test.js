import { test } from 'node:test';
import assert from 'node:assert/strict';
import { REPARTI } from '../src/core/ospedale.js';
import { PITTOGRAMMI, inchiostro } from '../app/src/componenti/pittogrammi.js';

test('ogni reparto ha il suo pittogramma, tutti diversi', () => {
  for (const r of REPARTI) assert.ok(PITTOGRAMMI[r.id], `manca il pittogramma di ${r.id}`);
  const d = Object.values(PITTOGRAMMI);
  assert.equal(new Set(d).size, d.length);
});

test('il pittogramma si legge sul colore del reparto (≥ 3:1)', () => {
  const lum = (h) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const c = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  for (const r of REPARTI) assert.ok(c(inchiostro(r.colore), r.colore) >= 3, `${r.id}: ${inchiostro(r.colore)} su ${r.colore}`);
});
