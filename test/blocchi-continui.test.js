// Lo studio lungo si conta a minuti netti: le pause le decide lo studente in Focus.
import test from 'node:test';
import assert from 'node:assert/strict';
import { minutiFatti } from '../src/core/oggi.js';
import { avvia, pausa, riprendi, termina, fattiDaSessione } from '../src/core/focus.js';

const MIN = 60_000;

test('Focus: 4 ore lorde con 45 minuti di pausa valgono 3 ore e 15 minuti netti sul blocco e sull’esame', () => {
  const bloccoId = 'ANATOMIA|2026-12-07|studio';
  const att = { esameId: 'ANATOMIA', argomento: 'Arti', bloccoId };
  const T0 = Date.parse('2026-12-07T08:00:00Z');
  let s = avvia({ id: 'f1', ora: T0, attivita: att, modo: 'programmato', obiettivoMin: 240 });
  s = pausa(s, T0 + 100 * MIN);
  s = riprendi(s, T0 + 145 * MIN); // 45 minuti di pausa, decisi dallo studente
  s = termina(s, T0 + 240 * MIN);  // 240 lordi: 100 + 95 = 195 netti
  const f = fattiDaSessione({ sessione: s, oggi: '2026-12-07', completati: [bloccoId] });
  // i 195 netti restano legati al blocco; il blocco si chiude per oggi con una voce a 0 minuti
  assert.equal(minutiFatti(f, bloccoId), 195);
  assert.deepEqual(f[bloccoId], { esameId: 'ANATOMIA', minuti: 0, data: '2026-12-07', chiuso: true });
});
