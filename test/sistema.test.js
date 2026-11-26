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
  ['marchio', 'fondo'], ['marchio', 'superficie'],
  // campi: il testo e il segnaposto si leggono sul fondo del campo
  ['testo', 'campo'], ['testo-3', 'campo'],
];
const grafica = [
  ['grafica', 'fondo'], ['grafica', 'superficie'], ['grafica', 'traccia'],
  ['sigillo', 'superficie'],
  // colori delle attività nelle barre del giorno: si vedono sul fondo della barra e sulle schede
  ['lezione', 'superficie'], ['lezione', 'traccia'], ['impegno', 'superficie'], ['impegno', 'traccia'],
  ['recupero', 'traccia'], ['da-fare', 'superficie'],
  // il bordo dei campi si vede sul campo e sulla scheda: si capisce dove toccare (WCAG 1.4.11)
  ['bordo-campo', 'campo'], ['bordo-campo', 'superficie'],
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
  for (const sfondo of ['focus-fondo', 'focus-superficie', 'focus-elevata']) {
    assert.ok(contrasto(chiaro['focus-bordo-campo'], chiaro[sfondo]) >= 3, `bordo dei campi di Focus su ${sfondo}`);
  }
});

test('Emerald del PRD sul Warm White resta sotto 3:1 (motivo di --grafica)', () => {
  assert.ok(contrasto(chiaro.emerald, chiaro['warm-white']) < 3);
});

// le attività devono distinguersi tra loro a colpo d'occhio, non solo dal fondo
const lab = (h) => { let [r, g, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v > 0.04045 ? ((v + 0.055) / 1.055) ** 2.4 : v / 12.92));
  let x = (r * 0.4124 + g * 0.3576 + b * 0.1805) / 0.95047, y = r * 0.2126 + g * 0.7152 + b * 0.0722, z = (r * 0.0193 + g * 0.1192 + b * 0.9505) / 1.08883;
  const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116); [x, y, z] = [f(x), f(y), f(z)]; return [116 * y - 16, 500 * (x - y), 200 * (y - z)]; };
const dE = (a, b) => { const [p, q] = [lab(a), lab(b)]; return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); };
for (const [nome, tema] of [['chiaro', chiaro], ['scuro', scuro]]) {
  test(`${nome}: lezioni, impegni, studio e recupero ben distinti tra loro (ΔE ≥ 25)`, () => {
    const c = ['lezione', 'impegno', 'grafica', 'recupero'];
    for (let i = 0; i < c.length; i++) for (let j = i + 1; j < c.length; j++) {
      assert.ok(dE(tema[c[i]], tema[c[j]]) >= 25, `${c[i]} e ${c[j]}: ΔE ${dE(tema[c[i]], tema[c[j]]).toFixed(1)}`);
    }
  });
}

test('il tema automatico scuro ripete i valori del tema scuro', () => {
  const auto = css.slice(css.indexOf(':root[data-theme="auto"] {'));
  for (const chiave of ['fondo', 'superficie', 'testo', 'azione', 'grafica', 'traccia']) {
    assert.match(auto, new RegExp(`--${chiave}: ${scuro[chiave]}`), chiave);
  }
});
