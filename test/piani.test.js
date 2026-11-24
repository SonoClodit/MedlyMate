import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FORMA } from '../src/core/carico.js';

const piani = JSON.parse(readFileSync(new URL('../src/data/piani.json', import.meta.url)));

test('campi validi', () => {
  for (const e of piani) {
    assert.ok(['medicina', 'odontoiatria'].includes(e.corso));
    assert.ok(Number.isInteger(e.anno) && e.anno >= 1 && e.anno <= 6);
    assert.ok(e.nome.length > 2);
    assert.ok(Number.isInteger(e.cfu) && e.cfu > 0, e.nome);
    assert.ok(FORMA[e.tipo], e.nome);
  }
});
test('nessun doppione per corso/anno/nome', () => {
  const chiavi = piani.map((e) => `${e.corso}|${e.anno}|${e.nome}`);
  assert.equal(new Set(chiavi).size, chiavi.length);
});
test('tutti e 6 gli anni presenti per entrambi i corsi', () => {
  for (const corso of ['medicina', 'odontoiatria'])
    for (let a = 1; a <= 6; a++) assert.ok(piani.some((e) => e.corso === corso && e.anno === a), `${corso} ${a}`);
});
test('CFU esami per anno coerenti col piano (il resto sono tirocini/altro)', () => {
  const tot = (corso, anno) => piani.filter((e) => e.corso === corso && e.anno === anno).reduce((s, e) => s + e.cfu, 0);
  assert.equal(tot('medicina', 2), 48);
  assert.equal(tot('odontoiatria', 2), 59);
});

test('propedeuticità: i nomi richiesti esistono nello stesso corso e anno', () => {
  for (const e of piani.filter((x) => x.richiede))
    for (const r of e.richiede) assert.ok(piani.some((x) => x.corso === e.corso && x.anno === e.anno && x.nome === r), r);
});
