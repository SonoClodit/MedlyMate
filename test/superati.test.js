import { test } from 'node:test';
import assert from 'node:assert/strict';
import { costruisciStato } from '../src/core/stato.js';
import { calcolaGiornata } from '../src/core/calcolo.js';
import { segnaSuperato, togliSuperato, superatiDi } from '../src/core/superati.js';

// Un esame superato esce dal piano: niente più ore per lui, il tempo libero va agli altri esami.
const piani = [
  { corso: 'medicina', anno: 2, nome: 'IMMUNOLOGIA', cfu: 6, tipo: 'mnemonico', semestre: 2 },
  { corso: 'medicina', anno: 2, nome: 'MICROBIOLOGIA', cfu: 6, tipo: 'mnemonico', semestre: 2 },
];
const oggi = '2026-11-26';
const appelli = { IMMUNOLOGIA: { appelli: ['2027-01-20'], scelto: '2027-01-20' }, MICROBIOLOGIA: { appelli: ['2027-02-10'], scelto: '2027-02-10' } };
const liberi = () => 240;

test('un esame superato non ha più blocchi nel piano e non compare tra gli esami', () => {
  const prima = costruisciStato({ oggi, piani, corso: 'medicina', anno: 2, appelli, liberi });
  assert.ok(prima.piano.blocchi.some((b) => b.esameId === 'IMMUNOLOGIA'));
  const dopo = costruisciStato({ oggi, piani, corso: 'medicina', anno: 2, appelli, liberi, superati: ['IMMUNOLOGIA'] });
  assert.equal(dopo.piano.blocchi.some((b) => b.esameId === 'IMMUNOLOGIA'), false);
  assert.equal(dopo.esami.some((e) => e.id === 'IMMUNOLOGIA'), false);
  assert.ok(dopo.piano.blocchi.some((b) => b.esameId === 'MICROBIOLOGIA'), 'gli altri esami restano');
});

test('calcolaGiornata legge i superati dalle impostazioni, per corso e anno', () => {
  const imp = { corso: 'medicina', anno: 2, oreStudio: Object.fromEntries([0, 1, 2, 3, 4, 5, 6].map((d) => [d, 4])), superati: { 'medicina|2': ['IMMUNOLOGIA'] } };
  const g = calcolaGiornata({ oggi, imp, piani, appelli, chiave: 'medicina|2' });
  assert.equal(g.esami.some((e) => e.id === 'IMMUNOLOGIA'), false);
});

test('segnare e togliere un superato nelle impostazioni, senza toccare gli altri anni', () => {
  let imp = { superati: { 'medicina|1': ['BIOLOGIA'] } };
  imp = segnaSuperato(imp, 'medicina|2', 'IMMUNOLOGIA', '2026-11-26');
  assert.deepEqual(superatiDi(imp, 'medicina|2'), ['IMMUNOLOGIA']);
  assert.deepEqual(superatiDi(imp, 'medicina|1'), ['BIOLOGIA']);
  imp = segnaSuperato(imp, 'medicina|2', 'IMMUNOLOGIA', '2026-11-26');
  assert.deepEqual(superatiDi(imp, 'medicina|2'), ['IMMUNOLOGIA'], 'niente doppioni');
  assert.equal(imp.superatiQuando['medicina|2|IMMUNOLOGIA'], '2026-11-26');
  imp = togliSuperato(imp, 'medicina|2', 'IMMUNOLOGIA');
  assert.deepEqual(superatiDi(imp, 'medicina|2'), []);
  assert.equal(imp.superatiQuando['medicina|2|IMMUNOLOGIA'], undefined);
});

test('i blocchi saltati di un esame superato non tornano come recupero', () => {
  const ieri = '2026-11-25';
  const pianoPrecedente = { data: ieri, chiave: 'medicina|2', blocchi: [{ esameId: 'IMMUNOLOGIA', minuti: 60, data: ieri, tipo: 'studio' }] };
  const s = costruisciStato({ oggi, piani, corso: 'medicina', anno: 2, appelli, liberi, pianoPrecedente, superati: ['IMMUNOLOGIA'] });
  assert.equal(s.recuperi.some((r) => r.esameId === 'IMMUNOLOGIA'), false);
  assert.equal(s.piano.blocchi.some((b) => b.esameId === 'IMMUNOLOGIA'), false);
});
