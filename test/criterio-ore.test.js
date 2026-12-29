import test from 'node:test';
import assert from 'node:assert/strict';
import { stimaMpe } from '../src/core/mpe/index.js';
import { stimaEsame, BASE } from '../src/core/mpe/modello.js';
import { impegnoDi, UNITS_PER_CFU } from '../src/core/mpe/criterio.js';
import piani from '../src/data/piani.json' with { type: 'json' };

const pratici = (e) => (e.moduli ?? []).reduce((s, m) => s + (m.taf === 'F' ? m.cfu : 0), 0);
const stimaDi = (e) => stimaMpe({ ...e, cfuPratici: pratici(e) });
const stima = (corso, anno, nome) => {
  const e = piani.find((p) => p.corso === corso && p.anno === anno && p.nome === nome);
  assert.ok(e, nome);
  return stimaDi(e);
};

test('le consigliate sono la media tra UniTS, studente medio e quarto che studia di più', () => {
  const s = stimaEsame({ oss: [], cfu: 6, prior: BASE, studioUfficiale: 13 });
  assert.ok(Math.abs(s.consigliate - (13 + s.centro + s.quarto) / 3) < 1e-9);
  assert.ok(s.centro < s.consigliate && s.consigliate < s.quarto, 'né lo studente medio né il più preparato');
});
test('la media non scende mai sotto UniTS', () => {
  const s = stimaEsame({ oss: [], cfu: 6, prior: { ...BASE, mu: Math.log(3) }, studioUfficiale: 13 });
  assert.equal(s.consigliate, 13); assert.equal(s.minimoRegolamento, true);
});
test('ogni esame ha un impegno: leggeri e impegnativi solo quelli simili a un esame misurato', () => {
  const di = (v) => [...new Set(piani.filter((e) => impegnoDi(e.nome) === v).map((e) => e.nome))].sort();
  assert.deepEqual(di('impegnativo'), ["ANATOMIA DELL'APPARATO LOCOMOTORE", 'C.I. ANATOMIA UMANA']);
  assert.deepEqual(di('leggero'), ['C.I. SCIENZE COMPORTAMENTALI E METODOLOGIA SCIENTIFICA',
    ...[2, 3, 4, 5, 6].map((n) => `MEDICINA BASATA SULLE PROVE DI EVIDENZA ${n}° ANNO`), 'SCIENZE UMANE', 'STATISTICA E INFORMATICA', 'STATISTICA MEDICA']);
  assert.equal(impegnoDi('ANATOMIA PATOLOGICA'), 'pieno');
  assert.equal(impegnoDi('ESAME MAI VISTO'), 'pieno', 'nel dubbio mai leggero');
});
test('esami senza risposte: pieni poco sopra UniTS, leggeri come UniTS, Anatomia umana più alta', () => {
  const immuno = stima('medicina', 2, 'IMMUNOLOGIA'), anat = stima('medicina', 2, 'C.I. ANATOMIA UMANA'), stat = stima('odontoiatria', 5, 'STATISTICA E INFORMATICA');
  assert.equal(immuno.orePerCfu, 15.4); assert.match(immuno.motivazione, /37 minuti per pagina/);
  assert.equal(stat.orePerCfu, UNITS_PER_CFU);
  assert.ok(anat.orePerCfu > 17 && anat.orePerCfu < 20, String(anat.orePerCfu));
});
test('nessun esame fuori scala: tra UniTS e 25 ore per CFU di teoria', () => {
  for (const e of piani.filter((p) => !/INGLESE/.test(p.nome))) {
    const s = stimaDi(e);
    assert.ok(s.orePerCfu >= UNITS_PER_CFU - 0.25 && s.orePerCfu <= 25, `${e.nome} ${s.orePerCfu}`);
  }
});
test('con i tirocini lo studio UniTS della sola teoria resta 13 ore per CFU', () => {
  assert.ok(stima('odontoiatria', 6, 'TERAPIA ODONTOSTOMATOLOGICA 1').orePerCfu >= UNITS_PER_CFU);
});
