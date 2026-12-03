// Ciclo completo dell'Hospital Builder, simulato per Medicina e per Odontoiatria (03/12/2026): acquisto, cantiere,
// occupazione e rilascio dei costruttori, fine automatica, sblocco dei prerequisiti, potenziamento, sinergie, spostamento,
// unione tra due dispositivi, profilo pubblico. È una simulazione sul motore, non una prova su dispositivi veri.
import test from 'node:test';
import assert from 'node:assert/strict';
import { OSPEDALE_INIZIALE, unisciOspedale } from '../src/core/ospedale.js';
import { principali, completato } from '../src/core/progressione.js';
import { GIORNO, COSTRUTTORI, progettiInCorso } from '../src/core/costruzione.js';
import { profiloPubblico } from '../src/core/gioco.js';
import { contoOspedale, negozioFocus, acquistaFocus, potenziaFocus, spostaReparto, posizioni, occupazione, ingombri, costruitiFocus, livelloReparto, sinergieDi } from '../src/core/economia.js';
import { validaPosizione, liberoDuro, AREA, CELLE } from '../src/core/terreno.js';

const T = Date.parse('2026-12-10T00:00:00Z');
const PUNTI_GIORNO = 60; // 3 ore di Focus al giorno

function simula(corso) {
  let o = OSPEDALE_INIZIALE;
  let focus = 0, ultimoStadio = 0, potenziato = false, spostato = false;
  const log = [];
  for (let g = 0; g < 900 && !completato(costruitiFocus(o, T + g * GIORNO), corso); g++) {
    const adesso = T + g * GIORNO + 8 * 3600000;
    focus += PUNTI_GIORNO;
    for (let k = 0; k < 6; k++) { // più acquisti nello stesso giorno, finché si può
      const c = contoOspedale({ attivazione: T, adesso, ospedale: o, storici: 0, puntiFocus: focus, corso });
      const voce = negozioFocus({ ospedale: o, conto: c, adesso }).filter((x) => x.tipo === 'reparto' && x.stato === 'pronto' && principali(corso).includes(x.id)).sort((a, b) => a.costo - b.costo)[0];
      if (!voce) break;
      const r = acquistaFocus(o, voce.id, c, adesso, `cantiere:${voce.id}:${adesso}`);
      assert.equal(r.errore, null, `${corso}: acquisto di ${voce.id}`);
      o = r.ospedale;
      const dopo = contoOspedale({ attivazione: T, adesso, ospedale: o, storici: 0, puntiFocus: focus, corso });
      assert.ok(progettiInCorso(o.progetti, adesso).length <= COSTRUTTORI[dopo.stadio], 'più cantieri dei costruttori');
      assert.ok(!costruitiFocus(o, adesso).includes(voce.id), 'il reparto conta prima della fine dei lavori');
      log.push(voce.id);
    }
    const c = contoOspedale({ attivazione: T, adesso, ospedale: o, storici: 0, puntiFocus: focus, corso });
    assert.ok(c.stadio >= ultimoStadio, 'lo stadio non scende mai'); ultimoStadio = c.stadio;
    const { posti, lista } = occupazione(o, adesso);
    for (const [pid, q] of Object.entries(posti)) assert.equal(liberoDuro(pid, q, lista).ok, true, `${pid}: posto non valido o in collisione`);
    // un potenziamento e uno spostamento, la prima volta che si può
    const fatti = costruitiFocus(o, adesso).filter((id) => id !== 'giardino' && id !== 'eliporto');
    if (!potenziato && fatti.length && c.costruttoriLiberi > 0) {
      const id = fatti[0];
      assert.ok(potenziaFocus({ ospedale: o, id, focusMinDopo: 0, adesso, stadioOspedale: c.stadio, idProgetto: 'x' }).errore, 'potenziamento senza ore di Focus');
      const r = potenziaFocus({ ospedale: o, id, focusMinDopo: 100000, adesso, stadioOspedale: c.stadio, idProgetto: `pot:${id}` });
      assert.equal(r.errore, null); o = r.ospedale; potenziato = true;
      assert.equal(livelloReparto(o, id, adesso), 1, 'il livello sale solo a lavori finiti');
      assert.equal(livelloReparto(o, id, adesso + 400 * GIORNO), 2);
    } else if (!spostato && fatti.length > 1 && c.costruttoriLiberi > 0) {
      const id = fatti.at(-1);
      const prima = posizioni(o, adesso)[id];
      const altri = ingombri(o, adesso).filter((x) => x.id !== id);
      let liberoAltrove = null;
      for (let r = AREA.r0; r < CELLE && !liberoAltrove; r++) for (let c = AREA.c0; c < CELLE && !liberoAltrove; c++) {
        const q = { c, r, rot: 0 };
        if ((c !== prima.c || r !== prima.r || prima.rot) && validaPosizione(id, q, altri).ok) liberoAltrove = q;
      }
      assert.ok(liberoAltrove, 'nessun posto libero dove spostare');
      const r = spostaReparto({ ospedale: o, id, a: liberoAltrove, conto: c, adesso, idProgetto: `sp:${id}` });
      assert.equal(r.errore, null); o = r.ospedale; spostato = true;
      const durata = o.progetti.at(-1).fine - adesso; // allo stadio 0 lo spostamento è istantaneo
      assert.deepEqual(posizioni(o, adesso)[id], durata > 0 ? prima : liberoAltrove, 'durante lo spostamento resta dov’è (se c’è durata)');
      assert.deepEqual(posizioni(o, adesso + 400 * GIORNO)[id], liberoAltrove, 'a lavori finiti è nel posto nuovo');
      assert.equal(o.acquisti.filter((a) => a.voce === id).length, 1, 'lo spostamento non duplica né perde l’acquisto');
    }
    // l'altro dispositivo vede lo stesso ospedale, e unire non perde nulla
    const unito = unisciOspedale(o, o);
    assert.equal(unito.acquisti.length, o.acquisti.length);
    assert.equal((unito.progetti ?? []).length, (o.progetti ?? []).length);
  }
  return { o, log, potenziato, spostato, focus };
}

