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
    assert.ok(STADI[i].reparti > STADI[i - 1].reparti, 'servono sempre più reparti');
    // i reparti richiesti si possono costruire con gli stadi già raggiunti
    const costruibili = REPARTI.filter((r) => STADI.findIndex((x) => x.id === r.stadio) < i).length;
    assert.ok(STADI[i].reparti <= costruibili, `${STADI[i].id}: ${STADI[i].reparti} reparti su ${costruibili} costruibili`);
  }
  assert.equal(STADI[0].reparti, 0);
  assert.ok(REPARTI.length >= 10);
  for (const r of REPARTI) {
    assert.ok(STADI.some((s) => s.id === r.stadio), r.id);
    assert.ok(r.costo > 0 && r.nome && r.colore, r.id);
  }
  assert.equal(new Set(REPARTI.map((r) => r.id)).size, REPARTI.length);
});

test('statoOspedale: si parte da ambulatorio, lo stato si ricava dagli acquisti', () => {
  const s0 = statoOspedale(OSPEDALE_INIZIALE);
  assert.deepEqual({ ...s0, prossimo: undefined }, { stadio: 'ambulatorio', indiceStadio: 0, reparti: [], speciali: [], spesi: 0, nome: 'Il mio ospedale', facciata: 'acciaio', prossimo: undefined });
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

// Lo stadio non si compra: sale da solo quando ci sono il livello dello studente e i reparti costruiti.
const costruisci = (ids) => ids.reduce((o, id) => acquista(o, { tipo: 'reparto', id }, { guadagnati: 1e6, livello: 99 }, quando).ospedale, OSPEDALE_INIZIALE);
const dello = (stadio) => REPARTI.filter((r) => r.stadio === stadio).map((r) => r.id);

test('lo stadio sale da solo con livello e reparti costruiti, non si compra', () => {
  const [, poli, clinica] = STADI;
  const tre = costruisci(dello('ambulatorio').slice(0, poli.reparti));
  assert.equal(statoOspedale(tre, poli.livello).stadio, 'poliambulatorio');
  assert.equal(statoOspedale(tre, poli.livello - 1).stadio, 'ambulatorio', 'manca il livello');
  const due = costruisci(dello('ambulatorio').slice(0, poli.reparti - 1));
  assert.equal(statoOspedale(due, 99).stadio, 'ambulatorio', 'mancano i reparti');
  // con livello alto e reparti per la clinica si arriva alla clinica, uno stadio alla volta
  const tanti = costruisci([...dello('ambulatorio'), ...dello('poliambulatorio')].slice(0, clinica.reparti));
  assert.equal(statoOspedale(tanti, 99).stadio, 'clinica');
  assert.equal(acquista(OSPEDALE_INIZIALE, { tipo: 'stadio', id: 'poliambulatorio' }, ricco, quando).errore, 'Gli stadi non si comprano: arrivano con il livello e i reparti');
});

test('il prossimo stadio: che cosa manca, in chiaro', () => {
  const p = statoOspedale(costruisci(dello('ambulatorio').slice(0, 1)), 2).prossimo;
  assert.equal(p.id, 'poliambulatorio');
  assert.equal(p.mancaLivello, 1);
  assert.equal(p.mancanoReparti, 2);
  assert.equal(statoOspedale(costruisci([...dello('ambulatorio'), ...dello('poliambulatorio'), ...dello('clinica'), ...dello('zona'), ...dello('regionale')]), 99).prossimo, null);
});

test('chi aveva già comprato uno stadio lo tiene e riprende i MedlyPoints spesi', () => {
  const vecchio = { ...OSPEDALE_INIZIALE, acquisti: [{ id: 'stadio:poliambulatorio', tipo: 'stadio', voce: 'poliambulatorio', costo: 400, quando }] };
  const s = statoOspedale(vecchio, 1);
  assert.equal(s.stadio, 'poliambulatorio', 'non si torna indietro');
  assert.equal(s.spesi, 0, 'gli stadi sono gratis: i punti tornano');
  assert.equal(saldo(500, vecchio), 500);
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
  assert.equal(d.some((x) => x.tipo === 'stadio'), false, 'nel negozio ci sono solo reparti');
  assert.equal(d.find((x) => x.tipo === 'reparto' && x.stadio === 'clinica').stato, 'stadio');
  const ok = disponibili(OSPEDALE_INIZIALE, { guadagnati: lab.costo, livello: 1 });
  assert.equal(ok.find((x) => x.id === lab.id).stato, 'pronto');
});

test('personalizza: nome e facciata, gratis, con controlli', () => {
  assert.equal(personalizza(OSPEDALE_INIZIALE, { nome: '  San Giusto  ' }).ospedale.nome, 'San Giusto');
  assert.equal(personalizza(OSPEDALE_INIZIALE, { nome: '' }).errore, 'Scrivi un nome');
  assert.equal(personalizza(OSPEDALE_INIZIALE, { nome: 'x'.repeat(41) }).errore, 'Da 2 a 40 caratteri');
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
  const FASCE = { ambulatorio: [200, 270], poliambulatorio: [350, 500], clinica: [580, 680], zona: [660, 790], regionale: [860, 870], policlinico: [870, 870] };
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

// Acquisto immediato con i punti da Focus (conto.saldo già calcolato): stadio solo con livello E numero di reparti.
test('acquisto immediato con saldo da Focus: serve il saldo del conto, non i punti guadagnati in totale', () => {
  const povero = { guadagnati: 10_000, livello: 30, saldo: 0 };
  const primo = REPARTI.find((r) => r.stadio === 'ambulatorio');
  assert.equal(acquista(OSPEDALE_INIZIALE, { tipo: 'reparto', id: primo.id }, povero, quando).errore.includes('Ti mancano'), true);
  const r = acquista(OSPEDALE_INIZIALE, { tipo: 'reparto', id: primo.id }, { guadagnati: 0, livello: 1, saldo: primo.costo }, quando);
  assert.equal(r.errore, null);
  assert.equal(r.ospedale.acquisti[0].focus, true, 'segnato come pagato con i punti da Focus');
  assert.equal(r.ospedale.progetti, undefined, 'nessun cantiere: il reparto c’è subito');
  assert.deepEqual(statoOspedale(r.ospedale, 1).reparti, [primo.id]);
  // il vecchio conto (senza saldo) continua a funzionare come prima
  assert.equal(acquista(OSPEDALE_INIZIALE, { tipo: 'reparto', id: primo.id }, { guadagnati: primo.costo, livello: 1 }, quando).ospedale.acquisti[0].focus, undefined);
});

test('stadio: servono insieme il livello richiesto e il numero di reparti, uno senza l’altro non basta', () => {
  const prossimo = STADI[1];
  const costruibili = REPARTI.filter((r) => r.stadio === 'ambulatorio').slice(0, prossimo.reparti);
  const con = (n) => ({ acquisti: costruibili.slice(0, n).map((r) => ({ id: `reparto:${r.id}`, tipo: 'reparto', voce: r.id, costo: r.costo, quando })) });
  assert.equal(statoOspedale(con(prossimo.reparti), prossimo.livello - 1).stadio, 'ambulatorio', 'reparti ma livello basso');
  assert.equal(statoOspedale(con(prossimo.reparti - 1), prossimo.livello + 10).stadio, 'ambulatorio', 'livello ma reparti pochi');
  const ok = statoOspedale(con(prossimo.reparti), prossimo.livello);
  assert.equal(ok.stadio, prossimo.id);
  assert.equal(ok.prossimo.mancaLivello, STADI[2].livello - prossimo.livello);
  assert.equal(statoOspedale(con(2), 1).prossimo.mancanoReparti, prossimo.reparti - 2);
});
