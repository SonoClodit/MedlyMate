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
  assert.equal(t.titolo, 'È il momento di fare pausa');
});

test('cicli da 50: pausa a 50 minuti, non a 45', () => {
  const s = avvia({ id: 'a', ora: t0, attivita: {}, modo: 'cicli', ciclo: { studioMin: 50, pausaMin: 10 } });
  assert.equal(prossimaTappa(s, t0 + 5 * MIN).quando, t0 + 50 * MIN);
});

test('cicli: in pausa la tappa è la fine della pausa; tratto già finito, nessuna tappa', () => {
  const s = avvia({ id: 'a', ora: t0, attivita: {}, modo: 'cicli', ciclo: { studioMin: 45, pausaMin: 10 } });
  assert.equal(prossimaTappa(pausa(s, t0 + 5 * MIN), t0 + 6 * MIN).quando, t0 + 15 * MIN);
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

test('app chiusa: se lo studente corregge il tempo, la tappa si ricalcola alla ripresa', async () => {
  const { segno, rispondiAssenza, riprendi } = await import('../src/core/focus.js');
  // 60 min di anatomia, l'ultimo segno è a t0+30; lo studente riapre a t0+80 e dice che non studiava
  let s = avvia({ id: 'a', ora: t0, attivita: { esameId: 'ana', argomento: 'Anatomia', minuti: 60 }, modo: 'libero' });
  s = segno(s, t0 + 30 * MIN);
  s = rispondiAssenza(s, t0 + 80 * MIN, false);
  assert.equal(prossimaTappa(s, t0 + 80 * MIN), null); // in pausa: nessuna notifica prenotata
  s = riprendi(s, t0 + 80 * MIN);
  // fatti 30 min: ne mancano 30, la tappa scatta a t0+110
  assert.equal(prossimaTappa(s, t0 + 80 * MIN).quando, t0 + 110 * MIN);
});
