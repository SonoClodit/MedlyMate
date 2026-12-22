// Gli anni di corso si scrivono in un solo modo.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { ordinaleAnno, nomeAnno } from '../src/core/testi.js';

const leggi = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');

test('anni di corso: cifra e segno ° (U+00B0) attaccati', () => {
  assert.deepEqual([1, 2, 3, 4, 5, 6].map(ordinaleAnno), ['1\u00B0', '2\u00B0', '3\u00B0', '4\u00B0', '5\u00B0', '6\u00B0']);
  assert.equal(nomeAnno(3), '3\u00B0 anno');
});

test('nessuna schermata compone da sé l’ordinale dell’anno', () => {
  const file = readdirSync(new URL('../app/src', import.meta.url), { recursive: true }).filter((f) => /\.jsx?$/.test(f));
  for (const f of file) {
    const testo = leggi(`app/src/${f}`);
    assert.doesNotMatch(testo, /(anno|annoP|\{a)\}°|>°</, f);
  }
});
