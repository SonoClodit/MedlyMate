// Primo avvio del Focus del giorno: registra `primoFocus` e, se la prima sessione ancora da fare è partita con almeno
// 5 minuti di ritardo, `ritardo { da, a }` qualunque blocco venga avviato. Un solo calcolo al giorno.
import test from 'node:test';
import assert from 'node:assert/strict';
import { registraPrimoAvvio } from '../src/core/giorno.js';
import { giornata, idSessione } from '../src/core/oggi.js';

const oggi = '2026-11-25';
const h = (x) => { const [a, b = 0] = String(x).split(':').map(Number); return a * 60 + b; };
const aperte = [
  { id: 'A#0', blocco: 'A', daMin: h('13'), fatto: false },
  { id: 'B#0', blocco: 'B', daMin: h('16'), fatto: false },
];

test('primo Focus 40 minuti dopo, su un blocco diverso dal primo previsto: ritardo dal previsto all’effettivo', () => {
  const g = registraPrimoAvvio({}, aperte, h('13:40'), {});
  assert.equal(g.primoFocus, h('13:40'));
  assert.deepEqual(g.ritardo, { da: h('13'), a: h('13:40') });
});

test('il secondo avvio lascia il giorno identico (stesso oggetto)', () => {
  const g1 = registraPrimoAvvio({}, aperte, h('13:40'), {});
  assert.equal(registraPrimoAvvio(g1, aperte, h('15'), {}), g1);
});

test('con giaAvviato (un Focus già partito oggi, anche su un altro dispositivo) niente da fare', () => {
  const g = {};
  assert.equal(registraPrimoAvvio(g, aperte, h('13:40'), { giaAvviato: true }), g);
});

test('in anticipo o entro 4 minuti: solo primoFocus, nessun ritardo', () => {
  for (const ora of [h('12:30'), h('13'), h('13:04')]) {
    const g = registraPrimoAvvio({}, aperte, ora, {});
    assert.equal(g.primoFocus, ora);
    assert.equal(g.ritardo, undefined);
  }
  assert.deepEqual(registraPrimoAvvio({}, aperte, h('13:05'), {}).ritardo, { da: h('13'), a: h('13:05') });
});

test('le sessioni già fatte non contano come "prima": il ritardo è sulla prima ancora da fare', () => {
  const ap = [{ id: 'A#0', blocco: 'A', daMin: h('9'), fatto: true }, ...aperte];
  assert.deepEqual(registraPrimoAvvio({}, ap, h('13:30'), {}).ritardo, { da: h('13'), a: h('13:30') });
});

test('senza sessioni aperte: solo primoFocus', () => {
  const g = registraPrimoAvvio({}, [], h('13:30'), {});
  assert.deepEqual(g, { primoFocus: h('13:30') });
});

test('un ritardo già registrato non si riscrive', () => {
  const g = { ritardo: { da: h('13'), a: h('13:20') } };
  const n = registraPrimoAvvio(g, aperte, h('14'), {});
  assert.deepEqual(n.ritardo, { da: h('13'), a: h('13:20') });
  assert.equal(n.primoFocus, h('14'));
});

// --- il piano dopo la traslazione: i minuti per blocco tornano esatti ---
const esami = [{ id: 'A', nome: 'A', data: '2027-01-15' }, { id: 'B', nome: 'B', data: '2027-01-20' }];
const pianificati = [{ esameId: 'A', data: oggi, minuti: 180, tipo: 'studio' }, { esameId: 'B', data: oggi, minuti: 120, tipo: 'studio' }];
const pranzo = { data: oggi, daMin: h('12'), aMin: h('13'), tipo: 'impegno', titolo: 'Pranzo', margine: 0, viaggio: false };
const calcola = (perGiorno, fatti = {}) => giornata({ oggi, occupazioni: [pranzo], pianificati, esami, fatti, opzioni: { perGiorno } });
const perBlocco = (g) => {
  const m = {};
  for (const s of g.daFare) m[s.blocco] = (m[s.blocco] ?? 0) + s.minuti;
  return m;
};
const idA = `A|${oggi}|studio`;
const idB = `B|${oggi}|studio`;

test('dopo la traslazione i minuti per blocco sono quelli di prima, senza perdite né duplicati', () => {
  const prima = calcola({});
  const primaDaFare = prima.daFare.filter((s) => !s.fatto);
  // l'avvio avviene su B (il blocco non primo) alle 13:40; il primo previsto è la prima sessione di A alle 13:00
  const ap = primaDaFare.map((s) => ({ id: s.id, blocco: s.blocco, daMin: s.daMin, fatto: s.fatto }));
  const g = registraPrimoAvvio({}, ap, h('13:40'), {});
  const dopo = calcola({ [oggi]: g });
  assert.deepEqual(perBlocco(dopo), perBlocco(prima));
  assert.equal(perBlocco(dopo)[idA], 180);
  assert.equal(perBlocco(dopo)[idB], 120);
  assert.equal(new Set(dopo.daFare.map((s) => s.id)).size, dopo.daFare.length);
  assert.deepEqual(dopo.daFare.map((s) => [s.id, s.daMin]), primaDaFare.map((s) => [s.id, s.daMin + 40]));
});

test('sessioni già fatte restano dove sono e il totale del blocco non cambia', () => {
  const fatti = { [idSessione(idA, 0)]: { esameId: 'A', minuti: 90, data: oggi, daMin: h('13:40'), aMin: h('15:10') } };
  const base = calcola({}, fatti);
  const ap = base.daFare.map((s) => ({ id: s.id, blocco: s.blocco, daMin: s.daMin, fatto: s.fatto }));
  const g = registraPrimoAvvio({ }, ap.filter((s) => !s.fatto), h('16'), {});
  const dopo = calcola({ [oggi]: g }, fatti);
  assert.deepEqual(dopo.daFare.filter((s) => s.fatto).map((s) => [s.id, s.daMin, s.aMin]), [[idSessione(idA, 0), h('13:40'), h('15:10')]]);
  assert.deepEqual(perBlocco(dopo), perBlocco(base));
});