for (const corso of ['medicina', 'odontoiatria']) {
  test(`ciclo completo ${corso}: tutti i reparti principali si raggiungono rispettando costruttori, prerequisiti e posti`, () => {
    const { o, log, potenziato, spostato } = simula(corso);
    const fine = T + 1000 * GIORNO;
    assert.ok(completato(costruitiFocus(o, fine), corso), 'non tutti i principali costruiti');
    assert.ok(log.length >= principali(corso).length - 2);
    assert.ok(potenziato && spostato, 'potenziamento e spostamento non provati');
    for (const id of principali(corso)) assert.ok(costruitiFocus(o, fine).includes(id), `${id} mancante`);
    assert.ok(Array.isArray(sinergieDi(o, costruitiFocus(o, fine)[0], fine)));
  });
}

test('due dispositivi: acquisti, cantieri e posti fatti su entrambi si sommano e nessuno si perde', () => {
  const adesso = T + 3 * GIORNO;
  const base = { ...OSPEDALE_INIZIALE };
  const c = (o) => contoOspedale({ attivazione: T, adesso, ospedale: o, storici: 9000, puntiFocus: 50000, corso: 'medicina' });
  const a = acquistaFocus(base, 'medicina-generale', c(base), adesso, 'cantiere:mg', { c: 3, r: 3, rot: 0 }).ospedale;
  const b = acquistaFocus(base, 'laboratorio', c(base), adesso + 1000, 'cantiere:lab', { c: 10, r: 3, rot: 0 }).ospedale;
  const u = unisciOspedale(a, b);
  assert.deepEqual(u.acquisti.map((x) => x.voce).sort(), ['laboratorio', 'medicina-generale']);
  assert.equal(u.progetti.length, 2);
  assert.deepEqual(Object.keys(u.mappa).sort(), ['laboratorio', 'medicina-generale']);
  assert.deepEqual(unisciOspedale(b, a).acquisti.map((x) => x.voce).sort(), ['laboratorio', 'medicina-generale']);
});

test('profilo pubblico: gli amici vedono solo i reparti finiti, mai quelli in cantiere, e nessun dato di studio', () => {
  const adesso = T + 3 * GIORNO;
  const c0 = contoOspedale({ attivazione: T, adesso, ospedale: OSPEDALE_INIZIALE, storici: 9000, puntiFocus: 50000, corso: 'medicina' });
  const o = acquistaFocus(OSPEDALE_INIZIALE, 'medicina-generale', c0, adesso, 'cantiere:mg').ospedale;
  const finiti = costruitiFocus(o, adesso);
  const pubblico = { ...o, acquisti: o.acquisti.filter((x) => x.tipo !== 'reparto' || finiti.includes(x.voce)) };
  const p = profiloPubblico({ nomeUtente: 'prova', ospedale: pubblico, punti: 100, livello: 2 });
  assert.ok(!p.reparti.includes('medicina-generale'), 'cantiere visibile agli amici');
  assert.deepEqual(Object.keys(p).sort(), ['facciata', 'in_classifica', 'livello', 'nome_ospedale', 'nome_utente', 'punti', 'reparti', 'stadio']);
  const dopo = profiloPubblico({ nomeUtente: 'prova', ospedale: { ...o, acquisti: o.acquisti }, punti: 100, livello: 2 });
  assert.ok(dopo.reparti.includes('medicina-generale'));
});

