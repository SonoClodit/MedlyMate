// Coerenza tra acquisti, progetti a tempo, costruttori, stadi e sinergie dopo T (Fase C, 03/12/2026).
import test from 'node:test';
import assert from 'node:assert/strict';
import { REPARTI, STADI, OSPEDALE_INIZIALE } from '../src/core/ospedale.js';
import { principali, PREREQUISITI, ePrincipale, completato } from '../src/core/progressione.js';
import { GIORNO, COSTRUTTORI } from '../src/core/costruzione.js';
import { contoOspedale, acquistaFocus, costruitiFocus } from '../src/core/economia.js';

const T = Date.parse('2026-12-10T00:00:00Z');
const idxStadio = (id) => STADI.findIndex((s) => s.id === REPARTI.find((r) => r.id === id).stadio);
const conto = (o, adesso, corso, punti = 1e6) => contoOspedale({ attivazione: T, adesso, ospedale: o, storici: 0, puntiFocus: punti, corso });

// Gioca da zero con punti illimitati: ogni passo compra un reparto principale possibile, aspettando la fine dei lavori se serve.
function simula(corso, soloPrincipali = true) {
  let o = { ...OSPEDALE_INIZIALE, acquisti: [], progetti: [] };
  let adesso = T + GIORNO; let passi = 0; const ordine = [];
  const bersagli = soloPrincipali ? principali(corso) : REPARTI.map((r) => r.id);
  while (!bersagli.every((id) => costruitiFocus(o, adesso).includes(id)) && passi++ < 2000) {
    // il livello cresce da solo con i punti: qui lo si lascia a 1 + punti/200 con tanti punti, quindi è sempre sufficiente
    const c = contoOspedale({ attivazione: T, adesso, ospedale: o, storici: 0, puntiFocus: 200 * 60 + o.acquisti.reduce((t, a) => t + a.costo, 0), corso });
    const pronto = bersagli.filter((id) => !o.acquisti.some((a) => a.voce === id)).find((id) => !acquistaFocus(o, id, c, adesso, `p${passi}`).errore);
    if (pronto) { o = acquistaFocus(o, pronto, c, adesso, `p${passi}`).ospedale; ordine.push(pronto); } else adesso += 6 * 3600000; // attende un costruttore
  }
  return { o, adesso, ordine, finito: bersagli.every((id) => costruitiFocus(o, adesso).includes(id)) };
}

for (const corso of ['medicina', 'odontoiatria']) {
  test(`${corso}: tutti i principali si raggiungono comprando solo principali (nessun secondario blocca)`, () => {
    const r = simula(corso, true);
    assert.ok(r.finito, 'la progressione si è bloccata');
    assert.ok(completato(costruitiFocus(r.o, r.adesso), corso));
    assert.ok(r.ordine.every((id) => ePrincipale(id, corso)));
  });
  test(`${corso}: anche tutto il catalogo si raggiunge`, () => {
    const r = simula(corso, false);
    assert.ok(r.finito);
  });
  test(`${corso}: nessun acquisto salta stadio, prerequisito o costruttori nell'ordine seguito`, () => {
    const r = simula(corso, false);
    const visti = new Set();
    for (const id of r.ordine) {
      const pre = PREREQUISITI[id];
      if (pre) assert.ok(visti.has(pre), `${id} comprato senza ${pre}`);
      visti.add(id);
    }
  });
}

test('a ogni avvio i cantieri in corso non superano i costruttori dello stadio di quel momento', () => {
  const r = simula('medicina', false);
  for (const p of r.o.progetti) {
    const stadio = conto(r.o, p.inizio, 'medicina').stadio;
    const insieme = r.o.progetti.filter((q) => q.inizio <= p.inizio && q.fine > p.inizio).length;
    assert.ok(insieme <= COSTRUTTORI[stadio], `${p.reparto}: ${insieme} cantieri con ${COSTRUTTORI[stadio]} costruttori`);
  }
});

test('un acquisto rifiutato non cambia né ospedale né saldo (nessun addebito parziale)', () => {
  const o = { ...OSPEDALE_INIZIALE, acquisti: [] };
  const c = conto(o, T + GIORNO, 'medicina', 100);
  const r = acquistaFocus(o, 'laboratorio', c, T + GIORNO, 'x');
  assert.ok(r.errore); assert.equal(r.ospedale, o);
});

test('chi aveva già reparti e stadio non perde nulla all’attivazione', () => {
  const ids = REPARTI.filter((r) => idxStadio(r.id) <= 2).slice(0, 12).map((r) => r.id);
  const o = { ...OSPEDALE_INIZIALE, acquisti: ids.map((id) => ({ id: `reparto:${id}`, tipo: 'reparto', voce: id, costo: 300, quando: '2026-11-01T00:00:00Z' })) };
  const prima = contoOspedale({ attivazione: null, adesso: T + GIORNO, ospedale: o, puntiLegacy: 5000, livelloLegacy: 26, corso: 'medicina' });
  const dopo = contoOspedale({ attivazione: T, adesso: T + GIORNO, ospedale: o, storici: 5000, puntiFocus: 0, corso: 'medicina' });
  assert.ok(dopo.stadio >= prima.stadio);
  assert.deepEqual(new Set(dopo.costruiti), new Set(ids));
  assert.equal(dopo.livello, prima.livello);
  assert.equal(dopo.saldo, 0);
});
