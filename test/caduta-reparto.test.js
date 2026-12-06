import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cadutaReparto, polvereReparto, CADUTA_MS, TOTALE_MS, ALTEZZA, THUD, INCLINAZIONE } from '../src/core/cadutaReparto.js';

test('caduta: parte in quota inclinato e atterra a terra dritto, con accelerazione di gravità', () => {
  const a = cadutaReparto(0);
  assert.equal(a.y, ALTEZZA);
  assert.ok(Math.abs(a.rotZ - INCLINAZIONE) < 1e-9);
  assert.deepEqual(a.scala, [1, 1, 1]);
  const metà = cadutaReparto(CADUTA_MS / 2);
  assert.ok(metà.y > ALTEZZA * 0.7, 'a metà tempo è ancora alto: la discesa accelera (easeInQuad)');
  const quasi = cadutaReparto(CADUTA_MS - 1);
  assert.ok(quasi.y < 0.2 && quasi.rotZ < 0.005, 'poco prima di toccare terra è dritto e basso');
  for (let t = 0; t < CADUTA_MS; t += 16) assert.ok(cadutaReparto(t).y >= cadutaReparto(t + 16).y, 'sempre in discesa');
});

test('ombra a terra: larga e leggera in quota, stretta e scura all’impatto, poi sparisce', () => {
  const alto = cadutaReparto(0).ombra, basso = cadutaReparto(CADUTA_MS - 1).ombra;
  assert.ok(Math.abs(alto.opacita - 0.1) < 1e-9 && alto.raggio > basso.raggio);
  assert.ok(basso.opacita > 0.34 && basso.opacita <= 0.35);
  assert.equal(cadutaReparto(CADUTA_MS + 150).ombra.opacita, 0);
});

test('impatto: schiacciata a 1,16 / 0,74 in 85 ms, poi rimbalzo a 0,95 / 1,09 con micro-rimbalzo e assestamento', () => {
  const s = cadutaReparto(CADUTA_MS + 85).scala;
  assert.ok(Math.abs(s[0] - 1.16) < 0.01 && Math.abs(s[1] - 0.74) < 0.01 && s[0] === s[2]);
  let massimo = 0, yMax = 0;
  for (let t = CADUTA_MS; t < TOTALE_MS; t++) { const c = cadutaReparto(t); massimo = Math.max(massimo, c.scala[1]); yMax = Math.max(yMax, c.y); }
  assert.ok(massimo > 1.07 && massimo < 1.11, `rimbalzo verso l’alto: ${massimo}`);
  assert.ok(yMax > 0.13 && yMax <= 0.15 + 1e-9, 'micro-rimbalzo di 0,15');
  const fine = cadutaReparto(TOTALE_MS);
  assert.deepEqual(fine.scala, [1, 1, 1]); assert.equal(fine.y, 0); assert.equal(fine.fine, true);
  const quasiFine = cadutaReparto(TOTALE_MS - 1).scala;
  assert.ok(quasiFine.every((x) => Math.abs(x - 1) < 0.005), 'si chiude senza scatti');
});

test('rinculo della scena: 0,08 all’impatto che rientra in 180 ms; nessuno prima', () => {
  assert.equal(cadutaReparto(CADUTA_MS - 1).thud, 0);
  assert.ok(Math.abs(cadutaReparto(CADUTA_MS).thud + THUD) < 1e-9);
  assert.equal(cadutaReparto(CADUTA_MS + 180).thud, 0);
});

test('polvere: si allarga verso l’esterno mentre rimpicciolisce e svanisce in 350 ms', () => {
  const a = polvereReparto(0), b = polvereReparto(175), c = polvereReparto(350);
  assert.ok(a.scala === 1 && a.fuori === 0 && a.opacita > 0.8);
  assert.ok(b.fuori > a.fuori && b.scala < a.scala && b.opacita < a.opacita);
  assert.ok(c.fine && c.scala === 0 && c.opacita === 0);
});
