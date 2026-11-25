import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  STADI, REPARTI, OSPEDALE_INIZIALE, statoOspedale, saldo, acquista, personalizza, unisciOspedale, disponibili,
} from '../src/core/ospedale.js';
import { CHIAVI_SINCRONIZZATE, unisciStati } from '../src/core/sincronia.js';

// L'ospedale dello studente: cresce da ambulatorio a policlinico con i MedlyPoints guadagnati studiando.
const quando = '2026-11-25T10:00:00.000Z';
const ricco = { guadagnati: 10_000, livello: 30 };

test('catalogo: sei stadi in ordine di livello, reparti legati a uno stadio, prezzi positivi', () => {
  assert.deepEqual(STADI.map((s) => s.id), ['ambulatorio', 'poliambulatorio', 'clinica', 'zona', 'regionale', 'policlinico']);
  for (let i = 1; i < STADI.length; i++) {
    assert.ok(STADI[i].livello > STADI[i - 1].livello);
    assert.ok(STADI[i].costo > 0);
  }
  assert.equal(STADI[0].costo, 0);
  assert.ok(REPARTI.length >= 10);
  for (const r of REPARTI) {
    assert.ok(STADI.some((s) => s.id === r.stadio), r.id);
    assert.ok(r.costo > 0 && r.nome && r.colore, r.id);
  }
  assert.equal(new Set(REPARTI.map((r) => r.id)).size, REPARTI.length);
});

test('statoOspedale: si parte da ambulatorio, lo stato si ricava dagli acquisti', () => {
  assert.deepEqual(statoOspedale(OSPEDALE_INIZIALE), { stadio: 'ambulatorio', indiceStadio: 0, reparti: [], spesi: 0, nome: 'Il mio ospedale', facciata: 'acciaio' });
  assert.deepEqual(statoOspedale(undefined).stadio, 'ambulatorio');
});

test('acquista un reparto: controlla stadio e saldo, scala le monete', () => {
  const lab = REPARTI.find((r) => r.stadio === 'ambulatorio');
  const r = acquista(OSPEDALE_INIZIALE, { tipo: 'reparto', id: lab.id }, { guadagnati: lab.costo, livello: 1 }, quando);
  assert.equal(r.errore, null);
  const s = statoOspedale(r.ospedale);
  assert.deepEqual(s.reparti, [lab.id]);
  assert.equal(s.spesi, lab.costo);
  assert.equal(saldo(lab.costo, r.ospedale), 0);
  // di nuovo: già costruito
  assert.equal(acquista(r.ospedale, { tipo: 'reparto', id: lab.id }, ricco, quando).errore, 'Questo reparto c’è già');
  // monete insufficienti: messaggio con quante mancano
  const pochi = acquista(OSPEDALE_INIZIALE, { tipo: 'reparto', id: lab.id }, { guadagnati: lab.costo - 30, livello: 1 }, quando);
  assert.equal(pochi.errore, 'Ti mancano 30 MedlyPoints');
  assert.equal(pochi.ospedale, OSPEDALE_INIZIALE);
  // reparto di uno stadio successivo
  const op = REPARTI.find((r) => r.stadio === 'clinica');
  assert.equal(acquista(OSPEDALE_INIZIALE, { tipo: 'reparto', id: op.id }, ricco, quando).errore, `Serve prima ${STADI.find((x) => x.id === 'clinica').conArticolo}`);
  assert.equal(acquista(OSPEDALE_INIZIALE, { tipo: 'reparto', id: 'inventato' }, ricco, quando).errore, 'Reparto sconosciuto');
});

test('acquista uno stadio: solo il prossimo, con il livello richiesto e le monete', () => {
  const [, poli, clinica] = STADI;
  assert.equal(acquista(OSPEDALE_INIZIALE, { tipo: 'stadio', id: clinica.id }, ricco, quando).errore, `Prima viene ${poli.conArticolo}`);
  assert.equal(acquista(OSPEDALE_INIZIALE, { tipo: 'stadio', id: poli.id }, { guadagnati: 10_000, livello: poli.livello - 1 }, quando).errore, `Si sblocca al livello ${poli.livello}`);
  const r = acquista(OSPEDALE_INIZIALE, { tipo: 'stadio', id: poli.id }, { guadagnati: poli.costo, livello: poli.livello }, quando);
  assert.equal(r.errore, null);
  assert.equal(statoOspedale(r.ospedale).stadio, poli.id);
  assert.equal(statoOspedale(r.ospedale).indiceStadio, 1);
  assert.equal(acquista(r.ospedale, { tipo: 'stadio', id: 'ambulatorio' }, ricco, quando).errore, 'Questo stadio c’è già');
});

test('saldo: guadagnati meno spesi, mai sotto zero (se si toglie una spunta dopo aver speso)', () => {
  let o = OSPEDALE_INIZIALE;
  const lab = REPARTI.find((r) => r.stadio === 'ambulatorio');
  o = acquista(o, { tipo: 'reparto', id: lab.id }, ricco, quando).ospedale;
  assert.equal(saldo(1000, o), 1000 - lab.costo);
  assert.equal(saldo(10, o), 0);
});

