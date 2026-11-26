import { test } from 'node:test';
import assert from 'node:assert/strict';
import { settimane, ultimiGiorni, perEsame, fasceFocus, riassunto } from '../src/core/statistiche.js';

// Statistiche dallo studio registrato (fatti: blocchi spuntati e minuti di Focus); le ore inserite a mano non contano.
const fatti = {
  'b1#1': { esameId: 'IMMUNOLOGIA', minuti: 90, data: '2026-11-23' }, // lunedì di questa settimana
  'b2#1': { esameId: 'MICROBIOLOGIA', minuti: 60, data: '2026-11-25' },
  'x|focus|1': { esameId: 'IMMUNOLOGIA', minuti: 45, data: '2026-11-25' },
  'b3#1': { esameId: 'IMMUNOLOGIA', minuti: 120, data: '2026-11-17' }, // settimana scorsa
  'manuale|IMMUNOLOGIA': { esameId: 'IMMUNOLOGIA', minuti: 600, data: '2026-11-10', manuale: true },
};
const oggi = '2026-11-26';

test('settimane: minuti e giorni di studio per settimana (da lunedì), la più vecchia prima', () => {
  const s = settimane(fatti, oggi, 3);
  assert.deepEqual(s.map((x) => [x.dal, x.minuti, x.giorni]), [['2026-11-09', 0, 0], ['2026-11-16', 120, 1], ['2026-11-23', 195, 2]]);
  assert.equal(s[2].inCorso, true);
});

test('ultimiGiorni: un valore per giorno, oggi compreso, senza le ore inserite a mano', () => {
  const g = ultimiGiorni(fatti, oggi, 4);
  assert.deepEqual(g.map((x) => [x.data, x.minuti]), [['2026-11-23', 90], ['2026-11-24', 0], ['2026-11-25', 105], ['2026-11-26', 0]]);
});

test('perEsame: minuti per esame da una data in poi, dal più studiato', () => {
  assert.deepEqual(perEsame(fatti, '2026-11-16'), [{ esameId: 'IMMUNOLOGIA', minuti: 255 }, { esameId: 'MICROBIOLOGIA', minuti: 60 }]);
});

test('fasceFocus: in che momento del giorno si studia in Focus (ora locale di inizio)', () => {
  const ore = (h) => new Date(2026, 10, 25, h, 0).getTime();
  const sessioni = [{ inizio: ore(9), studioMin: 50 }, { inizio: ore(15), studioMin: 30 }, { inizio: ore(21), studioMin: 40 }, { inizio: ore(10), studioMin: 20 }];
  assert.deepEqual(fasceFocus(sessioni).map((f) => [f.nome, f.minuti]), [['Mattina', 70], ['Pomeriggio', 30], ['Sera', 40], ['Notte', 0]]);
});

test('riassunto: questa settimana contro la scorsa, media al giorno, sessione Focus media', () => {
  const r = riassunto({ fatti, sessioni: [{ studioMin: 50 }, { studioMin: 30 }] , oggi });
  assert.equal(r.settimana, 195);
  assert.equal(r.scorsa, 120);
  assert.equal(r.differenza, 75);
  assert.equal(r.focusMedia, 40);
  assert.equal(r.giorniUltimi28, 3);
});
