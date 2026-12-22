// Il richiamo è un allenamento, non studio: fuori da Andamento e dal riepilogo della settimana.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { settimane, ultimiGiorni, perEsame, fasceFocus, riassunto } from '../src/core/statistiche.js';
import { riepilogoSettimana } from '../src/core/riepilogo.js';

const oggi = '2026-11-26';
const dal = '2026-11-23';
const fatti = {
  'A|2026-11-23|studio#0': { esameId: 'A', minuti: 60, data: '2026-11-23' },
  'B|2026-11-24|richiamo#0': { esameId: 'B', minuti: 30, data: '2026-11-24' },
  'B|focus|r|0': { esameId: 'B', minuti: 30, data: '2026-11-25', bloccoId: 'B|2026-11-25|richiamo#0' },
  'B|2026-11-17|richiamo#0': { esameId: 'B', minuti: 30, data: '2026-11-17' },
};
const richiamo = { esameId: 'B', bloccoId: 'B|2026-11-25|richiamo#0', minuti: 30 };
const sessioni = [
  // solo richiamo, di sera
  { id: 'r', data: '2026-11-25', inizio: new Date(2026, 10, 25, 20).getTime(), studioMin: 30, perAttivita: [richiamo] },
  // studio e poi richiamo nella stessa sessione, di mattina
  { id: 'm', data: '2026-11-23', inizio: new Date(2026, 10, 23, 9).getTime(), studioMin: 90, perAttivita: [{ esameId: 'A', bloccoId: 'A|2026-11-23|studio#0', minuti: 60 }, richiamo] },
];

test('Andamento: il richiamo non entra in ore, giorni, calendario, esami e fasce', () => {
  const [prima, ora] = settimane(fatti, oggi, 2);
  assert.deepEqual([prima.minuti, prima.giorni, ora.minuti, ora.giorni], [0, 0, 60, 1]);
  assert.deepEqual(ultimiGiorni(fatti, oggi, 4).map((g) => g.minuti), [60, 0, 0, 0]);
  assert.deepEqual(perEsame(fatti), [{ esameId: 'A', minuti: 60 }]);
  assert.deepEqual(fasceFocus(sessioni).map((f) => f.minuti), [60, 0, 0, 0]);
  const r = riassunto({ fatti, sessioni, oggi });
  assert.deepEqual([r.settimana, r.scorsa, r.focusMedia, r.giorniUltimi28], [60, 0, 60, 1]);
});

test('riepilogo della settimana: il richiamo non conta, nemmeno nei punti', () => {
  const r = riepilogoSettimana({ fatti, sessioni, dal });
  assert.deepEqual([r.minuti, r.giorni, r.prima, r.migliore], [60, 1, 0, { data: dal, minuti: 60 }]);
  assert.deepEqual(r.perEsame, [{ esameId: 'A', minuti: 60 }]);
  assert.deepEqual(r.focus, { sessioni: 1, minuti: 60 });
  const senza = riepilogoSettimana({ fatti: { 'A|2026-11-23|studio#0': fatti['A|2026-11-23|studio#0'] }, sessioni: [{ ...sessioni[1], studioMin: 60 }], dal });
  assert.equal(r.punti, senza.punti);
});
