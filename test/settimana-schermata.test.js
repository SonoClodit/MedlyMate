// Settimana (C-4): una barra per materia con la stessa scala di ore; orari solo per lezioni e impegni.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const sorgente = readFileSync(new URL('../app/src/schermate/Settimana.jsx', import.meta.url), 'utf8');

test('niente orari nello studio, niente recuperi', () => {
  assert.doesNotMatch(sorgente, /daFare|recupero|recuperoMin|inizioMin|fineMin/i);
  assert.equal([...sorgente.matchAll(/orario\(/g)].length, 2); // inizio e fine di lezioni e impegni
  assert.match(sorgente, /d\.avanzamento/);
});
