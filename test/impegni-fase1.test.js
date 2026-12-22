// Fase 1: modifica degli impegni esistenti e unione per id nella sincronia.
import test from 'node:test';
import assert from 'node:assert/strict';
import { aggiornaImpegno, validaImpegno, espandiImpegno, occupazioniDaGiorni, finestreStudio } from '../src/core/occupazioni.js';
import { calcolaGiornata } from '../src/core/calcolo.js';
import { addDays } from '../src/core/dates.js';
import { unisciStati } from '../src/core/sincronia.js';

const palestra = { id: 'i1', nome: 'Palestra', ricorrente: true, giorni: [1, 3], data: null, daMin: 1080, aMin: 1140, senzaMargine: true };
const cena = { id: 'i2', nome: 'Cena', ricorrente: false, giorni: [], data: '2026-12-10', daMin: 1200, aMin: 1260 };

test('modificare un impegno cambia solo i campi indicati e tiene id e flag', () => {
  const r = aggiornaImpegno([palestra, cena], 'i1', { nome: 'Nuoto', aMin: 1170 });
  assert.equal(r.errore, null);
  assert.deepEqual(r.impegni[0], { ...palestra, nome: 'Nuoto', aMin: 1170 });
  assert.equal(r.impegni[0].senzaMargine, true);
  assert.deepEqual(r.impegni[1], cena);
});

test('da ricorrente a una volta sola: i giorni si svuotano, la data resta', () => {
  const r = aggiornaImpegno([palestra], 'i1', { ricorrente: false, data: '2026-12-12' });
  assert.deepEqual(r.impegni[0].giorni, []);
  assert.equal(r.impegni[0].data, '2026-12-12');
});

test('da una volta sola a ricorrente: la data si toglie', () => {
  const r = aggiornaImpegno([cena], 'i2', { ricorrente: true, giorni: [5] });
  assert.equal(r.impegni[0].data, null);
  assert.deepEqual(r.impegni[0].giorni, [5]);
});

test('una modifica non valida non cambia nulla e dice perché', () => {
  const r = aggiornaImpegno([palestra], 'i1', { aMin: 900 });
  assert.ok(r.errore);
  assert.deepEqual(r.impegni, [palestra]);
});

test('id sconosciuto: nessun cambiamento', () => {
  const r = aggiornaImpegno([palestra], 'zzz', { nome: 'X' });
  assert.deepEqual(r.impegni, [palestra]);
});

test('togliere il margine si può e si può rimettere', () => {
  const a = aggiornaImpegno([palestra], 'i1', { senzaMargine: false }).impegni;
  assert.equal(a[0].senzaMargine, undefined);
  const b = aggiornaImpegno(a, 'i1', { senzaMargine: true }).impegni;
  assert.equal(b[0].senzaMargine, true);
  assert.equal(validaImpegno(b[0]), null);
});

test('sincronia: due dispositivi modificano impegni diversi, restano tutte e due le modifiche', () => {
  const base = { impostazioni: { impegni: [palestra, cena] } };
  const loc = { impostazioni: { impegni: aggiornaImpegno([palestra, cena], 'i1', { nome: 'Nuoto' }).impegni } };
  const rem = { impostazioni: { impegni: aggiornaImpegno([palestra, cena], 'i2', { daMin: 1230 }).impegni } };
  const u = unisciStati(base, loc, rem).impostazioni.impegni;
  assert.equal(u.find((i) => i.id === 'i1').nome, 'Nuoto');
  assert.equal(u.find((i) => i.id === 'i2').daMin, 1230);
});

test('sincronia: lo stesso impegno cambiato su due dispositivi in campi diversi tiene entrambi', () => {
  const base = { impostazioni: { impegni: [palestra] } };
  const loc = { impostazioni: { impegni: aggiornaImpegno([palestra], 'i1', { nome: 'Nuoto' }).impegni } };
  const rem = { impostazioni: { impegni: aggiornaImpegno([palestra], 'i1', { aMin: 1170 }).impegni } };
  const u = unisciStati(base, loc, rem).impostazioni.impegni[0];
  assert.equal(u.nome, 'Nuoto');
  assert.equal(u.aMin, 1170);
});

// ---- uscite, imprevisti e impegni: un solo archivio (imp.impegni) con margini standard disattivabili ----
const oggi = '2026-11-25';
const h = (x) => { const [a, b = 0] = String(x).split(':').map(Number); return a * 60 + b; };
const impBase = { corso: 'medicina', anno: 2, oreStudio: { 0: 5, 1: 5, 2: 5, 3: 5, 4: 5, 5: 5, 6: 5 }, impegni: [], perGiorno: {} };
const piani = [{ corso: 'medicina', anno: 2, nome: 'IMMUNOLOGIA', cfu: 9, tipo: 'mnemonico' }];
const appelli = { IMMUNOLOGIA: { appelli: ['2027-01-15'], scelto: '2027-01-15' } };
const calcola = (imp) => calcolaGiornata({ oggi, imp, piani, appelli, chiave: 'medicina|2' });
const stato = (extra = {}) => ({ impostazioni: { configurato: true, ...extra } });