test('acquisto contemporaneo dello stesso reparto da due dispositivi: un solo acquisto e un solo cantiere (un solo costruttore occupato)', () => {
  const adesso = T + 3 * GIORNO;
  const c = (o) => contoOspedale({ attivazione: T, adesso, ospedale: o, storici: 9000, puntiFocus: 50000, corso: 'medicina' });
  const a = acquistaFocus(OSPEDALE_INIZIALE, 'medicina-generale', c(OSPEDALE_INIZIALE), adesso, `cantiere:mg:${adesso}`, { c: 3, r: 3, rot: 0 }).ospedale;
  const b = acquistaFocus(OSPEDALE_INIZIALE, 'medicina-generale', c(OSPEDALE_INIZIALE), adesso + 700, `cantiere:mg:${adesso + 700}`, { c: 8, r: 3, rot: 0 }).ospedale;
  for (const u of [unisciOspedale(a, b), unisciOspedale(b, a)]) {
    assert.equal(u.acquisti.length, 1, 'acquisto duplicato');
    assert.equal(u.progetti.filter((p) => p.tipo === 'reparto').length, 1, 'cantiere duplicato');
    assert.equal(u.progetti.length, 1);
  }
  assert.equal(unisciOspedale(a, b).progetti[0].id, unisciOspedale(b, a).progetti[0].id, 'la scelta deve essere la stessa su entrambi i dispositivi');
});

test('due reparti diversi scelti nello stesso posto da due dispositivi: dopo l’unione nessun doppione di posto', () => {
  const adesso = T + 3 * GIORNO;
  const c = (o) => contoOspedale({ attivazione: T, adesso, ospedale: o, storici: 9000, puntiFocus: 50000, corso: 'medicina' });
  const a = acquistaFocus(OSPEDALE_INIZIALE, 'medicina-generale', c(OSPEDALE_INIZIALE), adesso, 'p1', { c: 3, r: 3, rot: 0 }).ospedale;
  const b = acquistaFocus(OSPEDALE_INIZIALE, 'laboratorio', c(OSPEDALE_INIZIALE), adesso + 5, 'p2', { c: 4, r: 4, rot: 0 }).ospedale;
  const u = unisciOspedale(a, b);
  const { posti, lista } = occupazione(u, adesso + 400 * GIORNO);
  assert.equal(Object.keys(posti).length, 2);
  for (const [pid, q] of Object.entries(posti)) assert.equal(liberoDuro(pid, q, lista).ok, true);
  assert.deepEqual(posti, occupazione(unisciOspedale(b, a), adesso + 400 * GIORNO).posti, 'i due dispositivi devono vedere gli stessi posti');
});

test('unione: posizioni e progetti uguali qualunque sia l’ordine; potenziamento fatto due volte conta una volta', () => {
  const x = { ...OSPEDALE_INIZIALE, acquisti: [{ id: 'reparto:laboratorio', tipo: 'reparto', voce: 'laboratorio', costo: 1, quando: 'a' }], mappa: { laboratorio: { c: 3, r: 3, rot: 0, quando: 10 } }, progetti: [{ id: 'pot:1', tipo: 'potenziamento', reparto: 'laboratorio', livello: 2, inizio: 100, fine: 200, stato: 'incorso' }] };
  const y = { ...x, mappa: { laboratorio: { c: 9, r: 3, rot: 0, quando: 20 } }, progetti: [{ id: 'pot:0', tipo: 'potenziamento', reparto: 'laboratorio', livello: 2, inizio: 150, fine: 250, stato: 'incorso' }] };
  assert.deepEqual(unisciOspedale(x, y), unisciOspedale(y, x));
  assert.equal(unisciOspedale(x, y).progetti.length, 1);
  assert.equal(unisciOspedale(x, y).mappa.laboratorio.c, 9, 'vale la scelta più recente');
});

test('T nullo: un ospedale senza progetti né mappa si unisce esattamente come prima (nessuna chiave nuova)', () => {
  const a = { nome: 'A', facciata: 'acciaio', acquisti: [{ id: 'reparto:laboratorio', tipo: 'reparto', voce: 'laboratorio', costo: 250, quando: '2026-11-20T10:00:00Z' }] };
  const b = { nome: 'B', facciata: 'acciaio', acquisti: [{ id: 'reparto:giardino', tipo: 'reparto', voce: 'giardino', costo: 250, quando: '2026-11-21T10:00:00Z' }] };
  const u = unisciOspedale(a, b);
  assert.deepEqual(Object.keys(u).sort(), ['acquisti', 'facciata', 'nome']);
  assert.deepEqual(u.acquisti.map((x) => x.voce), ['laboratorio', 'giardino']);
});
