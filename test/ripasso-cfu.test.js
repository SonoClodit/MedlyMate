// Ripasso finale in base ai CFU e studio che comincia subito. Riferimento: i 400 piani di quote.test.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { costruisciPiano } from '../src/core/piano.js';
import { riepilogoEsami } from '../src/core/esami.js';
import { ripassoPrevistoMin, ripassoMinimoMin, giorniRipasso } from '../src/core/ripasso.js';
import { addDays, daysBetween } from '../src/core/dates.js';

const RIF = JSON.parse(readFileSync(new URL('./riferimento/piani400.json', import.meta.url)));
const oggi = RIF.oggi;
const casi = RIF.piani.map((p) => {
  const vuoti = new Set(p.giorniVuoti.map((g) => addDays(oggi, g)));
  const liberi = (d) => (vuoti.has(d) ? 0 : p.oreGiorno * 60);
  const esami = p.esami.map((e, i) => ({ id: `E${i}`, tipo: 'misto', cfu: e.cfu, fabbisognoMin: e.ore * 60, data: addDays(oggi, e.giorni) }));
  return { perse: p.perseMin, liberi, esami, piano: costruisciPiano({ esami, oggi, liberi }) };
});
const ripassi = (piano, id) => piano.blocchi.filter((b) => b.esameId === id && b.tipo === 'ripasso');
const minuti = (bl) => bl.reduce((t, b) => t + b.minuti, 0);

test('tabella: 1 h per CFU, giorni = CFU / 2 tra 1 e 10; i CFU pratici pesano un quinto', () => {
  for (const [cfu, ore, giorni] of [[1, 1, 1], [3, 3, 2], [6, 6, 3], [9, 9, 5], [13, 13, 7], [18, 18, 9], [20, 20, 10], [24, 24, 10]]) {
    assert.equal(ripassoPrevistoMin(cfu, 0), ore * 60, `${cfu} CFU`);
    assert.equal(giorniRipasso(cfu, 0), giorni, `${cfu} CFU`);
  }
  assert.equal(ripassoPrevistoMin(2, 2), 60);
  assert.equal(ripassoPrevistoMin(6, 5), 120);
  assert.equal(giorniRipasso(0, 0), 1);
});

test('con tempo: 20 CFU ripassa 10 giorni e fino a 40 h, 1 CFU un giorno e fino a 2 h', () => {
  const uno = (cfu) => costruisciPiano({ esami: [{ id: 'A', tipo: 'misto', cfu, fabbisognoMin: 1800, data: addDays(oggi, 60) }], oggi, liberi: () => 240 });
  assert.deepEqual([ripassi(uno(20), 'A').length, minuti(ripassi(uno(20), 'A'))], [10, 2400]);
  assert.deepEqual([ripassi(uno(1), 'A').length, minuti(ripassi(uno(1), 'A'))], [1, 120]);
});

test('400 piani: il ripasso costa al massimo il minimo protetto, sta nella sua finestra e non è mai sotto 60 minuti', () => {
  for (const [i, { perse, liberi, esami, piano }] of casi.entries()) {
    assert.ok(piano.rischi.reduce((t, r) => t + r.mancantiMin, 0) <= perse + esami.reduce((t, e) => t + ripassoMinimoMin(e.cfu) + 59, 0), `piano ${i}: ore perse`);
    const usati = {};
    for (const b of piano.blocchi) usati[b.data] = (usati[b.data] ?? 0) + b.minuti;
    for (const [d, m] of Object.entries(usati)) assert.ok(m <= liberi(d), `piano ${i}, ${d}: oltre le ore libere`);
    for (const e of esami) {
      const suoi = ripassi(piano, e.id);
      const ultimo = piano.blocchi.filter((b) => b.esameId === e.id && b.tipo === 'studio').reduce((t, b) => (b.data > t ? b.data : t), '');
      assert.ok(suoi.every((b) => b.minuti >= 60 && b.data < e.data && daysBetween(b.data, e.data) <= giorniRipasso(e.cfu, 0)), `piano ${i}, ${e.id}`);
      assert.ok(minuti(suoi) <= 2 * ripassoPrevistoMin(e.cfu, 0), `piano ${i}, ${e.id}: oltre 2 h per CFU`);
    }
  }
});

