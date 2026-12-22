// Richiamo: 30 minuti, uno a settimana per esame, solo nel tempo che avanza; non conta come studio e non cambia le quote.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { costruisciPiano } from '../src/core/piano.js';
import { fattiPrimaDi } from '../src/core/stato.js';
import { progressoEsami, punti } from '../src/core/traguardi.js';
import { minutiStudiati } from '../src/core/mpe/personale.js';
import { argomentiPerSessioni } from '../src/core/argomenti.js';
import { giorniRipasso } from '../src/core/ripasso.js';
import { RICHIAMO_MIN, eRichiamo, storicoRichiami, argomentoDelRichiamo } from '../src/core/richiamo.js';
import { addDays, weekdayOf } from '../src/core/dates.js';
import { settimana } from '../src/core/settimana.js';
import { pianificatoMin } from '../src/core/oggi.js';

const lun = '2026-11-23'; // lunedì
const lunediDi = (d) => addDays(d, -((weekdayOf(d) + 6) % 7));
const richiami = (p) => p.blocchi.filter((b) => b.tipo === 'richiamo');
const senza = (p) => p.blocchi.filter((b) => b.tipo !== 'richiamo');
const esame = (id, cfu, ore, giorni) => ({ id, tipo: 'misto', cfu, fabbisognoMin: ore * 60, data: addDays(lun, giorni) });
const spuntato = { 'A|2026-11-20|richiamo#0': { esameId: 'A', minuti: 30, data: '2026-11-20' } };
const inFocus = { 'A|focus|s1|0': { esameId: 'A', minuti: 30, data: '2026-11-20', bloccoId: 'A|2026-11-20|richiamo#0' } };

test('30 minuti, uno per esame a settimana, uno al giorno, da una settimana dopo il primo studio al ripasso finale', () => {
  const esami = [esame('A', 13, 60, 40), esame('B', 6, 25, 32), esame('C', 1, 8, 55)];
  const p = costruisciPiano({ esami, oggi: lun, liberi: () => 360 });
  const r = richiami(p);
  assert.ok(r.length >= 6, String(r.length));
  assert.ok(r.every((b) => b.minuti === RICHIAMO_MIN));
  assert.equal(new Set(r.map((b) => b.data)).size, r.length);
  assert.equal(new Set(r.map((b) => `${b.esameId}|${lunediDi(b.data)}`)).size, r.length);
  for (const b of r) {
    const e = esami.find((x) => x.id === b.esameId);
    const primo = p.blocchi.filter((x) => x.esameId === e.id && x.tipo === 'studio').map((x) => x.data).sort()[0];
    assert.ok(b.data >= addDays(primo, 7) && b.data < addDays(e.data, -giorniRipasso(e.cfu)));
  }
});

test('400 piani: studio, ripasso e rischi identici con e senza richiami; mai oltre le ore libere', () => {
  const rif = JSON.parse(readFileSync(new URL('./riferimento/piani400.json', import.meta.url)));
  for (const [i, p] of rif.piani.entries()) {
    const vuoti = new Set(p.giorniVuoti.map((g) => addDays(rif.oggi, g)));
    const liberi = (d) => (vuoti.has(d) ? 0 : p.oreGiorno * 60);
    const esami = p.esami.map((e, k) => ({ id: `E${k}`, tipo: 'misto', cfu: e.cfu, fabbisognoMin: e.ore * 60, data: addDays(rif.oggi, e.giorni) }));
    const con = costruisciPiano({ esami, oggi: rif.oggi, liberi });
    // storico con un richiamo in un futuro lontano: spegne i richiami, il resto deve restare uguale
    const spenti = Object.fromEntries(esami.map((e) => [e.id, { primoStudio: null, giorni: ['9999-01-01'] }]));
    const via = costruisciPiano({ esami, oggi: rif.oggi, liberi, richiami: spenti });
    assert.equal(richiami(via).length, 0);
    assert.deepEqual([senza(con), con.rischi], [via.blocchi, via.rischi], `piano ${i}`);
    const usati = {};
    for (const b of con.blocchi) usati[b.data] = (usati[b.data] ?? 0) + b.minuti;
    for (const [d, m] of Object.entries(usati)) assert.ok(m <= liberi(d), `piano ${i}, ${d}`);
  }
});

