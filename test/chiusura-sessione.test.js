// Chiusura di una sessione parziale (08/12/2026): «Segna fatta» su un blocco con minuti già registrati in Focus
// accredita solo i minuti reali, chiude il blocco per oggi e rimanda il resto nei recuperi dei giorni successivi.
// Senza minuti di Focus la sessione conta per intera, come prima. Annullare riapre il blocco senza minuti fantasma.
import test from 'node:test';
import assert from 'node:assert/strict';
import { giornata, minutiFatti } from '../src/core/oggi.js';
import { segnaSessione } from '../src/core/giorno.js';
import { recuperiDa, fattiPrimaDi } from '../src/core/stato.js';
import { avvia, termina, fattiDaSessione } from '../src/core/focus.js';

const MIN = 60_000;
const T0 = Date.parse('2026-11-25T08:00:00Z');
const oggi = '2026-11-25';
const domani = '2026-11-26';
const esami = [{ id: 'A', nome: 'A', data: '2027-01-15' }];
const pianificati = [{ esameId: 'A', data: oggi, minuti: 180, tipo: 'studio' }];
const blocco = `A|${oggi}|studio`;
const daFareDi = (fatti) => giornata({ oggi, occupazioni: [], pianificati, esami, fatti, opzioni: {} }).daFare;
const focus60 = { 'A|focus|s1|0': { esameId: 'A', minuti: 60, data: oggi, bloccoId: blocco } };
const ieriDi = (blocchi) => ({ data: oggi, blocchi });

test('minutiFatti conta anche i minuti di Focus legati al blocco', () => {
  assert.equal(minutiFatti(focus60, blocco), 60);
  assert.equal(minutiFatti({ ...focus60, 'B|focus|s2|0': { esameId: 'B', minuti: 40, data: oggi } }, blocco), 60, 'senza legame non conta');
});

test('«Segna fatta» senza minuti di Focus: la sessione conta per intera, come prima', () => {
  const s = daFareDi({})[0];
  const r = segnaSessione({ fatti: {}, sessione: s, daFare: daFareDi({}), oggi });
  assert.equal(r.parziale, false);
  assert.equal(r.accreditati, 180);
  assert.equal(r.recuperi, 0);
  assert.equal(r.fatti[s.id].minuti, 180);
  assert.equal(r.fatti[blocco], undefined);
});

test('«Segna fatta» con 60 minuti già in Focus: accredita 60, chiude il blocco per oggi, 120 nei recuperi', () => {
  const s = daFareDi(focus60)[0];
  const r = segnaSessione({ fatti: focus60, sessione: s, daFare: daFareDi(focus60), oggi });
  assert.equal(r.parziale, true);
  assert.equal(r.accreditati, 60);
  assert.equal(r.recuperi, 120);
  assert.equal(minutiFatti(r.fatti, blocco), 60, 'solo i minuti reali');
  // il blocco è chiuso per oggi: nessuna sessione resta da fare
  assert.ok(daFareDi(r.fatti).every((x) => x.fatto));
  // il giorno dopo il resto torna come recupero, e l'esame ha 60 minuti reali
  assert.deepEqual(recuperiDa({ pianoPrecedente: ieriDi(pianificati), fatti: r.fatti, oggi: domani }).map((x) => x.minuti), [120]);
  assert.deepEqual(fattiPrimaDi(r.fatti, domani), { A: 60 });
});

test('annullare la chiusura riapre il blocco con i soli minuti di Focus', () => {
  const s = daFareDi(focus60)[0];
  const chiuso = segnaSessione({ fatti: focus60, sessione: s, daFare: daFareDi(focus60), oggi });
  const r = segnaSessione({ fatti: chiuso.fatti, sessione: s, daFare: daFareDi(chiuso.fatti), oggi });
  assert.deepEqual(r.fatti, focus60);
  assert.equal(r.parziale, false);
  assert.ok(daFareDi(r.fatti).some((x) => !x.fatto), 'il blocco torna aperto');
  assert.deepEqual(recuperiDa({ pianoPrecedente: ieriDi(pianificati), fatti: r.fatti, oggi: domani }).map((x) => x.minuti), [120]);
});

test('un blocco spuntato per intero (senza chiusura) non genera recuperi, come prima', () => {
  const intero = { [blocco]: { esameId: 'A', minuti: 180, data: oggi } };
  assert.deepEqual(recuperiDa({ pianoPrecedente: ieriDi(pianificati), fatti: intero, oggi: domani }), []);
});

test('Focus confermato «completata» con 60 minuti: il blocco si chiude per oggi e il resto torna nei recuperi', () => {
  let s = avvia({ id: 'f1', ora: T0, attivita: { esameId: 'A', argomento: '', bloccoId: blocco }, modo: 'libero' });
  s = termina(s, T0 + 60 * MIN);
  const nuovi = fattiDaSessione({ sessione: s, oggi, completati: [blocco] });
  const fatti = { ...nuovi };
  assert.equal(minutiFatti(fatti, blocco), 60);
  assert.ok(daFareDi(fatti).every((x) => x.fatto), 'il blocco è chiuso per oggi');
  assert.deepEqual(recuperiDa({ pianoPrecedente: ieriDi(pianificati), fatti, oggi: domani }).map((x) => x.minuti), [120]);
});

test('annullare la spunta intera di un blocco toglie la spunta di quella sessione e lascia fatte le altre', () => {
  // blocco da 300 minuti in due sessioni (240 + 60) spuntato per intero: annullare la prima riapre solo lei
  const lungo = [{ esameId: 'A', data: oggi, minuti: 300, tipo: 'studio' }];
  const daFare = giornata({ oggi, occupazioni: [], pianificati: lungo, esami, fatti: {}, opzioni: {} }).daFare;
  assert.equal(daFare.length, 2);
  const intero = { [blocco]: { esameId: 'A', minuti: 300, data: oggi } };
  const r = segnaSessione({ fatti: intero, sessione: daFare[0], daFare, oggi });
  assert.equal(r.fatti[blocco], undefined);
  assert.deepEqual(r.fatti[daFare[1].id], { esameId: 'A', minuti: daFare[1].minuti, data: oggi });
  assert.equal(r.fatti[daFare[0].id], undefined);
  assert.equal(r.parziale, false);
});
