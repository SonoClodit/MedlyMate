import test from 'node:test';
import assert from 'node:assert/strict';
import { REPARTI, STADI } from '../src/core/ospedale.js';
import { ZONE, zonaDi, PRINCIPALI_MEDICINA, PRINCIPALI_ODONTOIATRIA, principali, PREREQUISITI, SINERGIE, principaliRichiesti, stadioRaggiunto, completato } from '../src/core/progressione.js';

const ids = REPARTI.map((r) => r.id); const st = (id) => STADI.findIndex((s) => s.id === REPARTI.find((r) => r.id === id).stadio);

test('22 principali per corso, tutti nel catalogo, senza doppioni', () => {
  for (const set of [PRINCIPALI_MEDICINA, PRINCIPALI_ODONTOIATRIA]) {
    assert.equal(set.length, 22); assert.equal(new Set(set).size, 22);
    assert.ok(set.every((x) => ids.includes(x)));
  }
  assert.equal(ids.length, 41);
});

test('ogni reparto sta in una sola zona e le 9 zone coprono tutti i 41 reparti', () => {
  assert.equal(Object.keys(ZONE).length, 9);
  const tutti = Object.values(ZONE).flatMap((z) => z.reparti);
  assert.equal(tutti.length, 41); assert.equal(new Set(tutti).size, 41);
  assert.ok(ids.every((id) => zonaDi(id)));
  assert.deepEqual(Object.values(ZONE).map((z) => z.reparti.length), [3, 6, 8, 6, 4, 4, 5, 2, 3]);
});

test('i prerequisiti esistono, non sono circolari e non stanno in uno stadio successivo', () => {
  for (const [id, p] of Object.entries(PREREQUISITI)) {
    assert.ok(ids.includes(id) && ids.includes(p), id);
    assert.ok(st(p) <= st(id), `${id} dopo ${p}`);
    let x = p; const visti = new Set([id]);
    while (x) { assert.ok(!visti.has(x), `ciclo su ${id}`); visti.add(x); x = PREREQUISITI[x]; }
  }
});

test('un principale dipende solo da principali, in entrambi i corsi: i secondari non bloccano mai la progressione', () => {
  for (const corso of ['medicina', 'odontoiatria']) {
    const P = principali(corso);
    for (const id of P) assert.ok(!PREREQUISITI[id] || P.includes(PREREQUISITI[id]), `${corso}: ${id} dipende da ${PREREQUISITI[id]}`);
  }
});

test('principali per stadio: 2, 3, 5, 5, 4, 3 per Medicina', () => {
  const per = STADI.map((_, i) => PRINCIPALI_MEDICINA.filter((x) => st(x) === i).length);
  assert.deepEqual(per, [2, 3, 5, 5, 4, 3]);
});

test('Odontoiatria: stesso totale, reparti odontoiatrici principali, nessuno stadio senza principali', () => {
  for (const x of ['odontoiatria', 'ortodonzia', 'endodonzia', 'protesi-dentaria']) assert.ok(PRINCIPALI_ODONTOIATRIA.includes(x));
  const per = STADI.map((_, i) => PRINCIPALI_ODONTOIATRIA.filter((x) => st(x) === i).length);
  assert.equal(per.reduce((a, b) => a + b, 0), 22);
  assert.ok(per.every((n) => n > 0));
});

test('regola degli stadi: contano solo i principali, nessuno stallo, e i secondari non fanno salire', () => {
  for (const corso of ['medicina', 'odontoiatria']) {
    // costruendo tutti i principali di ogni stadio si arriva allo stadio dopo (con il livello giusto): nessuno stallo
    for (let i = 0; i < STADI.length - 1; i++) {
      const richiesti = principaliRichiesti(i + 1, corso);
      assert.ok(richiesti.every((x) => st(x) <= i));
      assert.equal(stadioRaggiunto(richiesti, STADI[i + 1].livello, corso), i + 1);
    }
    const soloSecondari = REPARTI.filter((r) => !principali(corso).includes(r.id)).map((r) => r.id);
    assert.equal(stadioRaggiunto(soloSecondari, 99, corso), 0);
    assert.equal(stadioRaggiunto(principali(corso).slice(0, 2), 2, corso), 0);   // livello insufficiente
    assert.equal(completato(principali(corso), corso), true);
    assert.equal(completato(soloSecondari, corso), false);
  }
});

test('sinergie: coppie di reparti esistenti, diversi, senza doppioni', () => {
  const viste = new Set();
  for (const [a, b] of SINERGIE) {
    assert.ok(ids.includes(a) && ids.includes(b) && a !== b);
    const k = [a, b].sort().join('|'); assert.ok(!viste.has(k), k); viste.add(k);
  }
});
