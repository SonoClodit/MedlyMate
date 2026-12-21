import { test } from 'node:test';
import assert from 'node:assert/strict';
import { avvia, pausa, riprendi, cambiaAttivita, prossimaTappa } from '../src/core/focus.js';

const MIN = 60_000;
const t0 = Date.UTC(2026, 11, 21, 9, 0);

test('obiettivo: la tappa è la fine del tempo previsto', () => {
  const s = avvia({ id: 'a', ora: t0, attivita: {}, modo: 'programmato', obiettivoMin: 50 });
  const t = prossimaTappa(s, t0 + 30 * MIN);
  assert.equal(t.quando, t0 + 50 * MIN);
  assert.equal(t.titolo, 'Obiettivo raggiunto');
});

test('obiettivo: senza obiettivo non c’è tappa', () => {
  const s = avvia({ id: 'a', ora: t0, attivita: {}, modo: 'libero' });
  assert.equal(prossimaTappa(s, t0 + 10 * MIN), null);
});

test('cicli da 45: pausa a 45 minuti esatti', () => {
  const s = avvia({ id: 'a', ora: t0, attivita: {}, modo: 'cicli', ciclo: { studioMin: 45, pausaMin: 10 } });
  const t = prossimaTappa(s, t0 + 10 * MIN);
  assert.equal(t.quando, t0 + 45 * MIN);
  assert.equal(t.titolo, 'È ora di fare pausa');
});

test('cicli da 50: pausa a 50 minuti, non a 45', () => {
  const s = avvia({ id: 'a', ora: t0, attivita: {}, modo: 'cicli', ciclo: { studioMin: 50, pausaMin: 10 } });
  assert.equal(prossimaTappa(s, t0 + 5 * MIN).quando, t0 + 50 * MIN);
});

test('cicli in pausa o tratto già finito: nessuna tappa futura', () => {
  const s = avvia({ id: 'a', ora: t0, attivita: {}, modo: 'cicli', ciclo: { studioMin: 45, pausaMin: 10 } });
  assert.equal(prossimaTappa(pausa(s, t0 + 5 * MIN), t0 + 6 * MIN), null);
  assert.equal(prossimaTappa(s, t0 + 46 * MIN), null);
});

test('libero: materia del programma con minuti pianificati, tappa alla fine', () => {
  const s = avvia({ id: 'a', ora: t0, attivita: { esameId: 'imm', argomento: 'Risposta', minuti: 60 }, modo: 'libero' });
  const t = prossimaTappa(s, t0 + 20 * MIN);
  assert.equal(t.quando, t0 + 60 * MIN);
  assert.equal(t.titolo, 'Tempo di studio completato');
});

test('libero: le pause non contano come studio', () => {
  let s = avvia({ id: 'a', ora: t0, attivita: { esameId: 'imm', argomento: 'Risposta', minuti: 60 }, modo: 'libero' });
  s = pausa(s, t0 + 20 * MIN);
  s = riprendi(s, t0 + 30 * MIN);
  // 20 min studiati, pausa di 10, 5 min di studio dopo la ripresa: fatti 25, ne mancano 35
  assert.equal(prossimaTappa(s, t0 + 35 * MIN).quando, t0 + 70 * MIN);
});

test('libero: tappa già raggiunta o materia senza piano: nessuna tappa', () => {
  const fatta = avvia({ id: 'a', ora: t0, attivita: { esameId: 'imm', argomento: 'R', minuti: 30 }, modo: 'libero' });
  assert.equal(prossimaTappa(fatta, t0 + 31 * MIN), null);
  const libera = avvia({ id: 'b', ora: t0, attivita: { argomento: 'Libero' }, modo: 'libero' });
  assert.equal(prossimaTappa(libera, t0 + 10 * MIN), null);
});

test('libero: cambiando materia la tappa segue la nuova materia', () => {
  let s = avvia({ id: 'a', ora: t0, attivita: { esameId: 'imm', argomento: 'R', minuti: 30 }, modo: 'libero' });
  s = cambiaAttivita(s, t0 + 10 * MIN, { esameId: 'fis', argomento: 'F', minuti: 40 });
  assert.equal(prossimaTappa(s, t0 + 10 * MIN).quando, t0 + 50 * MIN);
});
