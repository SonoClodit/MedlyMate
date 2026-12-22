import { test } from 'node:test';
import assert from 'node:assert/strict';
import { costruisciPiano, daRecuperare } from '../src/core/piano.js';

const liberi = () => 240;
// il richiamo (30 min) è fuori dalle ore dell'esame: non si somma come studio
const somma = (bl, id) => bl.filter((b) => b.esameId === id && b.tipo !== 'ripasso' && b.tipo !== 'prova' && b.tipo !== 'richiamo').reduce((s, b) => s + b.minuti, 0);

// Riscritti: la regola vecchia (studio finito 7 giorni prima, ripasso fino a 14 giorni, blocco 'prova') è sostituita dal
// ripasso per CFU (ripasso.js). La simulazione d'esame sta dentro il ripasso, quindi 'prova' non si crea più.
test('esame pratico: tutto il fabbisogno, nessun rischio, studio spalmato; il ripasso sta negli ultimi giorni', () => {
  const p = costruisciPiano({ esami: [{ id: 'B', tipo: 'pratico', cfu: 6, data: '2026-12-21', fabbisognoMin: 3600 }], oggi: '2026-12-01', liberi, fattiMin: {} });
  assert.equal(somma(p.blocchi, 'B'), 3600);
  assert.deepEqual(p.rischi, []);
  assert.ok(new Set(p.blocchi.filter((b) => b.tipo === 'studio').map((b) => b.data)).size >= 15);
  assert.ok(!p.blocchi.some((b) => b.tipo === 'prova'));
  const ripassi = p.blocchi.filter((b) => b.tipo === 'ripasso');
  assert.ok(ripassi.length > 0 && ripassi.every((b) => b.data >= '2026-12-18' && b.data < '2026-12-21')); // 6 CFU: 3 giorni
});
test('senza CFU il ripasso è di un giorno, dopo lo studio, e non conta nelle ore', () => {
  const p = costruisciPiano({ esami: [{ id: 'M', tipo: 'mnemonico', data: '2026-12-31', fabbisognoMin: 1800 }], oggi: '2026-12-01', liberi, fattiMin: {} });
  const ultimoStudio = p.blocchi.filter((b) => b.tipo === 'studio').reduce((t, b) => (b.data > t ? b.data : t), '');
  assert.ok(ultimoStudio < '2026-12-30', ultimoStudio);
  assert.equal(somma(p.blocchi, 'M'), 1800);
  assert.deepEqual(p.blocchi.filter((b) => b.tipo === 'ripasso').map((b) => b.data), ['2026-12-30']);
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

// Scelte del giorno ("oggi preferisco studiare…"): blocchi per l'esame scelto, oggi. Il totale di ogni esame non cambia mai.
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
test('scelti: oggi, mai oltre la capacità di oggi né oltre il residuo', () => {
  const esami = [
    { id: 'A', tipo: 'misto', data: '2026-12-20', fabbisognoMin: 1800 },
    { id: 'B', tipo: 'misto', data: '2027-01-20', fabbisognoMin: 100 },
  ];
  const p = costruisciPiano({ esami, oggi: '2026-12-01', liberi, fattiMin: {}, scelti: [{ esameId: 'B', minuti: 120 }] });
  const tipi = p.blocchi.filter((b) => b.data === '2026-12-01').map((b) => [b.esameId, b.tipo, b.minuti]);
  assert.ok(tipi.some((x) => x[0] === 'B' && x[1] === 'scelto' && x[2] === 100)); // il residuo di B è 100: tutto oggi
  assert.equal(somma(p.blocchi, 'B'), 100);
  // esame non nel piano: ignorato
  const q = costruisciPiano({ esami, oggi: '2026-12-01', liberi, fattiMin: {}, scelti: [{ esameId: 'Z', minuti: 60 }] });
  assert.ok(!q.blocchi.some((b) => b.esameId === 'Z'));
});