test('disponibili: cosa si può comprare ora e cosa manca per il resto', () => {
  const d = disponibili(OSPEDALE_INIZIALE, { guadagnati: 0, livello: 1 });
  const lab = REPARTI.find((r) => r.stadio === 'ambulatorio');
  assert.equal(d.find((x) => x.id === lab.id).stato, 'monete');
  assert.equal(d.find((x) => x.tipo === 'stadio' && x.id === 'poliambulatorio').stato, 'livello');
  assert.equal(d.find((x) => x.tipo === 'reparto' && x.stadio === 'clinica').stato, 'stadio');
  const ok = disponibili(OSPEDALE_INIZIALE, { guadagnati: lab.costo, livello: 1 });
  assert.equal(ok.find((x) => x.id === lab.id).stato, 'pronto');
});

test('personalizza: nome e facciata, gratis, con controlli', () => {
  assert.equal(personalizza(OSPEDALE_INIZIALE, { nome: '  San Giusto  ' }).ospedale.nome, 'San Giusto');
  assert.equal(personalizza(OSPEDALE_INIZIALE, { nome: '' }).errore, 'Scrivi un nome');
  assert.equal(personalizza(OSPEDALE_INIZIALE, { nome: 'x'.repeat(41) }).errore, 'Al massimo 40 caratteri');
  assert.equal(personalizza(OSPEDALE_INIZIALE, { facciata: 'rosa-shocking' }).errore, 'Facciata sconosciuta');
  assert.equal(personalizza(OSPEDALE_INIZIALE, { facciata: 'mattone' }).ospedale.facciata, 'mattone');
});

test('unisciOspedale: acquisti fatti su due dispositivi si sommano, mai doppi', () => {
  const lab = REPARTI.filter((r) => r.stadio === 'ambulatorio');
  const a = acquista(OSPEDALE_INIZIALE, { tipo: 'reparto', id: lab[0].id }, ricco, quando).ospedale;
  const b = acquista(OSPEDALE_INIZIALE, { tipo: 'reparto', id: lab[1].id }, ricco, '2026-11-25T11:00:00.000Z').ospedale;
  const u = unisciOspedale(a, b);
  assert.deepEqual(statoOspedale(u).reparti.sort(), [lab[0].id, lab[1].id].sort());
  assert.equal(statoOspedale(unisciOspedale(a, a)).reparti.length, 1);
});

test('sincronia: l’ospedale si sincronizza e si unisce come gli acquisti', () => {
  assert.ok(CHIAVI_SINCRONIZZATE.includes('ospedale'));
  const lab = REPARTI.filter((r) => r.stadio === 'ambulatorio');
  const base = { ospedale: OSPEDALE_INIZIALE };
  const locale = { ospedale: acquista(OSPEDALE_INIZIALE, { tipo: 'reparto', id: lab[0].id }, ricco, quando).ospedale };
  const remoto = { ospedale: { ...acquista(OSPEDALE_INIZIALE, { tipo: 'reparto', id: lab[1].id }, ricco, quando).ospedale, nome: 'San Giusto' } };
  const u = unisciStati(base, locale, remoto).ospedale;
  assert.equal(statoOspedale(u).reparti.length, 2);
  assert.equal(u.nome, 'San Giusto', 'il nome cambiato sull’altro dispositivo arriva');
});

// Catalogo ampliato (30 reparti progettati con ChatGPT, colori corretti per distinguersi)
const lab = (h) => { let [r, g, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v > 0.04045 ? ((v + 0.055) / 1.055) ** 2.4 : v / 12.92));
  let x = (r * 0.4124 + g * 0.3576 + b * 0.1805) / 0.95047, y = r * 0.2126 + g * 0.7152 + b * 0.0722, z = (r * 0.0193 + g * 0.1192 + b * 0.9505) / 1.08883;
  const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116); [x, y, z] = [f(x), f(y), f(z)]; return [116 * y - 16, 500 * (x - y), 200 * (y - z)]; };
const dE = (a, b) => { const [p, q] = [lab(a), lab(b)]; return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); };

test('catalogo: 41 reparti, prezzi nelle fasce del loro stadio, descrizioni brevi', () => {
  assert.equal(REPARTI.length, 41);
  const FASCE = { ambulatorio: [120, 250], poliambulatorio: [250, 400], clinica: [350, 500], zona: [450, 650], regionale: [550, 800], policlinico: [700, 1000] };
  for (const r of REPARTI) {
    const [da, a] = FASCE[r.stadio];
    assert.ok(r.costo >= da && r.costo <= a, `${r.id} ${r.costo} fuori da ${da}-${a}`);
    assert.ok(/^[a-z0-9-]+$/.test(r.id), r.id);
    assert.ok(r.descrizione && r.descrizione.length <= 70, r.id);
  }
});

test('colori dei reparti: tutti distinguibili tra loro e dall’oro dei MedlyPoints (ΔE ≥ 14)', () => {
  const colori = [...REPARTI.map((r) => [r.id, r.colore]), ['oro', '#F0B94A']];
  for (let i = 0; i < colori.length; i++) {
    for (let j = i + 1; j < colori.length; j++) {
      assert.ok(dE(colori[i][1], colori[j][1]) >= 14, `${colori[i][0]} e ${colori[j][0]} troppo simili`);
    }
  }
});
