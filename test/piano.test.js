import { test } from 'node:test';
import assert from 'node:assert/strict';
import { costruisciPiano, daRecuperare } from '../src/core/piano.js';

const liberi = () => 240;
const somma = (bl, id) => bl.filter((b) => b.esameId === id && b.tipo !== 'ripasso' && b.tipo !== 'prova').reduce((s, b) => s + b.minuti, 0);

test('esame pratico: tutto il fabbisogno, nessun rischio, studio spalmato; prova prima dell’appello', () => {
  const p = costruisciPiano({ esami: [{ id: 'B', tipo: 'pratico', data: '2026-12-21', fabbisognoMin: 3600 }], oggi: '2026-12-01', liberi, fattiMin: {} });
  assert.equal(somma(p.blocchi, 'B'), 3600);
  assert.deepEqual(p.rischi, []);
  assert.ok(new Set(p.blocchi.filter((b) => b.tipo === 'studio').map((b) => b.data)).size >= 15);
  const prova = p.blocchi.find((b) => b.tipo === 'prova');
  assert.ok(prova && prova.data === '2026-12-18');
});
test('lo studio finisce una settimana prima; il ripasso parte quando lo studio è completo e non conta nelle ore', () => {
  const p = costruisciPiano({ esami: [{ id: 'M', tipo: 'mnemonico', data: '2026-12-31', fabbisognoMin: 1800 }], oggi: '2026-12-01', liberi, fattiMin: {} });
  const ultimoStudio = p.blocchi.filter((b) => b.tipo === 'studio').reduce((t, b) => (b.data > t ? b.data : t), '');
  assert.ok(ultimoStudio <= '2026-12-24', ultimoStudio);
  assert.equal(somma(p.blocchi, 'M'), 1800);
  const ripassi = p.blocchi.filter((b) => b.tipo === 'ripasso');
  assert.ok(ripassi.length > 0);
  assert.equal(ripassi[0].data, '2026-12-24'); // il giorno dopo l'ultimo studio (23)
  assert.ok(ripassi.every((b) => b.data < '2026-12-31'));
});
test('esame di oggi o passato: scaduto', () => {
  const p = costruisciPiano({ esami: [{ id: 'X', tipo: 'misto', data: '2026-12-01', fabbisognoMin: 600 }], oggi: '2026-12-01', liberi, fattiMin: {} });
  assert.deepEqual(p.scaduti, ['X']);
  assert.equal(p.blocchi.length, 0);
});
test('il già fatto riduce il fabbisogno', () => {
  const p = costruisciPiano({ esami: [{ id: 'B', tipo: 'pratico', data: '2026-12-21', fabbisognoMin: 3600 }], oggi: '2026-12-01', liberi, fattiMin: { B: 600 } });
  assert.equal(somma(p.blocchi, 'B'), 3000);
});
test('capacità condivisa tra esami: mai oltre i minuti liberi del giorno', () => {
  const esami = [
    { id: 'A', tipo: 'misto', data: '2026-12-10', fabbisognoMin: 1500 },
    { id: 'B', tipo: 'misto', data: '2026-12-15', fabbisognoMin: 1500 },
  ];
  const p = costruisciPiano({ esami, oggi: '2026-12-01', liberi, fattiMin: {} });
  const perGiorno = {};
  for (const b of p.blocchi) perGiorno[b.data] = (perGiorno[b.data] ?? 0) + b.minuti;
  for (const [d, m] of Object.entries(perGiorno)) assert.ok(m <= 240, d);
});
test('daRecuperare: blocchi passati non fatti', () => {
  const pianificati = [
    { esameId: 'A', data: '2026-12-01', minuti: 60, tipo: 'studio', fatto: false },
    { esameId: 'A', data: '2026-12-02', minuti: 60, tipo: 'studio', fatto: true },
    { esameId: 'A', data: '2026-12-03', minuti: 60, tipo: 'studio', fatto: false },
  ];
  assert.deepEqual(daRecuperare({ pianificati, oggi: '2026-12-03' }).map((b) => b.data), ['2026-12-01']);
});

