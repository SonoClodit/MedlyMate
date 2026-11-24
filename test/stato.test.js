import { test } from 'node:test';
import assert from 'node:assert/strict';
import { esamiDelPiano, fattiPrimaDi, recuperiDa, costruisciStato, pianoPrecedente, daSalvare } from '../src/core/stato.js';
import { fabbisognoMin } from '../src/core/carico.js';
import { idBlocco } from '../src/core/oggi.js';

const piani = [
  { corso: 'medicina', anno: 2, nome: 'C.I. FISIOLOGIA', cfu: 12, tipo: 'misto' },
  { corso: 'medicina', anno: 2, nome: 'IMMUNOLOGIA', cfu: 5, tipo: 'misto' },
  { corso: 'medicina', anno: 2, nome: 'MICROBIOLOGIA', cfu: 7, tipo: 'mnemonico' },
  { corso: 'medicina', anno: 1, nome: 'FISICA', cfu: 6, tipo: 'pratico' },
];
const oggi = '2026-11-24';
const liberi = () => 240;

test('esamiDelPiano: tutti gli esami di corso e anno, con appelli e data scelta', () => {
  const appelli = { 'C.I. FISIOLOGIA': { appelli: ['2027-02-10', '2027-01-20'], scelto: '2027-01-20' }, IMMUNOLOGIA: { appelli: ['2027-01-15'], scelto: null } };
  const e = esamiDelPiano({ piani, corso: 'medicina', anno: 2, appelli });
  assert.deepEqual(e.map((x) => [x.id, x.data, x.appelli]), [
    ['C.I. FISIOLOGIA', '2027-01-20', ['2027-01-20', '2027-02-10']],
    ['IMMUNOLOGIA', null, ['2027-01-15']],
    ['MICROBIOLOGIA', null, []],
  ]);
  assert.equal(e[0].fabbisognoMin, fabbisognoMin({ cfu: 12, tipo: 'misto' }));
});

test('esamiDelPiano: una data scelta che non è più tra gli appelli non vale', () => {
  const e = esamiDelPiano({ piani, corso: 'medicina', anno: 2, appelli: { IMMUNOLOGIA: { appelli: ['2027-01-15'], scelto: '2027-02-01' } } });
  assert.equal(e.find((x) => x.id === 'IMMUNOLOGIA').data, null);
});

test('fattiPrimaDi: somma per esame dei blocchi spuntati nei giorni prima di oggi', () => {
  const fatti = {
    a: { esameId: 'IMMUNOLOGIA', minuti: 60, data: '2026-11-22' },
    b: { esameId: 'IMMUNOLOGIA', minuti: 45, data: '2026-11-23' },
    c: { esameId: 'IMMUNOLOGIA', minuti: 90, data: '2026-11-24' }, // oggi: non conta per il piano di oggi
    d: { esameId: 'C.I. FISIOLOGIA', minuti: 30, data: '2026-11-20' },
  };
  assert.deepEqual(fattiPrimaDi(fatti, oggi), { IMMUNOLOGIA: 105, 'C.I. FISIOLOGIA': 30 });
});

test('recuperiDa: blocchi dell’ultimo piano salvato non spuntati, con il giorno d’origine', () => {
  const ieri = [
    { esameId: 'IMMUNOLOGIA', data: '2026-11-23', minuti: 60, tipo: 'studio' },
    { esameId: 'C.I. FISIOLOGIA', data: '2026-11-23', minuti: 45, tipo: 'ripasso' },
    { esameId: 'C.I. FISIOLOGIA', data: '2026-11-23', minuti: 30, tipo: 'recupero', daData: '2026-11-21' },
  ];
  const fatti = { [idBlocco(ieri[0])]: { esameId: 'IMMUNOLOGIA', minuti: 60, data: '2026-11-23' } };
  assert.deepEqual(recuperiDa({ pianoPrecedente: { data: '2026-11-23', blocchi: ieri }, fatti, oggi }), [
    { esameId: 'C.I. FISIOLOGIA', minuti: 45, daData: '2026-11-23' },
    { esameId: 'C.I. FISIOLOGIA', minuti: 30, daData: '2026-11-21' },
  ]);
  assert.deepEqual(recuperiDa({ pianoPrecedente: { data: oggi, blocchi: ieri }, fatti: {}, oggi }), []);
  assert.deepEqual(recuperiDa({ pianoPrecedente: null, fatti: {}, oggi }), []);
});

