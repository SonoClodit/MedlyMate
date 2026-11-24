import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calcolaGiornata } from '../src/core/calcolo.js';
import { costruisciStato } from '../src/core/stato.js';
import { idBlocco } from '../src/core/oggi.js';

const piani = [
  { corso: 'medicina', anno: 2, nome: 'IMMUNOLOGIA', cfu: 5, tipo: 'misto' },
  { corso: 'medicina', anno: 2, nome: 'MICROBIOLOGIA', cfu: 7, tipo: 'mnemonico' },
];
const oggi = '2026-11-24';
const imp = { corso: 'medicina', anno: 2, oreStudio: { 0: 5, 1: 3, 2: 3, 3: 4, 4: 3, 5: 4, 6: 5 }, seguiti: null, tirocini: [], impegni: [], giornata: {}, sessioni: [], oreSessione: null, perGiorno: {} };
const appelli = { IMMUNOLOGIA: { appelli: ['2027-01-15'], scelto: '2027-01-15' } };

test('calcolaGiornata: senza appelli scelti non c\'è piano', () => {
  const d = calcolaGiornata({ oggi, imp, piani, chiave: 'medicina|2' });
  assert.equal(d.piano.blocchi.length, 0);
  assert.deepEqual(d.pianoDaSalvare, { data: oggi, chiave: 'medicina|2', blocchi: [], ieri: null });
});

test('calcolaGiornata: stesso piano di costruisciStato con gli stessi tempi liberi', () => {
  const d = calcolaGiornata({ oggi, imp, piani, appelli, chiave: 'medicina|2' });
  const atteso = costruisciStato({ oggi, piani, corso: 'medicina', anno: 2, appelli, liberi: d.liberi });
  assert.deepEqual(d.piano, atteso.piano);
  assert.ok(d.piano.blocchi.length > 0);
});

test('calcolaGiornata: i blocchi spuntati sono segnati fatti, il salvataggio tiene solo quelli di oggi', () => {
  const prima = calcolaGiornata({ oggi, imp, piani, appelli, chiave: 'medicina|2' });
  const diOggi = prima.piano.blocchi.filter((b) => b.data === oggi);
  assert.ok(diOggi.length > 0);
  const fatti = { [idBlocco(diOggi[0])]: { esameId: 'IMMUNOLOGIA', minuti: diOggi[0].minuti, data: oggi } };
  const d = calcolaGiornata({ oggi, imp, piani, appelli, fatti, chiave: 'medicina|2' });
  assert.equal(d.pianificati.find((b) => idBlocco(b) === idBlocco(diOggi[0])).fatto, true);
  assert.ok(d.pianoDaSalvare.blocchi.every((b) => b.data === oggi));
});

test('calcolaGiornata: il piano salvato di un altro corso non dà recuperi', () => {
  const salvato = { data: '2026-11-23', chiave: 'odontoiatria|3', blocchi: [{ esameId: 'IMMUNOLOGIA', data: '2026-11-23', minuti: 60, tipo: 'studio' }] };
  const d = calcolaGiornata({ oggi, imp, piani, appelli, pianoSalvato: salvato, chiave: 'medicina|2' });
  assert.deepEqual(d.recuperi, []);
});
