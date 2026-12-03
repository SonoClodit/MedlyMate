// Riepilogo Focus, Turno e saldo usano lo stesso motore cumulativo; utenti senza profilo di gioco (Fase C, 03/12/2026).
import test from 'node:test';
import assert from 'node:assert/strict';
import { puntiFocus, puntiMarginali } from '../src/core/puntifocus.js';
import { storiciSenzaProfilo } from '../src/core/economia.js';

const MIN = 60000;
const T = Date.parse('2026-12-10T00:00:00+01:00');
const s = (id, giorno, h, durata, studio = durata) => { const inizio = Date.parse(`${giorno}T${h}:00+01:00`); return { id, data: giorno, inizio, fine: inizio + durata * MIN, studioMin: studio }; };

test('i punti marginali di una sessione sono la differenza del motore cumulativo, non minuti/3', () => {
  const prima = [s('a', '2026-12-11', '09:00', 10)];                    // 10 min = 3 punti (resto 1)
  const nuova = s('b', '2026-12-11', '10:00', 11);                       // cumulati 21 min = 7 punti: la sessione vale 4, non floor(11/3)=3
  assert.equal(puntiFocus(prima, { da: T }).totale, 3);
  assert.equal(puntiMarginali(prima, nuova, { da: T }), 4);
  assert.equal(puntiFocus([...prima, nuova], { da: T }).totale, 7);
});

test('marginali: stesso id già archiviato non conta due volte', () => {
  const a = s('a', '2026-12-11', '09:00', 30);
  assert.equal(puntiMarginali([a], a, { da: T }), 10);
  assert.equal(puntiMarginali([], a, { da: T }), 10);
});

test('marginali: sotto 10 minuti, prima di T e oltre il tetto giornaliero valgono 0 o solo la parte residua', () => {
  assert.equal(puntiMarginali([], s('a', '2026-12-11', '09:00', 9), { da: T }), 0);
  assert.equal(puntiMarginali([], s('a', '2026-12-09', '09:00', 60), { da: T }), 0);
  const pieno = [s('a', '2026-12-11', '06:00', 180), s('b', '2026-12-11', '09:30', 180), s('c', '2026-12-11', '13:00', 120)]; // 480 min
  assert.equal(puntiMarginali(pieno, s('d', '2026-12-11', '16:00', 60), { da: T }), 0);
});

test('marginali: la somma delle sessioni in ordine dà il totale', () => {
  const tutte = [s('a', '2026-12-11', '09:00', 20), s('b', '2026-12-11', '11:00', 25), s('c', '2026-12-12', '09:00', 40)];
  let acc = []; let somma = 0;
  for (const x of tutte) { somma += puntiMarginali(acc, x, { da: T }); acc = [...acc, x]; }
  assert.equal(somma, puntiFocus(tutte, { da: T }).totale);
});

test('senza profilo: solo lo studio prima di T, mai dopo, e nessun premio dichiarato', () => {
  const sessioni = [s('v', '2026-12-05', '09:00', 60), s('n', '2026-12-11', '09:00', 60)];
  const fatti = { 'b#1': { esameId: 'X', minuti: 60, data: '2026-12-04' }, 'c#1': { esameId: 'X', minuti: 60, data: '2026-12-11' } };
  const r = storiciSenzaProfilo({ fatti, sessioni, T });
  const soloPrima = storiciSenzaProfilo({ fatti: { 'b#1': fatti['b#1'] }, sessioni: [sessioni[0]], T });
  assert.equal(r, soloPrima);
  assert.ok(r > 0);
});

test('senza profilo: nessuna perdita e nessun valore negativo o non numerico con dati vuoti o rovinati', () => {
  assert.equal(storiciSenzaProfilo({ T }), 0);
  assert.equal(storiciSenzaProfilo({ fatti: { x: {} }, sessioni: [{}, null], T }), 0);
});

test('senza profilo: il risultato non cresce con l’attività dopo T (nessuna assegnazione retroattiva o infinita)', () => {
  const base = { fatti: {}, sessioni: [s('v', '2026-12-05', '09:00', 60)], T };
  const prima = storiciSenzaProfilo(base);
  const dopo = storiciSenzaProfilo({ ...base, sessioni: [...base.sessioni, s('n', '2026-12-12', '09:00', 120), s('m', '2026-12-13', '09:00', 120)] });
  assert.equal(dopo, prima);
});