test('costruisciStato: solo gli esami con data futura entrano nel piano', () => {
  const appelli = { 'C.I. FISIOLOGIA': { appelli: ['2027-01-20'], scelto: '2027-01-20' }, IMMUNOLOGIA: { appelli: ['2026-11-10'], scelto: '2026-11-10' } };
  const s = costruisciStato({ oggi, piani, corso: 'medicina', anno: 2, appelli, liberi, fatti: {}, pianoPrecedente: null });
  assert.deepEqual([...new Set(s.piano.blocchi.map((b) => b.esameId))], ['C.I. FISIOLOGIA']);
  assert.equal(s.esami.length, 3);
});

test('costruisciStato: quantità giuste, recupero contato una volta sola', () => {
  const appelli = { IMMUNOLOGIA: { appelli: ['2027-01-15'], scelto: '2027-01-15' } };
  const fabb = fabbisognoMin({ cfu: 5, tipo: 'misto' });
  const ieri = [{ esameId: 'IMMUNOLOGIA', data: '2026-11-23', minuti: 60, tipo: 'studio' }, { esameId: 'IMMUNOLOGIA', data: '2026-11-23', minuti: 45, tipo: 'ripasso' }];
  const fatti = {
    [idBlocco(ieri[0])]: { esameId: 'IMMUNOLOGIA', minuti: 60, data: '2026-11-23' },
    x: { esameId: 'IMMUNOLOGIA', minuti: 120, data: '2026-11-20' },
  };
  const s = costruisciStato({ oggi, piani, corso: 'medicina', anno: 2, appelli, liberi, fatti, pianoPrecedente: { data: '2026-11-23', blocchi: ieri } });
  assert.deepEqual(s.fattiMin, { IMMUNOLOGIA: 180 });
  const rec = s.piano.blocchi.filter((b) => b.tipo === 'recupero');
  assert.deepEqual(rec.map((b) => [b.data, b.minuti, b.daData]), [[oggi, 45, '2026-11-23']]);
  const pianificati = s.piano.blocchi.reduce((t, b) => t + b.minuti, 0);
  assert.equal(pianificati + 180, fabb);
});

test('costruisciStato: nessun esame con data = nessuno studio, nessun errore', () => {
  const s = costruisciStato({ oggi, piani, corso: 'medicina', anno: 2, appelli: {}, liberi, fatti: {}, pianoPrecedente: null });
  assert.deepEqual(s.piano.blocchi, []);
  assert.deepEqual(s.piano.rischi, []);
});

test('pianoPrecedente: il piano di ieri resta disponibile per tutto il giorno dopo', () => {
  const blocchiIeri = [{ esameId: 'IMMUNOLOGIA', data: '2026-11-23', minuti: 60, tipo: 'studio' }];
  const blocchiOggi = [{ esameId: 'IMMUNOLOGIA', data: oggi, minuti: 90, tipo: 'studio' }];
  // prima apertura di oggi: il salvato è di ieri
  const salvato1 = { data: '2026-11-23', chiave: 'medicina|2', blocchi: blocchiIeri, ieri: null };
  const prec1 = pianoPrecedente(salvato1, oggi);
  assert.deepEqual(prec1.blocchi, blocchiIeri);
  const salvato2 = daSalvare({ oggi, chiave: 'medicina|2', blocchi: blocchiOggi, precedente: prec1 });
  assert.deepEqual(salvato2.blocchi, blocchiOggi);
  // seconda apertura di oggi: ieri è ancora lì
  assert.deepEqual(pianoPrecedente(salvato2, oggi).blocchi, blocchiIeri);
  // il giorno dopo: il precedente è oggi
  assert.deepEqual(pianoPrecedente(daSalvare({ oggi, chiave: 'medicina|2', blocchi: blocchiOggi, precedente: prec1 }), '2026-11-25').blocchi, blocchiOggi);
  assert.equal(pianoPrecedente(null, oggi), null);
});
