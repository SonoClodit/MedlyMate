// Le ore saltate non sono un debito da saldare il giorno dopo: restano nel residuo dell'esame e il piano le
// ridistribuisce nei giorni che restano. Un blocco "recupero" non entra più nel piano; l'app segnala solo quando
// le ore saltate sono troppe (SALTATI_ALLARME_MIN) o quando non c'è più modo di farle stare nei giorni.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { costruisciPiano } from '../src/core/piano.js';
import { saltatiEccessivi, SALTATI_ALLARME_MIN } from '../src/core/stato.js';
import { avvisoSaltati } from '../src/core/oggi.js';

const OGGI = '2026-12-01';
const liberi = () => 240;
const studio = (bl, id) => bl.filter((b) => b.esameId === id && b.tipo === 'studio').reduce((s, b) => s + b.minuti, 0);
const esami = [
  { id: 'A', tipo: 'misto', data: '2027-01-20', fabbisognoMin: 3000 },
  { id: 'B', tipo: 'misto', data: '2027-01-10', fabbisognoMin: 600 },
];

test('un saltato non cambia il piano: con o senza il saltato, gli stessi blocchi', () => {
  const senza = costruisciPiano({ esami, oggi: OGGI, liberi, fattiMin: {} });
  const con = costruisciPiano({ esami, oggi: OGGI, liberi, fattiMin: {}, recuperi: [{ esameId: 'B', minuti: 15, daData: '2026-11-30' }] });
  assert.deepEqual(con.blocchi, senza.blocchi);
});

test('nessun blocco recupero: le ore saltate restano nel totale dell’esame', () => {
  const p = costruisciPiano({ esami, oggi: OGGI, liberi, fattiMin: {}, recuperi: [{ esameId: 'A', minuti: 60, daData: '2026-11-30' }] });
  assert.equal(p.blocchi.some((b) => b.tipo === 'recupero'), false);
  assert.equal(studio(p.blocchi, 'A'), 3000);
  assert.equal(studio(p.blocchi, 'B'), 600);
});

test('le ore saltate si ridistribuiscono: nessun giorno oltre il massimo di studio', () => {
  const p = costruisciPiano({ esami, oggi: OGGI, liberi, fattiMin: {}, recuperi: [{ esameId: 'A', minuti: 240, daData: '2026-11-30' }] });
  const perGiorno = new Map();
  for (const b of p.blocchi.filter((x) => x.tipo === 'studio')) perGiorno.set(b.data, (perGiorno.get(b.data) ?? 0) + b.minuti);
  assert.ok([...perGiorno.values()].every((m) => m <= 240));
  assert.deepEqual(p.rischi, []);
});

test('se lo studio non ci sta più nei giorni che restano, il rischio compare', () => {
  const stretto = [{ id: 'A', tipo: 'misto', data: '2026-12-10', fabbisognoMin: 3000 }];
  const p = costruisciPiano({ esami: stretto, oggi: OGGI, liberi: () => 60, fattiMin: {} });
  assert.ok(p.rischi.some((r) => r.esameId === 'A'));
});

test('saltatiEccessivi: sotto la soglia niente segnalazione, sopra sì', () => {
  assert.equal(saltatiEccessivi([{ esameId: 'A', minuti: 60 }]), false);
  assert.equal(saltatiEccessivi([{ esameId: 'A', minuti: SALTATI_ALLARME_MIN - 1 }]), false);
  assert.equal(saltatiEccessivi([{ esameId: 'A', minuti: SALTATI_ALLARME_MIN }]), true);
  assert.equal(saltatiEccessivi([]), false);
});

test('avvisoSaltati: avviso solo quando le ore saltate superano la soglia', () => {
  assert.equal(avvisoSaltati(0), null);
  assert.equal(avvisoSaltati(60), null);
  const a = avvisoSaltati(SALTATI_ALLARME_MIN);
  assert.equal(a.tipo, 'saltati');
  assert.match(a.testo, /ridistribuisce/);
});
