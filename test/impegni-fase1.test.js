// Fase 1: modifica degli impegni esistenti e unione per id nella sincronia.
import test from 'node:test';
import assert from 'node:assert/strict';
import { aggiornaImpegno, validaImpegno } from '../src/core/occupazioni.js';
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