test('settimana piena o esame a rischio: nessun richiamo, nessun debito la settimana dopo', () => {
  const storico = { A: { primoStudio: '2026-11-01', giorni: [] } };
  assert.equal(richiami(costruisciPiano({ esami: [esame('A', 6, 100, 20)], oggi: lun, liberi: () => 120, richiami: storico })).length, 0);
  // liberi zero per la prima settimana, poi tempo: uno solo nella seconda, non due
  const p = costruisciPiano({ esami: [esame('A', 6, 10, 30)], oggi: lun, liberi: (d) => (d < addDays(lun, 7) ? 0 : 240), richiami: storico });
  assert.equal(richiami(p).filter((b) => lunediDi(b.data) === addDays(lun, 7)).length, 1);
});

test('richiamo già fatto questa settimana: il prossimo è la settimana dopo; quello fatto oggi non cambia il piano di oggi', () => {
  const x = { esami: [esame('A', 6, 10, 40)], oggi: addDays(lun, 2), liberi: () => 240 };
  const p = costruisciPiano({ ...x, richiami: { A: { primoStudio: '2026-11-01', giorni: [lun] } } });
  assert.ok(richiami(p)[0].data >= addDays(lun, 7));
  const oggi = '2026-11-20';
  assert.deepEqual(storicoRichiami({ ...spuntato, 'A|2026-11-02|studio#0': { esameId: 'A', minuti: 60, data: '2026-11-02' } }, oggi), { A: { primoStudio: '2026-11-02', giorni: [] } });
});

test('i minuti di richiamo non sono studio, spuntati o in Focus: ore dell’esame, sigillo, stima personale', () => {
  for (const fatti of [spuntato, inFocus]) {
    assert.ok(Object.entries(fatti).every(([id, f]) => eRichiamo(id, f)));
    assert.deepEqual(fattiPrimaDi(fatti, lun), {});
    assert.equal(progressoEsami([{ id: 'A', fabbisognoMin: 600, fattiMin: 100 }], fatti, '2026-11-20')[0].fattiMin, 100);
    assert.equal(minutiStudiati(fatti, 'A'), 0);
  }
  assert.equal(eRichiamo('A|2026-11-20|ripasso#0', {}), false);
});

test('punti: stessa regola di ogni sessione del piano', () => {
  const ripasso = { 'A|2026-11-20|ripasso#0': { esameId: 'A', minuti: 30, data: '2026-11-20' } };
  assert.equal(punti({ fatti: spuntato }).totale, punti({ fatti: ripasso }).totale);
});

test('argomento: solo quelli già studiati, uno diverso ogni volta, poi si ricomincia; senza argomenti nessuno', () => {
  const lista = [{ id: 'a', stato: 'studiato' }, { id: 'b', stato: null }, { id: 'c', stato: 'ripassato' }];
  assert.deepEqual([0, 1, 2].map((n) => argomentoDelRichiamo(lista, n).id), ['a', 'c', 'a']);
  assert.equal(argomentoDelRichiamo([{ id: 'b', stato: null }], 0), null);
  assert.equal(argomentoDelRichiamo([], 3), null);
  const s = { id: 'A|x|richiamo#0', tipo: 'richiamo', esameId: 'A', minuti: 30, fatto: false };
  assert.equal(argomentiPerSessioni([s], { A: lista }, { A: 600 }).size, 0); // non propone argomenti nuovi
});

test('totali di Settimana e della barra di oggi senza richiami', () => {
  const pianificati = [{ esameId: 'A', data: lun, minuti: 60, tipo: 'studio' }, { esameId: 'B', data: lun, minuti: 30, tipo: 'richiamo' }];
  const s = settimana({ dataRif: lun, oggi: lun, occupazioni: [], pianificati, esami: [] });
  assert.deepEqual([s.studioMin, s.richiamoMin, s.giorni[0].studioMin, s.perEsame.map((e) => e.esameId)], [60, 30, 60, ['A']]);
  assert.equal(pianificatoMin(s.giorni[0].daFare), 60);
  assert.ok(s.giorni[0].daFare.some((a) => a.tipo === 'richiamo' && a.etichetta === 'Richiamo'));
});
