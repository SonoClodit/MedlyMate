// Fase 1: studio autonomo (fuori da Focus). Riduce il carico residuo, non dà MedlyPoints, i capitoli li segna lo studente.
import test from 'node:test';
import assert from 'node:assert/strict';
import { registraStudioAutonomo, togliStudioAutonomo } from '../src/core/giorno.js';
import { punti } from '../src/core/traguardi.js';
import { calcolaGiornata } from '../src/core/calcolo.js';
import { avanzamentoOggi } from '../src/core/avanzamento.js';
import { fattiPrimaDi } from '../src/core/stato.js';
import { impostaArgomenti, segnaArgomento, argomentiDi } from '../src/core/argomenti.js';

const oggi = '2026-11-25';
const impBase = { corso: 'medicina', anno: 2, oreStudio: { 0: 5, 1: 5, 2: 5, 3: 5, 4: 5, 5: 5, 6: 5 }, seguiti: null, tirocini: [], impegni: [], giornata: {}, sessioni: [], oreSessione: null, perGiorno: {} };
const piani = [{ corso: 'medicina', anno: 2, nome: 'IMMUNOLOGIA', cfu: 9, tipo: 'mnemonico' }];
const appelli = { IMMUNOLOGIA: { appelli: ['2027-01-15'], scelto: '2027-01-15' } };
const calcola = (fatti = {}, imp = impBase) => calcolaGiornata({ oggi, imp, piani, appelli, fatti, chiave: 'medicina|2' });

test('si registra con data di oggi, esame e minuti, marcato come autonomo e manuale', () => {
  const r = registraStudioAutonomo({}, { esameId: 'IMMUNOLOGIA', minuti: 90, oggi, id: 'x1' });
  assert.equal(r.errore, null);
  const [[id, f]] = Object.entries(r.fatti);
  assert.ok(id.startsWith('IMMUNOLOGIA|autonomo|'));
  assert.deepEqual(f, { esameId: 'IMMUNOLOGIA', minuti: 90, data: oggi, manuale: true, autonomo: true });
});

test('non dà nessun MedlyPoint: né sessioni, né giorno con studio', () => {
  const { fatti } = registraStudioAutonomo({}, { esameId: 'IMMUNOLOGIA', minuti: 240, oggi, id: 'x1' });
  assert.equal(punti({ fatti, sessioni: [], esami: [] }).totale, 0);
});

test('riduce quello che resta oggi ma non la quota; dal giorno dopo riduce il carico residuo', () => {
  const prima = calcola();
  const { fatti } = registraStudioAutonomo({}, { esameId: 'IMMUNOLOGIA', minuti: 60, oggi, id: 'x1' });
  const dopo = calcola(fatti);
  assert.deepEqual(dopo.quoteOggi, prima.quoteOggi);
  const resta = (d, f) => avanzamentoOggi({ quote: d.quoteOggi, fatti: f, oggi, esami: d.esami }).materie[0].resta;
  assert.equal(resta(prima, {}) - resta(dopo, fatti), 60);
  assert.deepEqual(fattiPrimaDi(fatti, '2026-11-26'), { IMMUNOLOGIA: 60 });
});

test('più registrazioni si sommano, ognuna con il suo id', () => {
  let fatti = {};
  fatti = registraStudioAutonomo(fatti, { esameId: 'IMMUNOLOGIA', minuti: 60, oggi, id: 'a' }).fatti;
  fatti = registraStudioAutonomo(fatti, { esameId: 'IMMUNOLOGIA', minuti: 45, oggi, id: 'b' }).fatti;
  assert.equal(Object.keys(fatti).length, 2);
  assert.deepEqual(fattiPrimaDi(fatti, '2026-11-26'), { IMMUNOLOGIA: 105 });
});

test('minuti non validi: errore e nulla cambia', () => {
  for (const m of [0, -5, 1.5, NaN, 'abc', 24 * 60]) {
    const r = registraStudioAutonomo({}, { esameId: 'IMMUNOLOGIA', minuti: m, oggi, id: 'x' });
    assert.ok(r.errore, `minuti ${m}`);
    assert.deepEqual(r.fatti, {});
  }
  assert.ok(registraStudioAutonomo({}, { esameId: '', minuti: 30, oggi, id: 'x' }).errore);
});

test('si può togliere una registrazione sbagliata', () => {
  const { fatti } = registraStudioAutonomo({}, { esameId: 'IMMUNOLOGIA', minuti: 60, oggi, id: 'a' });
  assert.deepEqual(togliStudioAutonomo(fatti, Object.keys(fatti)[0]), {});
  assert.deepEqual(togliStudioAutonomo(fatti, 'altro'), fatti);
});

test('togliere non tocca nulla che non sia studio autonomo', () => {
  const fatti = { 'IMMUNOLOGIA|2026-11-25|studio#0': { esameId: 'IMMUNOLOGIA', minuti: 60, data: oggi } };
  assert.deepEqual(togliStudioAutonomo(fatti, 'IMMUNOLOGIA|2026-11-25|studio#0'), fatti);
});

test('i capitoli restano da studiare finché lo studente non li segna: il tempo non basta a darli per fatti', () => {
  let imp = impostaArgomenti(impBase, 'medicina|2', 'IMMUNOLOGIA', 'Cellule\nAnticorpi\nCitochine').imp;
  const { fatti } = registraStudioAutonomo({}, { esameId: 'IMMUNOLOGIA', minuti: 600, oggi, id: 'a' });
  calcola(fatti, imp);
  assert.ok(argomentiDi(imp, 'medicina|2', 'IMMUNOLOGIA').every((a) => !a.stato));
  imp = segnaArgomento(imp, 'medicina|2', 'IMMUNOLOGIA', 'cellule', 'studiato');
  assert.deepEqual(argomentiDi(imp, 'medicina|2', 'IMMUNOLOGIA').map((a) => a.stato), ['studiato', null, null]);
});