// Recuperi: blocchi saltati nei giorni scorsi. Vanno oggi, prima del resto, e fanno parte del fabbisogno residuo:
// non si aggiungono sopra (altrimenti quei minuti verrebbero contati due volte).
test('recupero: messo oggi, senza contare due volte i minuti', () => {
  const esami = [{ id: 'B', tipo: 'pratico', data: '2026-12-21', fabbisognoMin: 3600 }];
  const senza = costruisciPiano({ esami, oggi: '2026-12-01', liberi, fattiMin: {} });
  const con = costruisciPiano({ esami, oggi: '2026-12-01', liberi, fattiMin: {}, recuperi: [{ esameId: 'B', minuti: 45, daData: '2026-11-30' }] });
  const rec = con.blocchi.filter((b) => b.tipo === 'recupero');
  assert.deepEqual(rec, [{ esameId: 'B', data: '2026-12-01', minuti: 45, tipo: 'recupero', daData: '2026-11-30', fatto: false }]);
  assert.equal(somma(con.blocchi, 'B'), 3600);
  assert.equal(somma(senza.blocchi, 'B'), 3600);
  const oggi = con.blocchi.filter((b) => b.data === '2026-12-01').reduce((s, b) => s + b.minuti, 0);
  assert.ok(oggi <= 240);
});
test('recupero: mai oltre la capacità di oggi; il resto va nei giorni dopo', () => {
  const esami = [{ id: 'B', tipo: 'pratico', data: '2026-12-21', fabbisognoMin: 3600 }];
  const p = costruisciPiano({ esami, oggi: '2026-12-01', liberi, fattiMin: {}, recuperi: [{ esameId: 'B', minuti: 300, daData: '2026-11-30' }] });
  assert.equal(p.blocchi.find((b) => b.tipo === 'recupero').minuti, 240);
  assert.equal(p.blocchi.filter((b) => b.data === '2026-12-01').reduce((s, b) => s + b.minuti, 0), 240);
  assert.equal(somma(p.blocchi, 'B'), 3600);
  assert.deepEqual(p.rischi, []);
});
test('recupero: mai oltre quello che resta da studiare, ignorato per esami già passati', () => {
  const esami = [
    { id: 'A', tipo: 'misto', data: '2026-12-10', fabbisognoMin: 600 },
    { id: 'X', tipo: 'misto', data: '2026-12-01', fabbisognoMin: 600 },
  ];
  const p = costruisciPiano({ esami, oggi: '2026-12-01', liberi, fattiMin: { A: 570 }, recuperi: [{ esameId: 'A', minuti: 60, daData: '2026-11-30' }, { esameId: 'X', minuti: 60, daData: '2026-11-30' }] });
  assert.deepEqual(p.blocchi.filter((b) => b.tipo === 'recupero').map((b) => [b.esameId, b.minuti]), [['A', 30]]);
  assert.equal(somma(p.blocchi, 'A'), 30);
  assert.equal(somma(p.blocchi, 'X'), 0);
});
test('recupero: due giorni saltati dello stesso esame restano due blocchi', () => {
  const esami = [{ id: 'A', tipo: 'misto', data: '2026-12-20', fabbisognoMin: 3000 }];
  const p = costruisciPiano({ esami, oggi: '2026-12-01', liberi, fattiMin: {}, recuperi: [{ esameId: 'A', minuti: 60, daData: '2026-11-27' }, { esameId: 'A', minuti: 45, daData: '2026-11-30' }] });
  assert.deepEqual(p.blocchi.filter((b) => b.tipo === 'recupero').map((b) => [b.daData, b.minuti]), [['2026-11-27', 60], ['2026-11-30', 45]]);
  assert.equal(somma(p.blocchi, 'A'), 3000);
});

// Scelte del giorno ("oggi preferisco studiare…"): blocchi per l'esame scelto, oggi, dopo i recuperi.
// Come i recuperi fanno parte del residuo: il totale di ogni esame non cambia mai.
test('scelti: oggi va all’esame scelto, l’altro recupera nei giorni dopo, totali invariati', () => {
  const esami = [
    { id: 'A', tipo: 'misto', data: '2026-12-20', fabbisognoMin: 1800 },
    { id: 'B', tipo: 'misto', data: '2027-01-20', fabbisognoMin: 1800 },
  ];
  const senza = costruisciPiano({ esami, oggi: '2026-12-01', liberi, fattiMin: {} });
  const con = costruisciPiano({ esami, oggi: '2026-12-01', liberi, fattiMin: {}, scelti: [{ esameId: 'B', minuti: 240 }] });
  const oggi = (p, id) => p.blocchi.filter((b) => b.data === '2026-12-01' && b.esameId === id).reduce((t, b) => t + b.minuti, 0);
  assert.ok(oggi(senza, 'A') > 0); // 1800 min in 12 giorni utili: sopra il ritmo minimo, entra oggi
  assert.equal(oggi(con, 'B'), 240);
  assert.equal(oggi(con, 'A'), 0);
  assert.deepEqual(con.blocchi.filter((b) => b.tipo === 'scelto').map((b) => [b.esameId, b.data, b.minuti]), [['B', '2026-12-01', 240]]);
  assert.equal(somma(con.blocchi, 'A'), 1800);
  assert.equal(somma(con.blocchi, 'B'), 1800);
  assert.deepEqual(con.rischi, []);
});
test('scelti: dopo i recuperi, mai oltre la capacità di oggi né oltre il residuo', () => {
  const esami = [
    { id: 'A', tipo: 'misto', data: '2026-12-20', fabbisognoMin: 1800 },
    { id: 'B', tipo: 'misto', data: '2027-01-20', fabbisognoMin: 100 },
  ];
  const p = costruisciPiano({ esami, oggi: '2026-12-01', liberi, fattiMin: {}, recuperi: [{ esameId: 'A', minuti: 200, daData: '2026-11-30' }], scelti: [{ esameId: 'B', minuti: 120 }] });
  const tipi = p.blocchi.filter((b) => b.data === '2026-12-01').map((b) => [b.esameId, b.tipo, b.minuti]);
  assert.deepEqual(tipi, [['A', 'recupero', 200], ['B', 'scelto', 40]]);
  assert.equal(somma(p.blocchi, 'B'), 100);
  // esame non nel piano: ignorato
  const q = costruisciPiano({ esami, oggi: '2026-12-01', liberi, fattiMin: {}, scelti: [{ esameId: 'Z', minuti: 60 }] });
  assert.ok(!q.blocchi.some((b) => b.esameId === 'Z'));
});
