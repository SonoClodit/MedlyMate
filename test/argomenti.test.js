import { test } from 'node:test';
import assert from 'node:assert/strict';
import { impostaArgomenti, argomentiDi, segnaArgomento, avanzamento, prossimiArgomenti, leggiElenco } from '../src/core/argomenti.js';

const K = 'medicina|2';

test('leggiElenco: una riga per argomento, via numeri, puntini e righe vuote', () => {
  assert.deepEqual(leggiElenco('1. Immunità innata\n\n- Linfociti T\n• Linfociti B  \n3) Anticorpi\nCap. 5 Complemento'), ['Immunità innata', 'Linfociti T', 'Linfociti B', 'Anticorpi', 'Cap. 5 Complemento']);
});

test('impostaArgomenti: in ordine; riscrivendo l\'elenco gli argomenti uguali tengono lo stato', () => {
  let r = impostaArgomenti({}, K, 'IMMUNOLOGIA', 'Immunità innata\nLinfociti T\nLinfociti B');
  assert.equal(r.errore, undefined);
  let imp = segnaArgomento(r.imp, K, 'IMMUNOLOGIA', argomentiDi(r.imp, K, 'IMMUNOLOGIA')[1].id, 'studiato');
  r = impostaArgomenti(imp, K, 'IMMUNOLOGIA', 'Immunità innata\nAnticorpi\nLinfociti T');
  const l = argomentiDi(r.imp, K, 'IMMUNOLOGIA');
  assert.deepEqual(l.map((a) => [a.titolo, a.stato]), [['Immunità innata', null], ['Anticorpi', null], ['Linfociti T', 'studiato']]);
});

test('impostaArgomenti: doppioni distinti, massimo 200 argomenti e 120 caratteri', () => {
  const r = impostaArgomenti({}, K, 'X', 'Ripasso\nRipasso');
  assert.equal(new Set(argomentiDi(r.imp, K, 'X').map((a) => a.id)).size, 2);
  assert.ok(impostaArgomenti({}, K, 'X', Array.from({ length: 201 }, (_, i) => `a${i}`).join('\n')).errore);
  assert.ok(impostaArgomenti({}, K, 'X', 'x'.repeat(121)).errore);
});

test('avanzamento: studiati comprende i ripassati', () => {
  let { imp } = impostaArgomenti({}, K, 'X', 'a\nb\nc\nd');
  const [a, b] = argomentiDi(imp, K, 'X');
  imp = segnaArgomento(imp, K, 'X', a.id, 'studiato');
  imp = segnaArgomento(imp, K, 'X', b.id, 'ripassato');
  assert.deepEqual(avanzamento(argomentiDi(imp, K, 'X')), { totale: 4, studiati: 2, ripassati: 1 });
  imp = segnaArgomento(imp, K, 'X', a.id, null);
  assert.equal(avanzamento(argomentiDi(imp, K, 'X')).studiati, 1);
});

test('prossimiArgomenti: per una sessione, la sua parte degli argomenti ancora da studiare', () => {
  const lista = ['a', 'b', 'c', 'd', 'e', 'f'].map((t, n) => ({ id: t, titolo: t, n, stato: t === 'a' ? 'studiato' : null }));
  // 5 da studiare, 10 ore restanti, sessione di 2 ore → 1 argomento (arrotondato in su)
  assert.deepEqual(prossimiArgomenti(lista, { minutiSessione: 120, minutiRestanti: 600 }).map((x) => x.titolo), ['b']);
  // sessione di 4 ore su 10 → 2
  assert.deepEqual(prossimiArgomenti(lista, { minutiSessione: 240, minutiRestanti: 600 }).map((x) => x.titolo), ['b', 'c']);
  // poco tempo rimasto: tutti
  assert.equal(prossimiArgomenti(lista, { minutiSessione: 90, minutiRestanti: 60 }).length, 5);
  assert.deepEqual(prossimiArgomenti([], { minutiSessione: 60, minutiRestanti: 600 }), []);
});

test('argomentiPerSessioni: le sessioni di oggi si dividono gli argomenti in ordine, senza ripeterli', async () => {
  const { argomentiPerSessioni } = await import('../src/core/argomenti.js');
  const lista = ['a', 'b', 'c', 'd'].map((t, n) => ({ id: t, titolo: t, n, stato: null }));
  const sessioni = [
    { id: 's1', esameId: 'X', minuti: 90, fatto: false },
    { id: 's2', esameId: 'Y', minuti: 60, fatto: false },
    { id: 's3', esameId: 'X', minuti: 90, fatto: false },
    { id: 's0', esameId: 'X', minuti: 90, fatto: true },
  ];
  const m = argomentiPerSessioni(sessioni, { X: lista }, { X: 360 });
  assert.deepEqual(m.get('s1').map((a) => a.titolo), ['a']);
  assert.deepEqual(m.get('s3').map((a) => a.titolo), ['b']);
  assert.equal(m.has('s2'), false);
  assert.equal(m.has('s0'), false);
});

test('argomentiPerMaterie: si dividono per materia e quota, non per sessione; chi ha finito non ne riceve', async () => {
  const { argomentiPerMaterie } = await import('../src/core/argomenti.js');
  const lista = ['a', 'b', 'c', 'd'].map((id, n) => ({ id, titolo: id, n, stato: null }));
  const m = argomentiPerMaterie([{ esameId: 'X', quota: 180, resta: 60 }, { esameId: 'Y', quota: 120, resta: 0 }], { X: lista, Y: lista }, { X: 360, Y: 360 });
  assert.deepEqual(m.get('X').map((a) => a.id), ['a', 'b']);
  assert.equal(m.has('Y'), false);
});
