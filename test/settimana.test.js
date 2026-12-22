import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lunediDi, settimana } from '../src/core/settimana.js';

const h = (hh, mm = 0) => hh * 60 + mm;
const esami = [
  { id: 'imm', nome: 'IMMUNOLOGIA', data: '2027-01-20' },
  { id: 'ana', nome: 'C.I. ANATOMIA UMANA', data: '2027-02-02' },
];
const occupazioni = [
  { data: '2026-11-23', daMin: h(9), aMin: h(11), tipo: 'lezione', titolo: 'IMMUNOLOGIA' },
  { data: '2026-11-24', daMin: h(9), aMin: h(13), tipo: 'lezione', titolo: 'NEUROANATOMIA' },
  { data: '2026-11-24', daMin: h(14), aMin: h(17), tipo: 'lezione', titolo: 'NEUROANATOMIA' },
  { data: '2026-11-30', daMin: h(9), aMin: h(11), tipo: 'lezione', titolo: 'IMMUNOLOGIA' },
  { data: '2026-11-25', daMin: h(15), aMin: h(16), tipo: 'impegno', titolo: 'Palestra' },
];
const pianificati = [
  { esameId: 'ana', data: '2026-11-24', minuti: 90, tipo: 'studio', fatto: false },
  { esameId: 'imm', data: '2026-11-24', minuti: 60, tipo: 'studio', fatto: false },
  { esameId: 'imm', data: '2026-11-26', minuti: 120, tipo: 'studio', fatto: false },
  { esameId: 'ana', data: '2026-11-29', minuti: 45, tipo: 'ripasso', fatto: false },
  { esameId: 'ana', data: '2026-11-30', minuti: 60, tipo: 'studio', fatto: false },
];

test('lunediDi: la settimana parte dal lunedì', () => {
  assert.equal(lunediDi('2026-11-24'), '2026-11-23');
  assert.equal(lunediDi('2026-11-23'), '2026-11-23');
  assert.equal(lunediDi('2026-11-29'), '2026-11-23');
});

test('settimana: sette giorni da lunedì, oggi e giorni passati segnati', () => {
  const s = settimana({ dataRif: '2026-11-25', oggi: '2026-11-24', occupazioni, pianificati, esami });
  assert.equal(s.dal, '2026-11-23');
  assert.equal(s.al, '2026-11-29');
  assert.equal(s.titolo, '23 – 29 novembre');
  assert.deepEqual(s.giorni.map((g) => g.breve), ['Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab', 'Dom']);
  assert.deepEqual(s.giorni.map((g) => g.oggi), [false, true, false, false, false, false, false]);
  assert.deepEqual(s.giorni.map((g) => g.passato), [true, false, false, false, false, false, false]);
});

test('settimana: per ogni giorno ore per materia, lezioni e impegni col loro orario, niente orari di studio', () => {
  const s = settimana({ dataRif: '2026-11-24', oggi: '2026-11-24', occupazioni, pianificati, esami });
  const mar = s.giorni[1];
  assert.equal(mar.lezioni, 2);
  assert.equal(mar.studioMin, 150);
  assert.deepEqual(mar.materie.map((m) => [m.esameId, m.esame, m.minuti, m.fatto]), [['ana', 'C.I. Anatomia umana', 90, 0], ['imm', 'Immunologia', 60, 0]]);
  for (const m of mar.materie) assert.ok(!('daMin' in m) && !('aMin' in m));
  assert.ok(!('daFare' in mar) && !('recuperoMin' in mar));
  assert.deepEqual(s.giorni[2].impegni.map((o) => [o.titolo, o.daMin, o.aMin]), [['Palestra', h(15), h(16)]]);
  assert.equal(s.giorni[0].lezioni, 1);
  assert.equal(s.giorni[0].studioMin, 0);
  assert.deepEqual(s.giorni[0].materie, []);
  // il 30 novembre è nella settimana dopo: non conta
  assert.equal(s.studioMin, 90 + 60 + 120 + 45);
  assert.deepEqual(s.perEsame, [
    { esameId: 'imm', esame: 'Immunologia', minuti: 180 },
    { esameId: 'ana', esame: 'C.I. Anatomia umana', minuti: 135 },
  ]);
});

test('settimana: studio e ripasso della stessa materia nello stesso giorno fanno una riga sola', () => {
  const s = settimana({ dataRif: '2026-11-24', oggi: '2026-11-24', occupazioni, esami,
    pianificati: [{ esameId: 'ana', data: '2026-11-26', minuti: 90, tipo: 'studio', fatto: true }, { esameId: 'ana', data: '2026-11-26', minuti: 60, tipo: 'ripasso', fatto: false }] });
  const [m, ...altre] = s.giorni[3].materie;
  assert.equal(altre.length, 0);
  assert.equal(m.minuti, 150);
  assert.equal(m.fatto, 90);
  assert.deepEqual(m.blocchi.map((b) => b.id), ['ana|2026-11-26|studio', 'ana|2026-11-26|ripasso']);
});

test('settimana: oggi il fatto e il resto vengono dall’avanzamento (anche il Focus libero)', () => {
  const avanzamento = { materie: [{ esameId: 'ana', quota: 90, fatto: 120, resta: 0 }, { esameId: 'imm', quota: 60, fatto: 20, resta: 40 }] };
  const s = settimana({ dataRif: '2026-11-24', oggi: '2026-11-24', occupazioni, pianificati, esami, avanzamento });
  assert.deepEqual(s.giorni[1].materie.map((m) => [m.esameId, m.fatto, m.resta]), [['ana', 90, 0], ['imm', 20, 40]]);
});

test('settimana: il richiamo sta a parte, per materia', () => {
  const s = settimana({ dataRif: '2026-11-24', oggi: '2026-11-24', occupazioni, esami,
    pianificati: [{ esameId: 'imm', data: '2026-11-27', minuti: 30, tipo: 'richiamo', fatto: false }] });
  const ven = s.giorni[4];
  assert.deepEqual(ven.materie, []);
  assert.equal(ven.studioMin, 0);
  assert.equal(ven.richiamoMin, 30);
  assert.deepEqual(ven.richiami.map((m) => [m.esame, m.minuti]), [['Immunologia', 30]]);
});

test('settimana a cavallo di due mesi', () => {
  const s = settimana({ dataRif: '2026-12-01', oggi: '2026-11-24', occupazioni, pianificati, esami });
  assert.equal(s.titolo, '30 novembre – 6 dicembre');
  assert.equal(s.studioMin, 60);
  assert.equal(s.giorni[0].lezioni, 1);
});
