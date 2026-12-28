import { test } from 'node:test';
import assert from 'node:assert/strict';
import { esamiDelPiano, fattiPrimaDi, recuperiDa, costruisciStato, pianoPrecedente, daSalvare, nuoviRischi } from '../src/core/stato.js';
import { fabbisognoMin } from '../src/core/carico.js';
import { idBlocco } from '../src/core/oggi.js';
import { stimaMpe } from '../src/core/mpe/index.js';
const fabbMpe = (corso, anno, nome, cfu, cfuPratici = 0) => Math.round(stimaMpe({ corso, anno, nome, cfu, cfuPratici }).ore.consigliate * 60);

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
  assert.equal(e[0].fabbisognoMin, fabbMpe('medicina', 2, 'C.I. FISIOLOGIA', 12));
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

test('costruisciStato: le ore saltate restano nel conto, non diventano un blocco e non si contano due volte', () => {
  const appelli = { IMMUNOLOGIA: { appelli: ['2027-01-15'], scelto: '2027-01-15' } };
  const fabb = fabbMpe('medicina', 2, 'IMMUNOLOGIA', 5);
  const ieri = [{ esameId: 'IMMUNOLOGIA', data: '2026-11-23', minuti: 60, tipo: 'studio' }, { esameId: 'IMMUNOLOGIA', data: '2026-11-23', minuti: 45, tipo: 'ripasso' }];
  const fatti = {
    [idBlocco(ieri[0])]: { esameId: 'IMMUNOLOGIA', minuti: 60, data: '2026-11-23' },
    x: { esameId: 'IMMUNOLOGIA', minuti: 120, data: '2026-11-20' },
  };
  const s = costruisciStato({ oggi, piani, corso: 'medicina', anno: 2, appelli, liberi, fatti, pianoPrecedente: { data: '2026-11-23', blocchi: ieri } });
  assert.deepEqual(s.fattiMin, { IMMUNOLOGIA: 180 });
  assert.equal(s.piano.blocchi.some((b) => b.tipo === 'recupero'), false);
  assert.equal(s.saltatiMin, 0); // il blocco di ieri è stato saltato in parte: il residuo lo contiene già
  // il richiamo (30 min) è fuori dalle ore dell'esame: non si somma come studio
  const pianificati = s.piano.blocchi.filter((b) => b.tipo !== 'ripasso' && b.tipo !== 'prova' && b.tipo !== 'richiamo').reduce((t, b) => t + b.minuti - (b.arrotondatoMin ?? 0), 0);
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

const FISIO = fabbMpe('medicina', 2, 'C.I. FISIOLOGIA', 12);
test('scelte del giorno: passano al piano; nuoviRischi dice chi va a rischio per colpa della scelta', () => {
  const appelli = { 'C.I. FISIOLOGIA': { appelli: ['2026-12-10'], scelto: '2026-12-10' }, IMMUNOLOGIA: { appelli: ['2027-01-15'], scelto: '2027-01-15' } };
  const stretto = () => 240;
  const base = costruisciStato({ oggi, piani, corso: 'medicina', anno: 2, appelli, liberi: stretto, fatti: { x: { esameId: 'C.I. FISIOLOGIA', minuti: FISIO - 3300, data: '2026-11-01' } } });
  const scelta = costruisciStato({ oggi, piani, corso: 'medicina', anno: 2, appelli, liberi: stretto, fatti: { x: { esameId: 'C.I. FISIOLOGIA', minuti: FISIO - 3300, data: '2026-11-01' } }, scelti: [{ esameId: 'IMMUNOLOGIA', minuti: 240 }] });
  assert.ok(scelta.piano.blocchi.some((b) => b.tipo === 'scelto' && b.esameId === 'IMMUNOLOGIA' && b.data === oggi));
  assert.deepEqual(base.piano.rischi, []);
  assert.deepEqual(nuoviRischi(base.piano, scelta.piano), [{ esameId: 'C.I. FISIOLOGIA', mancantiMin: 60 }]);
  assert.deepEqual(nuoviRischi(base.piano, base.piano), []);
});

test('ho studiato altro: le ore vanno all’esame studiato, l’altro non perde nulla e non diventa recupero', () => {
  const appelli = { 'C.I. FISIOLOGIA': { appelli: ['2027-01-20'], scelto: '2027-01-20' }, IMMUNOLOGIA: { appelli: ['2027-01-15'], scelto: '2027-01-15' } };
  const ieri = [{ esameId: 'C.I. FISIOLOGIA', data: '2026-11-23', minuti: 90, tipo: 'studio' }];
  // spuntato, ma registrato come Immunologia
  const fatti = { [idBlocco(ieri[0])]: { esameId: 'IMMUNOLOGIA', minuti: 90, data: '2026-11-23' } };
  const s = costruisciStato({ oggi, piani, corso: 'medicina', anno: 2, appelli, liberi, fatti, pianoPrecedente: { data: '2026-11-23', blocchi: ieri } });
  assert.deepEqual(s.fattiMin, { IMMUNOLOGIA: 90 });
  assert.deepEqual(s.recuperi, []);
  // pianificato + mancante (se non c'è tempo) = quanto resta da fare
  const somma = (id) => s.piano.blocchi.filter((b) => b.esameId === id && b.tipo === 'studio').reduce((t, b) => t + b.minuti - b.arrotondatoMin, 0)
    + s.piano.rischi.filter((r) => r.esameId === id).reduce((t, r) => t + r.mancantiMin, 0);
  assert.equal(somma('C.I. FISIOLOGIA'), fabbMpe('medicina', 2, 'C.I. FISIOLOGIA', 12));
  assert.equal(somma('IMMUNOLOGIA') + 90, fabbMpe('medicina', 2, 'IMMUNOLOGIA', 5));
});

test('recuperiDa: di un blocco fatto in parte si recupera solo quello che manca', () => {
  const ieri = { data: '2026-11-24', blocchi: [{ esameId: 'imm', data: '2026-11-24', minuti: 240, tipo: 'studio' }] };
  const id = 'imm|2026-11-24|studio';
  const r = (fatti) => recuperiDa({ pianoPrecedente: ieri, fatti, oggi: '2026-11-25' }).map((x) => x.minuti);
  assert.deepEqual(r({}), [240]);
  assert.deepEqual(r({ [`${id}#0`]: { esameId: 'imm', minuti: 90, data: '2026-11-24' } }), [150]);
  assert.deepEqual(r({ [`${id}#0`]: { minuti: 90 }, [`${id}#1`]: { minuti: 90 }, [`${id}#2`]: { minuti: 60 } }), []);
  assert.deepEqual(r({ [id]: { minuti: 240 } }), [], 'spunta del blocco intero');
});
