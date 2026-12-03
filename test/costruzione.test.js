import test from 'node:test';
import assert from 'node:assert/strict';
import { COSTRUTTORI, ORA, GIORNO, durataMs, requisitoPotenziamentoMin, nuovoProgetto, avviaProgetto, progettiInCorso, completati, costruttoriLiberi, puoPotenziare } from '../src/core/costruzione.js';

test('costruttori per stadio: 1, 2, 2, 3, 3, 4', () => assert.deepEqual(COSTRUTTORI, [1, 2, 2, 3, 3, 4]));

test('durate dei reparti per stadio: 0,5 / 1 / 1 / 2 / 2 / 3 giorni', () => {
  assert.deepEqual([0, 1, 2, 3, 4, 5].map((i) => durataMs({ tipo: 'reparto', stadio: i }) / GIORNO), [0.5, 1, 1, 2, 2, 3]);
});
test('lavori piccoli 0–2 ore, grandi opere 3–7 giorni; i potenziamenti durano di più del reparto', () => {
  const sp = durataMs({ tipo: 'spostamento', stadio: 3 }); assert.ok(sp >= 0 && sp <= 2 * ORA);
  for (let i = 0; i < 6; i++) { const g = durataMs({ tipo: 'grande-opera', stadio: i }); assert.ok(g >= 3 * GIORNO && g <= 7 * GIORNO); }
  assert.ok(durataMs({ tipo: 'potenziamento', stadio: 2, livello: 3 }) > durataMs({ tipo: 'potenziamento', stadio: 2, livello: 2 }));
});
test('le sinergie accorciano la durata fino al 30%, mai di più', () => {
  const base = durataMs({ tipo: 'reparto', stadio: 4 });
  assert.equal(durataMs({ tipo: 'reparto', stadio: 4, sinergie: 2 }), base * 0.8);
  assert.equal(durataMs({ tipo: 'reparto', stadio: 4, sinergie: 8 }), base * 0.7);
});

test('un progetto ha id, inizio, fine dai timestamp, e non si ferma se l’app resta chiusa', () => {
  const p = nuovoProgetto({ id: 'p1', tipo: 'reparto', reparto: 'radiologia', stadio: 1 }, 1000);
  assert.deepEqual([p.id, p.stato, p.inizio, p.fine], ['p1', 'incorso', 1000, 1000 + GIORNO]);
  assert.equal(progettiInCorso([p], p.fine - 1).length, 1);
  assert.equal(progettiInCorso([p], p.fine).length, 0);          // nessun controllo dell'attività: conta solo l'orologio
  assert.equal(completati([p], p.fine + 10 * GIORNO).length, 1);
});

test('si avviano solo quanti costruttori ci sono: il resto aspetta, senza perdere nulla', () => {
  let progetti = [];
  for (let i = 0; i < 2; i++) { const r = avviaProgetto(progetti, { id: `p${i}`, tipo: 'reparto', reparto: `r${i}`, stadio: 0 }, 0, 1); assert.equal(r.errore, null); progetti = r.progetti; }
  const terzo = avviaProgetto(progetti, { id: 'p2', tipo: 'reparto', reparto: 'r2', stadio: 0 }, 0, 1);
  assert.ok(terzo.errore); assert.equal(terzo.progetti, progetti);
  assert.equal(costruttoriLiberi(progetti, 0, 1), 0);
  assert.equal(costruttoriLiberi(progetti, 0, 3), 1);               // con uno stadio più alto ce ne sono di più
  assert.equal(avviaProgetto(progetti, { id: 'p3', tipo: 'reparto', reparto: 'r3', stadio: 0 }, 0, 3).errore, null);
});
test('un progetto concluso libera il costruttore', () => {
  const a = avviaProgetto([], { id: 'a', tipo: 'reparto', reparto: 'x', stadio: 0 }, 0, 0).progetti;
  assert.equal(costruttoriLiberi(a, 0, 0), 0);
  assert.equal(costruttoriLiberi(a, 0.5 * GIORNO, 0), 1);
});
test('lo stesso id non si avvia due volte', () => {
  const a = avviaProgetto([], { id: 'a', tipo: 'reparto', reparto: 'x', stadio: 5 }, 0, 5);
  assert.deepEqual(avviaProgetto(a.progetti, { id: 'a', tipo: 'reparto', reparto: 'x', stadio: 5 }, 10, 5).progetti, a.progetti);
});

test('potenziamento: servono ore di Focus effettivo dopo la costruzione, crescenti con lo stadio e col livello, mai punti', () => {
  assert.equal(requisitoPotenziamentoMin(0, 2), 5 * 60);
  assert.equal(requisitoPotenziamentoMin(0, 3), 10 * 60);
  assert.equal(requisitoPotenziamentoMin(5, 2), 17.5 * 60);
  assert.equal(requisitoPotenziamentoMin(5, 3), 35 * 60);
  assert.equal(puoPotenziare({ stadio: 1, livello: 1, focusMinDopo: 8 * 60 }).ok, true);
  const no = puoPotenziare({ stadio: 1, livello: 1, focusMinDopo: 60 }); assert.equal(no.ok, false); assert.ok(no.mancanoMin > 0);
  assert.equal(puoPotenziare({ stadio: 1, livello: 3, focusMinDopo: 99999 }).ok, false);   // livello massimo 3
});
