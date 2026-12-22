// La barra in alto è opaca in ogni stato.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const leggi = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');

test('la barra in alto ha un fondo opaco, senza vetro', () => {
  const intestazione = leggi('app/src/componenti/Guscio.jsx').match(/<header className="([^"]*)"/)[1].split(' ');
  assert.ok(intestazione.includes('barra-alta'));
  assert.ok(!intestazione.includes('vetro'));
  // lo stesso colore di prima (--vetro sopra --fondo), ma senza niente che traspaia
  assert.match(leggi('app/src/stile.css'), /\.barra-alta \{ background: linear-gradient\(var\(--vetro\), var\(--vetro\)\), var\(--fondo\); \}/);
});
