// Contrasti del design system (design/sistema/tokens.css): testo ≥ 4,5:1, grafica ≥ 3:1, nei due temi.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../design/sistema/tokens.css', import.meta.url), 'utf8');

function blocco(selettore) {
  const i = css.indexOf(selettore + ' {');
  assert.ok(i >= 0, `manca il blocco ${selettore}`);
  const corpo = css.slice(i, css.indexOf('}', i));
  const valori = {};
  for (const m of corpo.matchAll(/--([a-z0-9-]+):\s*(#[0-9A-Fa-f]{6})/g)) valori[m[1]] = m[2];
  return valori;
}

const chiaro = blocco(':root');
const scuro = { ...chiaro, ...blocco(':root[data-theme="dark"]') };

function luminanza(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrasto(a, b) {
  const [x, y] = [luminanza(a), luminanza(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

const testi = [
  ['testo', 'fondo'], ['testo', 'superficie'], ['testo', 'superficie-2'],
  ['testo-2', 'fondo'], ['testo-2', 'superficie'],
  ['testo-3', 'fondo'], ['testo-3', 'superficie'], ['testo-3', 'superficie-2'],
  ['azione', 'fondo'], ['azione', 'superficie'], ['azione', 'superficie-2'],
  ['su-azione', 'azione'],
  ['recupero', 'fondo'], ['recupero', 'superficie'],
  ['lezione', 'fondo'], ['lezione', 'superficie'],
];
const grafica = [
  ['grafica', 'fondo'], ['grafica', 'superficie'], ['grafica', 'traccia'],
  ['sigillo', 'superficie'],
];

for (const [nome, tema] of [['chiaro', chiaro], ['scuro', scuro]]) {
  for (const [a, b] of testi) {
    test(`${nome}: testo ${a} su ${b} ≥ 4,5:1`, () => {
      const c = contrasto(tema[a], tema[b]);
      assert.ok(c >= 4.5, `${tema[a]} su ${tema[b]} = ${c.toFixed(2)}`);
    });
  }
  for (const [a, b] of grafica) {
    test(`${nome}: grafica ${a} su ${b} ≥ 3:1`, () => {
      const c = contrasto(tema[a], tema[b]);
      assert.ok(c >= 3, `${tema[a]} su ${tema[b]} = ${c.toFixed(2)}`);
    });
  }
}

test('Focus: testo, testo secondario e accento ≥ 4,5:1 su fondo e superfici', () => {
  for (const sfondo of ['focus-fondo', 'focus-superficie', 'focus-elevata']) {
    for (const t of ['focus-testo', 'focus-testo-2', 'focus-accento', 'focus-accento-2']) {
      const c = contrasto(chiaro[t], chiaro[sfondo]);
      assert.ok(c >= 4.5, `${t} su ${sfondo} = ${c.toFixed(2)}`);
    }
  }
  assert.ok(contrasto(chiaro['focus-fondo'], chiaro['focus-accento']) >= 4.5, 'testo scuro sul pulsante principale');
  assert.ok(contrasto(chiaro['focus-emerald'], chiaro['focus-fondo']) >= 3, 'grafica Emerald');
});

test('Emerald del PRD sul Warm White resta sotto 3:1 (motivo di --grafica)', () => {
  assert.ok(contrasto(chiaro.emerald, chiaro['warm-white']) < 3);
});

test('il tema automatico scuro ripete i valori del tema scuro', () => {
  const auto = css.slice(css.indexOf(':root[data-theme="auto"] {'));
  for (const chiave of ['fondo', 'superficie', 'testo', 'azione', 'grafica', 'traccia']) {
    assert.match(auto, new RegExp(`--${chiave}: ${scuro[chiave]}`), chiave);
  }
});