test('6 esami, 225 h, 6 h libere al giorno: oggi non è vuoto e nessuna ora persa', () => {
  const esami = [[3, 17, 24], [5, 54, 46], [9, 45, 43], [4, 48, 20], [12, 26, 30], [4, 35, 49]]
    .map(([cfu, ore, giorni], i) => ({ id: `E${i}`, tipo: 'misto', cfu, fabbisognoMin: ore * 60, data: addDays(oggi, giorni) }));
  const p = costruisciPiano({ esami, oggi, liberi: () => 360 });
  assert.deepEqual(p.rischi, []);
  assert.ok(p.blocchi.some((b) => b.tipo === 'studio' && b.data === oggi), 'oggi vuoto');
});

test('nei piani senza ore perse lo studio comincia oggi, se oggi c’è tempo', () => {
  for (const [i, { perse, liberi, piano }] of casi.entries()) {
    if (perse || liberi(oggi) < 60) continue;
    assert.ok(piano.blocchi.some((b) => b.tipo === 'studio' && b.data === oggi), `piano ${i}: oggi vuoto`);
  }
});

test('nei piani senza ore perse almeno 370 esami su 483 hanno tutto il ripasso previsto', () => {
  const esami = casi.filter((c) => !c.perse).flatMap((c) => c.esami.map((e) => [c.piano, e]));
  const pieni = esami.filter(([p, e]) => minuti(ripassi(p, e.id)) >= ripassoPrevistoMin(e.cfu, 0)).length;
  assert.equal(esami.length, 483);
  assert.ok(pieni >= 370, String(pieni));
});

// I verdetti sugli appelli usano solo i rischi e saltano riserva e ripasso: devono essere gli stessi.
test('400 piani: soloOre dà gli stessi rischi e nessun ripasso', () => {
  for (const [i, { liberi, esami, piano }] of casi.entries()) {
    const ore = costruisciPiano({ esami, oggi, liberi, soloOre: true });
    assert.deepEqual(ore.rischi, piano.rischi, `piano ${i}`);
    assert.ok(!ore.blocchi.some((b) => b.tipo === 'ripasso'), `piano ${i}`);
  }
});

// Se il ripasso previsto non entra tutto, il riepilogo degli esami lo dice.
test('riepilogo esami: ripasso più corto del consigliato', () => {
  const caso = (cfu, oreGiorno, fatti = 0, fabbisognoMin = 1200) => {
    const esami = [{ id: 'A', nome: 'A', tipo: 'misto', cfu, fabbisognoMin, data: addDays(oggi, 10), appelli: [] }];
    const liberi = () => oreGiorno * 60;
    const fattiMin = { A: fatti };
    return riepilogoEsami({ esami, oggi, liberi, fattiMin, piano: costruisciPiano({ esami, oggi, liberi, fattiMin }) })[0];
  };
  assert.equal(caso(13, 8).ripassoCorto, null); // c'è tempo: nessun avviso
  assert.equal(caso(13, 2).stato, 'a-rischio'); // 20 h in tutto, 20 h di studio: 6 h 30 restano al ripasso
  const corto = caso(13, 2, 0, 780); // 13 h di studio: per il ripasso restano 7 h su 13
  assert.equal(corto.stato, 'in-linea');
  assert.deepEqual(corto.ripassoCorto, { previstoMin: 780, min: 420 });
  assert.equal(caso(13, 2, 1980).ripassoCorto, null); // 13 h studiate oltre il necessario: il ripasso è già fatto
});
