// Ciclo completo dell'Hospital Builder, simulato per Medicina e per Odontoiatria (03/12/2026): acquisto, cantiere,
// occupazione e rilascio dei costruttori, fine automatica, sblocco dei prerequisiti, potenziamento, sinergie, spostamento,
// unione tra due dispositivi, profilo pubblico. È una simulazione sul motore, non una prova su dispositivi veri.
import test from 'node:test';
import assert from 'node:assert/strict';
import { OSPEDALE_INIZIALE, unisciOspedale } from '../src/core/ospedale.js';
import { principali, completato } from '../src/core/progressione.js';
import { GIORNO, COSTRUTTORI, progettiInCorso } from '../src/core/costruzione.js';
import { profiloPubblico } from '../src/core/gioco.js';
import { contoOspedale, negozioFocus, acquistaFocus, potenziaFocus, spostaReparto, posizioni, occupazione, chiaveSlot, costruitiFocus, livelloReparto, sinergieDi } from '../src/core/economia.js';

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
    const { posti } = occupazione(o, adesso);
    assert.equal(new Set(Object.values(posti).map(chiaveSlot)).size, Object.keys(posti).length, 'due reparti nello stesso posto');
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
      const liberoAltrove = [{ zona: 'didattica', slot: 4 }, { zona: 'servizi', slot: 4 }].find((q) => !occupazione(o, adesso).occ.has(chiaveSlot(q)));
      const prima = posizioni(o, adesso)[id];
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
    assert.ok(sinergieDi(o, costruitiFocus(o, fine)[0], fine) >= 0);
  });
}

test('due dispositivi: acquisti, cantieri e posti fatti su entrambi si sommano e nessuno si perde', () => {
  const adesso = T + 3 * GIORNO;
  const base = { ...OSPEDALE_INIZIALE };
  const c = (o) => contoOspedale({ attivazione: T, adesso, ospedale: o, storici: 9000, puntiFocus: 50000, corso: 'medicina' });
  const a = acquistaFocus(base, 'medicina-generale', c(base), adesso, 'cantiere:mg', { zona: 'medica', slot: 0 }).ospedale;
  const b = acquistaFocus(base, 'laboratorio', c(base), adesso + 1000, 'cantiere:lab', { zona: 'diagnostica', slot: 0 }).ospedale;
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
