import { test } from 'node:test';
import assert from 'node:assert/strict';
import { esitoDi, registraEsito, annullaEsito, dopoEsito, corona, media, VOTI } from '../src/core/esiti.js';
import { superatiDi } from '../src/core/superati.js';

const K = 'medicina|2';

test('registraEsito superato con voto: esce dal piano e il voto resta (privato) nelle impostazioni', () => {
  const r = registraEsito({}, K, 'IMMUNOLOGIA', { data: '2026-11-20', esito: 'superato', voto: 28 });
  assert.equal(r.errore, undefined);
  assert.deepEqual(superatiDi(r.imp, K), ['IMMUNOLOGIA']);
  assert.deepEqual(esitoDi(r.imp, K, 'IMMUNOLOGIA'), { data: '2026-11-20', esito: 'superato', voto: 28, lode: false });
  assert.equal(r.imp.superatiQuando[`${K}|IMMUNOLOGIA`], '2026-11-20');
});

test('registraEsito: voto facoltativo, lode solo con 30, voti fuori da 18–30 rifiutati', () => {
  assert.equal(registraEsito({}, K, 'X', { data: '2026-11-20', esito: 'superato' }).imp.esiti[`${K}|X`][0].voto, null);
  assert.equal(registraEsito({}, K, 'X', { data: '2026-11-20', esito: 'superato', voto: 30, lode: true }).imp.esiti[`${K}|X`][0].lode, true);
  assert.ok(registraEsito({}, K, 'X', { data: '2026-11-20', esito: 'superato', voto: 28, lode: true }).errore);
  assert.ok(registraEsito({}, K, 'X', { data: '2026-11-20', esito: 'superato', voto: 17 }).errore);
  assert.ok(registraEsito({}, K, 'X', { data: '2026-11-20', esito: 'superato', voto: 31 }).errore);
  assert.ok(registraEsito({}, K, 'X', { data: '2026-11-20', esito: 'boh' }).errore);
  assert.equal(VOTI[0], 18);
  assert.equal(VOTI.at(-1), 30);
});

test('non superato o non presentato: resta nel piano, senza voto, e lo storico tiene ogni appello', () => {
  let { imp } = registraEsito({}, K, 'IMMUNOLOGIA', { data: '2026-06-10', esito: 'non-presentato' });
  ({ imp } = registraEsito(imp, K, 'IMMUNOLOGIA', { data: '2026-07-10', esito: 'non-superato', voto: 25 }));
  assert.deepEqual(superatiDi(imp, K), []);
  assert.deepEqual(imp.esiti[`${K}|IMMUNOLOGIA`].map((x) => [x.data, x.esito, x.voto]), [['2026-06-10', 'non-presentato', null], ['2026-07-10', 'non-superato', null]]);
  assert.equal(esitoDi(imp, K, 'IMMUNOLOGIA', '2026-06-10').esito, 'non-presentato');
  assert.equal(esitoDi(imp, K, 'IMMUNOLOGIA', '2026-09-01'), null);
  // stesso appello segnato di nuovo: si corregge, non si duplica
  ({ imp } = registraEsito(imp, K, 'IMMUNOLOGIA', { data: '2026-07-10', esito: 'superato', voto: 24 }));
  assert.equal(imp.esiti[`${K}|IMMUNOLOGIA`].length, 2);
  assert.deepEqual(superatiDi(imp, K), ['IMMUNOLOGIA']);
});

test('dopoEsito: un appello non superato smette di essere quello scelto, così si sceglie il prossimo', () => {
  const app = { IMMUNOLOGIA: { appelli: ['2026-11-20', '2027-01-15'], scelto: '2026-11-20' } };
  assert.equal(dopoEsito(app, 'IMMUNOLOGIA', '2026-11-20', 'non-superato').IMMUNOLOGIA.scelto, null);
  assert.equal(dopoEsito(app, 'IMMUNOLOGIA', '2026-11-20', 'superato'), app);
});

test('annullaEsito: "Rimetti nel piano" toglie anche l\'esito superato, gli altri restano', () => {
  let { imp } = registraEsito({}, K, 'X', { data: '2026-06-10', esito: 'non-superato' });
  ({ imp } = registraEsito(imp, K, 'X', { data: '2026-07-10', esito: 'superato', voto: 27 }));
  imp = annullaEsito(imp, K, 'X');
  assert.deepEqual(superatiDi(imp, K), []);
  assert.deepEqual(imp.esiti[`${K}|X`].map((x) => x.esito), ['non-superato']);
});

const piani = [
  { corso: 'medicina', anno: 1, nome: 'A', cfu: 6 },
  { corso: 'medicina', anno: 1, nome: 'B', cfu: 12, moduli: [{ nome: 'B1', cfu: 8 }, { nome: 'B2', cfu: 4 }] },
  { corso: 'medicina', anno: 2, nome: 'C', cfu: 9 },
  { corso: 'odontoiatria', anno: 1, nome: 'Z', cfu: 5 },
];

test('corona: una foglia per insegnamento del corso (tutti gli anni); un esame a moduli conta quando tutti i moduli sono superati', () => {
  let imp = registraEsito({}, 'medicina|1', 'A', { data: '2026-01-10', esito: 'superato', voto: 30, lode: true }).imp;
  imp = registraEsito(imp, 'medicina|1', 'B › B1', { data: '2026-02-10', esito: 'superato', voto: 26 }).imp;
  let c = corona(imp, piani, 'medicina');
  assert.equal(c.totale, 3);
  assert.deepEqual(c.superati.map((x) => x.nome), ['A']);
  imp = registraEsito(imp, 'medicina|1', 'B › B2', { data: '2026-02-20', esito: 'superato', voto: 28 }).imp;
  c = corona(imp, piani, 'medicina');
  assert.deepEqual(c.superati.map((x) => x.nome), ['A', 'B']);
  assert.equal(c.superati[1].data, '2026-02-20');
});

test('media: ponderata sui CFU, la lode vale 30, senza voto non conta; base di laurea su 110', () => {
  let imp = registraEsito({}, 'medicina|1', 'A', { data: '2026-01-10', esito: 'superato', voto: 30, lode: true }).imp; // 6 CFU
  imp = registraEsito(imp, 'medicina|2', 'C', { data: '2026-06-10', esito: 'superato', voto: 24 }).imp; // 9 CFU
  imp = registraEsito(imp, 'medicina|1', 'B', { data: '2026-07-10', esito: 'superato' }).imp; // senza voto
  const m = media(imp, piani, 'medicina');
  assert.equal(m.conVoto, 2);
  assert.equal(m.ponderata, 26.4); // (30*6 + 24*9) / 15
  assert.equal(m.aritmetica, 27);
  assert.equal(m.base110, 96.8);
  assert.equal(media({}, piani, 'medicina'), null);
});
