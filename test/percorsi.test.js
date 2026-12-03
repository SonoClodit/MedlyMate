// Sentieri: i collegamenti tra il viale d'ingresso e ogni edificio, calcolati dalle posizioni (uguali su ogni dispositivo).
import test from 'node:test';
import assert from 'node:assert/strict';
import { CELLE, CORPO, INGRESSO, AREA, PIANO_BASE, rettangolo, percorsi } from '../src/core/terreno.js';

const tutti = () => Object.entries(PIANO_BASE).map(([id, p]) => ({ id, ...rettangolo(id, p) }));
const dentro = (q, c, r) => c >= q.c0 && c < q.c1 && r >= q.r0 && r < q.r1;

test('percorsi: con tutti i 42 edifici ognuno è collegato al viale e nessun sentiero attraversa un edificio o il corpo', () => {
  const rett = tutti();
  const { celle, isolati } = percorsi(rett);
  assert.deepEqual(isolati, []);
  assert.ok(celle.length > 0);
  for (const { c, r } of celle) {
    assert.ok(c >= 0 && r >= 0 && c < CELLE && r < CELLE);
    assert.equal(dentro(CORPO, c, r), false, 'non sul corpo');
    assert.equal(dentro(INGRESSO, c, r), false, 'il viale è già disegnato');
    assert.equal(rett.some((q) => dentro(q, c, r)), false, 'non dentro un edificio');
  }
});

test('percorsi: ogni edificio tocca un sentiero o il viale, e tutto il sentiero è collegato al viale', () => {
  const rett = tutti();
  const { celle } = percorsi(rett);
  const s = new Set(celle.map(({ c, r }) => `${c},${r}`));
  const cammino = (c, r) => s.has(`${c},${r}`) || dentro(INGRESSO, c, r);
  for (const q of rett) {
    let tocca = false;
    for (let c = q.c0; c < q.c1; c++) tocca ||= cammino(c, q.r0 - 1) || cammino(c, q.r1);
    for (let r = q.r0; r < q.r1; r++) tocca ||= cammino(q.c0 - 1, r) || cammino(q.c1, r);
    assert.ok(tocca, q.id);
  }
  const visti = new Set(); const coda = [];
  for (let r = INGRESSO.r0; r < INGRESSO.r1; r++) for (let c = INGRESSO.c0; c < INGRESSO.c1; c++) { visti.add(`${c},${r}`); coda.push([c, r]); }
  while (coda.length) { const [c, r] = coda.pop(); for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = `${c + dc},${r + dr}`; if (!visti.has(k) && s.has(k)) { visti.add(k); coda.push([c + dc, r + dr]); } } }
  for (const k of s) assert.ok(visti.has(k), `sentiero scollegato ${k}`);
});

test('percorsi: stesso risultato in qualunque ordine di lettura, e senza edifici non c’è nessun sentiero', () => {
  const rett = tutti();
  const a = percorsi(rett), b = percorsi([...rett].reverse());
  assert.deepEqual(a, b);
  assert.deepEqual(percorsi([]).celle, []);
});

test('percorsi: un edificio chiuso da altri è dichiarato isolato, non nascosto', () => {
  const x = { id: 'x', c0: 5, r0: 5, c1: 7, r1: 7 };
  const muro = [{ id: 'm1', c0: 4, r0: 4, c1: 8, r1: 5 }, { id: 'm2', c0: 4, r0: 7, c1: 8, r1: 8 }, { id: 'm3', c0: 4, r0: 5, c1: 5, r1: 7 }, { id: 'm4', c0: 7, r0: 5, c1: 8, r1: 7 }];
  const { isolati } = percorsi([x, ...muro]);
  assert.ok(isolati.includes('x'));
  assert.ok(AREA.c0 === 1);
});
