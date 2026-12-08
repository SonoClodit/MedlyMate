// Terminare l'ultima sessione di Focus: i `fatti` delle altre sessioni e degli altri blocchi restano invariati e il
// totale (fatto + recupero) di ogni blocco resta uguale al suo fabbisogno.
import test from 'node:test';
import assert from 'node:assert/strict';
import { avvia, termina } from '../src/core/focus.js';
import { fattiDaSessione } from '../src/core/focus.js';
import { recuperiDa } from '../src/core/stato.js';
import { idSessione, minutiFatti } from '../src/core/oggi.js';

const MIN = 60_000;
const ieri = '2026-11-24';
const oggi = '2026-11-25';
const idA = `A|${ieri}|studio`;
const idB = `B|${ieri}|studio`;
const pianoPrecedente = { data: ieri, blocchi: [
  { esameId: 'A', data: ieri, minuti: 180, tipo: 'studio' },
  { esameId: 'B', data: ieri, minuti: 120, tipo: 'studio' },
] };
// prima sessione di A già fatta (90 min) con il suo orario
const fattiPrima = { [idSessione(idA, 0)]: { esameId: 'A', minuti: 90, data: ieri, daMin: 540, aMin: 630 } };
const sessioneFinita = (bloccoId, minuti) => {
  const T0 = Date.parse('2026-11-24T14:00:00Z');
  return termina(avvia({ id: 's1', ora: T0, attivita: { esameId: bloccoId.split('|')[0], bloccoId }, modo: 'libero' }), T0 + minuti * MIN);
};
const recupero = (fatti) => recuperiDa({ pianoPrecedente, fatti, oggi });
const mappa = (r) => Object.fromEntries(r.map((x) => [x.esameId, x.minuti]));

test('terminare l’ultima sessione confermando il blocco: gli altri fatti restano identici e i minuti tornano', () => {
  const prima = recupero(fattiPrima);
  assert.deepEqual(mappa(prima), { A: 90, B: 120 });
  const nuovi = fattiDaSessione({ sessione: sessioneFinita(idA, 90), oggi: ieri, completati: [idA], esistenti: fattiPrima });
  const dopoFatti = { ...fattiPrima, ...nuovi };
  // i fatti precedenti non sono stati toccati
  for (const [k, v] of Object.entries(fattiPrima)) assert.deepEqual(dopoFatti[k], v);
  // l'altro blocco ha lo stesso recupero di prima
  assert.deepEqual(mappa(recupero(dopoFatti)).B, mappa(prima).B);
  // il blocco di Focus è completo: 90 + 90 = 180, niente recupero né minuti persi o duplicati
  assert.equal(minutiFatti(dopoFatti, idA), 180);
  assert.equal(mappa(recupero(dopoFatti)).A, undefined);
});

test('terminare senza confermare il blocco: i minuti contano e il recupero scende di quanto studiato (niente doppio conteggio)', () => {
  const prima = recupero(fattiPrima);
  const nuovi = fattiDaSessione({ sessione: sessioneFinita(idA, 60), oggi: ieri, esistenti: fattiPrima });
  const dopoFatti = { ...fattiPrima, ...nuovi };
  assert.equal(Object.keys(nuovi).length, 1);
  assert.ok(!(idA in nuovi), 'non chiude il blocco');
  for (const [k, v] of Object.entries(fattiPrima)) assert.deepEqual(dopoFatti[k], v);
  // il blocco da 180 ha già 90 spuntati: i 60 di Focus sono legati ad A, quindi restano 30 da recuperare
  assert.equal(mappa(recupero(dopoFatti)).A, mappa(prima).A - 60);
});

test('terminare l’ultima sessione di un blocco già spuntato a mano non lo sovrascrive', () => {
  const spuntato = { ...fattiPrima, [idB]: { esameId: 'B', minuti: 120, data: ieri } };
  const nuovi = fattiDaSessione({ sessione: sessioneFinita(idB, 30), oggi: ieri, completati: [idB], esistenti: spuntato });
  assert.ok(!(idB in nuovi));
  assert.deepEqual({ ...spuntato, ...nuovi }[idB], spuntato[idB]);
  assert.deepEqual(mappa(recupero({ ...spuntato, ...nuovi })), { A: 90 });
});
