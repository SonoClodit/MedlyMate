import test from 'node:test';
import assert from 'node:assert/strict';
import { stimaMpe } from '../src/core/mpe/index.js';
import { ORE_CRITERIO, impegnoDi, minutiPerPagina } from '../src/core/mpe/criterio.js';
import piani from '../src/data/piani.json' with { type: 'json' };

const pratici = (e) => (e.moduli ?? []).reduce((s, m) => s + (m.taf === 'F' ? m.cfu : 0), 0);
const stima = (corso, anno, nome) => {
  const e = piani.find((p) => p.corso === corso && p.anno === anno && p.nome === nome);
  assert.ok(e, nome);
  return stimaMpe({ ...e, cfuPratici: pratici(e) });
};

test('minuti per pagina: 31 leggero, 52 pieno, 60 impegnativo (25 pagine per CFU)', () => {
  assert.deepEqual(['leggero', 'pieno', 'impegnativo'].map(minutiPerPagina), [31, 52, 60]);
  assert.deepEqual(ORE_CRITERIO, { leggero: 13, pieno: 21.5, impegnativo: 25 });
});
test('ogni esame ha un impegno: leggeri e impegnativi solo quelli simili a un esame misurato', () => {
  const di = (v) => [...new Set(piani.filter((e) => impegnoDi(e.nome) === v).map((e) => e.nome))].sort();
  assert.deepEqual(di('impegnativo'), ["ANATOMIA DELL'APPARATO LOCOMOTORE", 'C.I. ANATOMIA UMANA']);
  assert.deepEqual(di('leggero'), ['C.I. SCIENZE COMPORTAMENTALI E METODOLOGIA SCIENTIFICA',
    ...[2, 3, 4, 5, 6].map((n) => `MEDICINA BASATA SULLE PROVE DI EVIDENZA ${n}° ANNO`), 'SCIENZE UMANE', 'STATISTICA E INFORMATICA', 'STATISTICA MEDICA']);
  assert.equal(impegnoDi('ANATOMIA PATOLOGICA'), 'pieno');
  assert.equal(impegnoDi('ESAME MAI VISTO'), 'pieno', 'nel dubbio mai leggero');
});
test('le ore seguono il criterio negli esami senza risposte', () => {
  const a = stima('medicina', 2, 'C.I. ANATOMIA UMANA');
  assert.equal(a.orePerCfu, 25); assert.equal(Math.round(a.ore.consigliate), 325); assert.equal(a.impegno, 'impegnativo');
  assert.match(a.motivazione, /60 minuti per pagina/);
  const l = stima('odontoiatria', 5, 'STATISTICA E INFORMATICA');
  assert.equal(l.orePerCfu, 13); assert.match(l.motivazione, /31 minuti per pagina/);
  assert.equal(stima('medicina', 2, 'IMMUNOLOGIA').orePerCfu, 21.5);
  for (const e of [a, l]) assert.ok(e.ore.basso < e.ore.tipiche && e.ore.tipiche < e.ore.consigliate && e.ore.consigliate < e.ore.alto);
});
test('gli esami con risposte restano sulle loro risposte', () => {
  assert.equal(stima('medicina', 1, "ANATOMIA DELL'APPARATO LOCOMOTORE").fonte, 'questionario');
  assert.equal(Math.round(stima('medicina', 1, 'SCIENZE UMANE').ore.consigliate), 38);
});