test('impegno con margini standard: attorno resta tempo per spostarsi; senza margini no', () => {
  const con = espandiImpegno({ nome: 'Uscita', ricorrente: false, data: oggi, daMin: h('15'), aMin: h('17') }, oggi, oggi);
  const senza = espandiImpegno({ nome: 'Uscita', ricorrente: false, data: oggi, daMin: h('15'), aMin: h('17'), senzaMargine: true }, oggi, oggi);
  const buchi = (occ) => finestreStudio(occ, { inizioMin: h('8'), fineMin: h('22') });
  assert.ok(buchi(con).every(([a, b]) => b <= h('14:30') || a >= h('17:30')), 'margine di 30 minuti');
  assert.ok(buchi(senza).some(([a, b]) => b === h('15') || a === h('17')), 'senza margini si studia fino all’ora esatta');
});

test('impegni con date future: compaiono solo nel loro giorno', () => {
  const futuro = addDays(oggi, 9);
  const occ = espandiImpegno({ nome: 'Cena', ricorrente: false, data: futuro, daMin: h('19'), aMin: h('23') }, oggi, addDays(oggi, 400));
  assert.deepEqual(occ.map((o) => o.data), [futuro]);
  assert.equal(validaImpegno({ nome: 'Cena', ricorrente: false, data: futuro, daMin: h('19'), aMin: h('23') }), null);
});

test('i vecchi eventi (uscita e pausa) salvati nei giorni sono ancora letti dal piano', () => {
  const occ = occupazioniDaGiorni({ [oggi]: { eventi: [{ id: 'u', tipo: 'uscita', daMin: h('15'), aMin: h('18') }, { id: 'p', tipo: 'pausa', daMin: h('11'), aMin: h('11:30') }] } });
  assert.deepEqual(occ.map((o) => o.tipo).sort(), ['pausa', 'uscita']);
});

test('uscita improvvisa (impegno senza margini di 3 ore): toglie quelle ore dallo spazio di oggi', () => {
  const imp = { ...impBase, impegni: [{ id: 'i1', nome: 'Uscita', ricorrente: false, giorni: [], data: oggi, daMin: h('15'), aMin: h('18'), senzaMargine: true }] };
  const spazio = (d) => finestreStudio(d.occupazioni.filter((o) => o.data === oggi)).reduce((t, [da, a]) => t + (a - da), 0);
  assert.equal(spazio(calcola(impBase)) - spazio(calcola(imp)), 180);
});

test('ricalcolo della giornata: un’uscita di oggi non cambia i giorni dopo', () => {
  const base = calcola(impBase);
  const imp = { ...impBase, impegni: [{ id: 'i1', nome: 'Uscita', ricorrente: false, giorni: [], data: oggi, daMin: h('9'), aMin: h('20') }] };
  const mod = calcola(imp);
  for (const n of [1, 2, 3, 10]) assert.equal(mod.liberi(addDays(oggi, n)), base.liberi(addDays(oggi, n)), `capacità del giorno +${n}`);
  assert.ok(mod.liberi(oggi) < base.liberi(oggi));
});

test('sync: impegni diversi aggiunti su due dispositivi si sommano', () => {
  const i = (id) => ({ id, nome: id, ricorrente: false, giorni: [], data: '2026-12-01', daMin: h('18'), aMin: h('19') });
  const base = stato({ impegni: [i('a')] });
  const u = unisciStati(base, stato({ impegni: [i('a'), i('b')] }), stato({ impegni: [i('a'), i('c')] })).impostazioni.impegni.map((x) => x.id).sort();
  assert.deepEqual(u, ['a', 'b', 'c']);
});

test('sync: modifica di un impegno su un dispositivo e di un altro su un altro → entrambe restano', () => {
  const i = (id, nome) => ({ id, nome, ricorrente: false, giorni: [], data: '2026-12-01', daMin: h('18'), aMin: h('19') });
  const base = stato({ impegni: [i('a', 'Palestra'), i('b', 'Cena')] });
  const u = unisciStati(base, stato({ impegni: [i('a', 'Nuoto'), i('b', 'Cena')] }), stato({ impegni: [i('a', 'Palestra'), i('b', 'Cena fuori')] })).impostazioni.impegni;
  assert.deepEqual(u.map((x) => [x.id, x.nome]), [['a', 'Nuoto'], ['b', 'Cena fuori']]);
});

test('sync: un impegno tolto su un dispositivo e modificato sull’altro → conflitto risolto a favore del dispositivo in uso (la modifica)', () => {
  const i = (nome) => ({ id: 'a', nome, ricorrente: false, giorni: [], data: '2026-12-01', daMin: h('18'), aMin: h('19') });
  const base = stato({ impegni: [i('Palestra')] });
  const u = unisciStati(base, stato({ impegni: [i('Nuoto')] }), stato({ impegni: [] })).impostazioni.impegni;
  assert.deepEqual(u.map((x) => x.nome), ['Nuoto']);
});
