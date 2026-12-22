import { test } from 'node:test';
import assert from 'node:assert/strict';
import { avvia, pausa, riprendi, cambiaAttivita, studioCorrenteMs, fattiDaSessione, termina } from '../src/core/focus.js';

const MIN = 60_000;
const T0 = Date.parse('2026-12-22T09:00:00Z');
const A = { esameId: 'IMMUNOLOGIA', argomento: 'Risposta adattativa', bloccoId: 'IMMUNOLOGIA|2026-12-22|studio' };
const B = { esameId: 'MICROBIOLOGIA', argomento: 'Batteri', bloccoId: 'MICROBIOLOGIA|2026-12-22|studio' };

test('cambio di materia: la materia lasciata viene chiusa con i suoi minuti e il cronometro riparte', () => {
  const s = cambiaAttivita(avvia({ id: 's', ora: T0, attivita: A }), T0 + 10 * MIN, B);
  assert.equal(s.chiuse.length, 1);
  assert.equal(s.chiuse[0].esameId, 'IMMUNOLOGIA');
  assert.equal(s.chiuse[0].minuti, 10);
  assert.equal(s.inizioMateria, T0 + 10 * MIN);
  assert.equal(studioCorrenteMs(s, T0 + 14 * MIN), 4 * MIN, 'il cronometro conta solo la nuova materia');
});

test('cambio da pausa: la materia lasciata si chiude quando lo studente riprende con quella nuova', () => {
  let s = avvia({ id: 's', ora: T0, attivita: A });
  s = pausa(s, T0 + 8 * MIN);
  s = cambiaAttivita(s, T0 + 9 * MIN, B);
  assert.equal((s.chiuse ?? []).length, 0, 'in pausa la materia resta in attesa, nessuna chiusura ancora');
  s = riprendi(s, T0 + 12 * MIN);
  assert.equal(s.chiuse.length, 1);
  assert.equal(s.chiuse[0].esameId, 'IMMUNOLOGIA');
  assert.equal(s.chiuse[0].minuti, 8, 'la pausa non conta');
  assert.equal(studioCorrenteMs(s, T0 + 13 * MIN), 1 * MIN);
});

test('a fine sessione non si conta due volte la materia già chiusa al cambio', () => {
  let s = cambiaAttivita(avvia({ id: 's', ora: T0, attivita: A }), T0 + 10 * MIN, B);
  s = termina(s, T0 + 25 * MIN);
  const f = fattiDaSessione({ sessione: s, oggi: '2026-12-22' });
  const minuti = Object.values(f).filter((x) => x.esameId === 'IMMUNOLOGIA').reduce((t, x) => t + x.minuti, 0);
  assert.equal(minuti, 0, 'Immunologia è già nei fatti, non va riscritta');
  const micro = Object.values(f).filter((x) => x.esameId === 'MICROBIOLOGIA').reduce((t, x) => t + x.minuti, 0);
  assert.equal(micro, 15);
});

test('sessione senza cambi: tutto come prima, nessuna chiusura', () => {
  const s = termina(avvia({ id: 's', ora: T0, attivita: A }), T0 + 30 * MIN);
  assert.equal(s.chiuse, undefined);
  const f = fattiDaSessione({ sessione: s, oggi: '2026-12-22' });
  assert.equal(Object.values(f).reduce((t, x) => t + x.minuti, 0), 30);
});
