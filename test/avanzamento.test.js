// Avanzamento di oggi (C-1): per materia quota, fatto, resta, in più; la barra di oggi non lascia che lo studio
// in più di una materia copra quello che manca a un'altra. Solo minuti: nessun orario.
import test from 'node:test';
import assert from 'node:assert/strict';
import { avanzamentoOggi, prossimaMateria } from '../src/core/avanzamento.js';
import { calcolaGiornata } from '../src/core/calcolo.js';

const oggi = '2026-12-22';
const quote = [{ esameId: 'ANA', tipo: 'studio', minuti: 260 }, { esameId: 'FIS', tipo: 'studio', minuti: 240 }];
const esami = [{ id: 'ANA', data: '2027-01-18' }, { id: 'FIS', data: '2027-01-13' }];
const focus = (esameId, minuti, n = 0) => ({ [`${esameId}|focus|s${n}|0`]: { esameId, minuti, data: oggi } });
const di = (a, id) => a.materie.find((m) => m.esameId === id);
const pct = (x) => Math.round(x * 100);
const calcola = (fatti) => avanzamentoOggi({ quote, fatti, oggi, esami });

test('mattina: niente fatto, restano le quote intere', () => {
  const a = calcola({});
  assert.deepEqual(a.materie.map((m) => [m.esameId, m.quota, m.fatto, m.resta, m.inPiu]), [['ANA', 260, 0, 260, 0], ['FIS', 240, 0, 240, 0]]);
  assert.deepEqual([a.totale.quota, a.totale.contato, a.totale.resta, a.totale.frazione], [500, 0, 500, 0]);
});

test('dopo 1 h 15 di Anatomia: 29% la materia, 15% oggi', () => {
  const a = calcola(focus('ANA', 75));
  assert.deepEqual([di(a, 'ANA').resta, pct(di(a, 'ANA').frazione), di(a, 'FIS').resta], [185, 29, 240]);
  assert.deepEqual([a.totale.resta, pct(a.totale.frazione)], [425, 15]);
});

test('lo studio in più di una materia non copre quella che manca', () => {
  const a = calcola({ ...focus('ANA', 290, 1), ...focus('FIS', 60, 2) });
  assert.deepEqual([di(a, 'ANA').resta, di(a, 'ANA').inPiu, di(a, 'ANA').frazione], [0, 30, 1]);
  assert.deepEqual([di(a, 'FIS').resta, pct(di(a, 'FIS').frazione)], [180, 25]);
  assert.deepEqual([a.totale.contato, a.totale.registrato, a.totale.resta, a.totale.inPiu, pct(a.totale.frazione)], [320, 350, 180, 30, 64]);
});

test('contano solo i fatti di oggi, senza i richiami', () => {
  const a = calcola({
    ...focus('ANA', 30),
    'ANA|2026-12-21|studio': { esameId: 'ANA', minuti: 100, data: '2026-12-21' },
    [`ANA|${oggi}|richiamo`]: { esameId: 'ANA', minuti: 30, data: oggi },
    'ANA|focus|r|0': { esameId: 'ANA', minuti: 30, data: oggi, bloccoId: `ANA|${oggi}|richiamo` },
  });
  assert.deepEqual([di(a, 'ANA').fatto, a.totale.registrato], [30, 30]);
});

test('due quote della stessa materia (studio e ripasso) sono una materia sola', () => {
  const a = avanzamentoOggi({ quote: [...quote, { esameId: 'ANA', tipo: 'ripasso', minuti: 60 }], fatti: {}, oggi, esami });
  assert.deepEqual([di(a, 'ANA').quota, di(a, 'ANA').ripasso, a.materie.length], [320, 60, 2]);
  assert.deepEqual(di(a, 'ANA').blocchi.map((b) => [b.id, b.minuti]), [[`ANA|${oggi}|studio`, 260], [`ANA|${oggi}|ripasso`, 60]]);
});

test('fatti vecchi con #n, daMin e aMin: stessi totali; «segnati» sono solo le spunte', () => {
  const b = `ANA|${oggi}|studio`;
  const a = calcola({
    [`${b}#0`]: { esameId: 'ANA', minuti: 90, data: oggi, daMin: 540, aMin: 630 },
    ...focus('ANA', 20),
    [`FIS|${oggi}|studio`]: { esameId: 'FIS', minuti: 0, data: oggi, chiuso: true },
  });
  assert.deepEqual([di(a, 'ANA').fatto, di(a, 'ANA').segnati], [110, [`${b}#0`]]);
  assert.deepEqual([di(a, 'FIS').fatto, di(a, 'FIS').segnati], [0, []]);
});

test('prossima materia: la quota aperta con la scadenza più stretta', () => {
  assert.equal(prossimaMateria(calcola({})).esameId, 'FIS');
  assert.equal(prossimaMateria(calcola(focus('FIS', 240))).esameId, 'ANA');
  assert.equal(prossimaMateria(calcola({ ...focus('FIS', 240, 1), ...focus('ANA', 260, 2) })), null);
});

test('la quota resta ferma: Focus e spunte di oggi non la cambiano', () => {
  const piani = [{ corso: 'M', anno: 1, nome: 'ANATOMIA', cfu: 13, tipo: 'misto' }];
  const imp = { corso: 'M', anno: 1, oreStudio: { 0: 8, 1: 8, 2: 8, 3: 8, 4: 8, 5: 8, 6: 8 } };
  const appelli = { ANATOMIA: { appelli: ['2027-01-18'], scelto: '2027-01-18' } };
  const g = (fatti) => calcolaGiornata({ oggi, imp, piani, appelli, fatti, chiave: 'M|1' });
  const prima = g({}).quoteOggi;
  assert.ok(prima.length > 0);
  const dopo = g({ ...focus('ANATOMIA', 120), [`ANATOMIA|${oggi}|studio#0`]: { esameId: 'ANATOMIA', minuti: 60, data: oggi } });
  assert.deepEqual(dopo.quoteOggi, prima);
  assert.equal(avanzamentoOggi({ quote: dopo.quoteOggi, fatti: focus('ANATOMIA', 120), oggi, esami: dopo.esami }).materie[0].resta, prima[0].minuti - 120);
});

// La barra di Focus mostra i minuti di oggi della materia in corso anche se non è nel piano di oggi.
test('fattoOggiDi: minuti registrati oggi per la materia, anche fuori dal piano', async () => {
  const { fattoOggiDi } = await import('../src/core/avanzamento.js');
  const fatti = {
    'A|focus|s1|0': { esameId: 'A', minuti: 20, data: '2026-12-22' },
    'A|focus|s2|0': { esameId: 'A', minuti: 10, data: '2026-12-21' },
    'B|focus|s1|0': { esameId: 'B', minuti: 5, data: '2026-12-22' },
  };
  assert.equal(fattoOggiDi(fatti, '2026-12-22', 'A'), 20);
  assert.equal(fattoOggiDi(fatti, '2026-12-22', 'C'), 0);
});
