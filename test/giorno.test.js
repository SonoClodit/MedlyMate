import { test } from 'node:test';
import assert from 'node:assert/strict';
import { modificaGiorno, aggiungiScelta, togliScelta, contaPer, aggiungiEvento, togliEvento } from '../src/core/giorno.js';

const oggi = '2026-11-24';

test('modificaGiorno: cambia solo oggi e tiene solo le ultime due settimane', () => {
  const prima = { '2026-11-01': { inizioMin: 600 }, '2026-11-12': { inizioMin: 540 }, '2026-11-20': { eventi: [] } };
  const dopo = modificaGiorno(prima, oggi, (g) => ({ ...g, inizioMin: 660 }));
  assert.deepEqual(Object.keys(dopo).sort(), ['2026-11-12', '2026-11-20', '2026-11-24']);
  assert.deepEqual(dopo[oggi], { eventi: [], inizioMin: 660 });
  assert.equal(prima[oggi], undefined);
});

test('aggiungiEvento: in ordine di ora, con id; controlli di validaEvento', () => {
  const g1 = aggiungiEvento({ eventi: [] }, { tipo: 'pasto', daMin: 780, aMin: 840 }, 'a');
  const g2 = aggiungiEvento(g1.giorno, { tipo: 'pausa', daMin: 600, aMin: 630 }, 'b');
  assert.deepEqual(g2.giorno.eventi.map((e) => [e.id, e.tipo, e.daMin]), [['b', 'pausa', 600], ['a', 'pasto', 780]]);
  assert.equal(g2.errore, null);
  const no = aggiungiEvento(g2.giorno, { tipo: 'pausa', daMin: 700, aMin: 650 }, 'c');
  assert.ok(no.errore);
  assert.equal(no.giorno, g2.giorno);
});

test('togliEvento: toglie per id', () => {
  const g = { eventi: [{ id: 'a', tipo: 'pausa', daMin: 600, aMin: 630 }, { id: 'b', tipo: 'pasto', daMin: 780, aMin: 840 }] };
  assert.deepEqual(togliEvento(g, 'a').eventi.map((e) => e.id), ['b']);
});

test('aggiungiScelta / togliScelta: "oggi preferisco studiare…"', () => {
  const g = aggiungiScelta({}, 'MICROBIOLOGIA', 90);
  assert.deepEqual(g.scelti, [{ esameId: 'MICROBIOLOGIA', minuti: 90 }]);
  assert.deepEqual(aggiungiScelta(g, 'MICROBIOLOGIA', 0), g, 'zero minuti: niente');
  assert.deepEqual(togliScelta(g, 'MICROBIOLOGIA').scelti, []);
});

test('contaPer: il blocco è fatto ma le ore vanno all\'esame studiato davvero', () => {
  const f = contaPer({}, 'IMMUNOLOGIA|2026-11-24|studio', 'MICROBIOLOGIA', 60, oggi);
  assert.deepEqual(f, { 'IMMUNOLOGIA|2026-11-24|studio': { esameId: 'MICROBIOLOGIA', minuti: 60, data: oggi } });
  // già spuntato ieri: tiene la data in cui era stato spuntato
  const g = contaPer({ x: { esameId: 'A', minuti: 30, data: '2026-11-23' } }, 'x', 'B', 30, oggi);
  assert.deepEqual(g.x, { esameId: 'B', minuti: 30, data: '2026-11-23' });
  assert.deepEqual(contaPer({}, 'x', 'B', 0, oggi), {}, 'senza minuti non registra nulla');
});
