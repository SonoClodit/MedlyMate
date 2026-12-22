// «Segna fatta» sulla materia (C-2): accredita solo quello che resta della quota di oggi, sul blocco, senza #n né orari.
// Ripetuto annulla la spunta; i minuti di Focus restano dove sono. I dati vecchi (#n, blocco chiuso) si leggono ancora.
import test from 'node:test';
import assert from 'node:assert/strict';
import { minutiFatti } from '../src/core/oggi.js';
import { segnaSessione, studiatoAltro } from '../src/core/giorno.js';
import { recuperiDa, fattiPrimaDi } from '../src/core/stato.js';
import { avanzamentoOggi } from '../src/core/avanzamento.js';

const oggi = '2026-11-25';
const domani = '2026-11-26';
const blocco = `A|${oggi}|studio`;
const quote = [{ esameId: 'A', tipo: 'studio', minuti: 180 }];
const materia = (fatti, q = quote) => avanzamentoOggi({ quote: q, fatti, oggi }).materie[0];
const segna = (fatti, q = quote) => segnaSessione({ fatti, materia: materia(fatti, q), oggi });
const focus60 = { 'A|focus|s1|0': { esameId: 'A', minuti: 60, data: oggi, bloccoId: blocco } };

test('senza studio registrato accredita la quota intera, sul blocco, senza orari', () => {
  const r = segna({});
  assert.equal(r.accreditati, 180);
  assert.deepEqual(r.fatti, { [blocco]: { esameId: 'A', minuti: 180, data: oggi } });
});

test('con 60 minuti in Focus accredita solo il resto: nessun doppio accredito', () => {
  const r = segna(focus60);
  assert.equal(r.accreditati, 120);
  assert.equal(minutiFatti(r.fatti, blocco), 180);
  assert.deepEqual(fattiPrimaDi(r.fatti, domani), { A: 180 });
  assert.deepEqual(recuperiDa({ pianoPrecedente: { data: oggi, blocchi: [{ ...quote[0], data: oggi }] }, fatti: r.fatti, oggi: domani }), []);
});

test('anche il Focus libero sulla materia, senza blocco, si sottrae', () => {
  const r = segna({ 'A|focus|s2|0': { esameId: 'A', minuti: 50, data: oggi } });
  assert.equal(r.accreditati, 130);
  assert.equal(materia(r.fatti).fatto, 180);
});

test('ripetuto annulla la spunta e lascia i minuti di Focus', () => {
  const r = segna(segna(focus60).fatti);
  assert.deepEqual(r.fatti, focus60);
  assert.equal(r.accreditati, 0);
});

test('materia completata solo in Focus: non c’è niente da spuntare né da annullare', () => {
  const tutto = { 'A|focus|s3|0': { esameId: 'A', minuti: 200, data: oggi, bloccoId: blocco } };
  assert.deepEqual(segna(tutto).fatti, tutto);
});

test('studio e ripasso: ogni blocco riceve solo il suo resto', () => {
  const q = [...quote, { esameId: 'A', tipo: 'ripasso', minuti: 60 }];
  const r = segna(focus60, q);
  assert.equal(r.accreditati, 180);
  assert.deepEqual([r.fatti[blocco].minuti, r.fatti[`A|${oggi}|ripasso`].minuti], [120, 60]);
});

test('quota aumentata dopo la spunta: si aggiunge solo la differenza', () => {
  const r = segna(segna({}).fatti, [{ esameId: 'A', tipo: 'studio', minuti: 240 }]);
  assert.equal(r.accreditati, 60);
  assert.equal(r.fatti[blocco].minuti, 240);
});

test('dati vecchi: una sessione #0 spuntata conta, e annullare toglie le spunte', () => {
  const vecchi = { [`${blocco}#0`]: { esameId: 'A', minuti: 90, data: oggi, daMin: 540, aMin: 630 } };
  const r = segna(vecchi);
  assert.equal(r.accreditati, 90);
  assert.deepEqual(segna(r.fatti).fatti, {});
});

test('blocco chiuso in parte dalla versione di prima: la spunta accredita il resto', () => {
  const r = segna({ ...focus60, [blocco]: { esameId: 'A', minuti: 0, data: oggi, chiuso: true } });
  assert.equal(r.accreditati, 120);
  assert.equal(minutiFatti(r.fatti, blocco), 180);
});

test('«ho studiato altro»: i minuti vanno all’altro esame, la materia resta aperta e una spunta non li cancella', () => {
  const f = studiatoAltro({}, { blocco, esameId: 'B', minuti: 180, oggi });
  assert.equal(materia(f).resta, 180);
  const r = segna(f);
  assert.equal(avanzamentoOggi({ quote: [...quote, { esameId: 'B', tipo: 'studio', minuti: 60 }], fatti: r.fatti, oggi }).materie[1].fatto, 180);
});

test('«in realtà ho studiato»: la spunta passa all’altro esame', () => {
  const spuntato = segna({}).fatti;
  const f = studiatoAltro(spuntato, { blocco, chiavi: [blocco], esameId: 'B', minuti: 180, oggi });
  assert.deepEqual(f, { [`${blocco}|altro|B`]: { esameId: 'B', minuti: 180, data: oggi } });
});
