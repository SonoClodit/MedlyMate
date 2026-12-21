// Apprendimento dei pasti con base (07/12/2026): 7 registrazioni, la base riempie i posti mancanti, la mediana non
// si sposta per un'eccezione isolata. `domandaPasto` chiede solo quando il modello non è ancora affidabile.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  REGISTRAZIONI_MINIME, modelloPasti, registraPasto, storicoPasti, domandaPasto, segnaPastoChiesto, pastiDelGiorno, occupazioniPasti, rifiutaPasto,
} from '../src/core/abitudini.js';
import { addDays } from '../src/core/dates.js';

const h = (hh, mm = 0) => hh * 60 + mm;
const OGGI = '2026-11-25';
const BASE = { pranzo: { daMin: h(13), aMin: h(13, 45) }, cena: { daMin: h(20), aMin: h(20, 45) } };
// registrazioni di pranzo: [giorniFa, daMin]
const storico = (voci) => {
  let imp = {};
  for (const [fa, daMin] of voci) imp = { ...imp, pastiStorico: registraPasto(imp, { data: addDays(OGGI, -fa), daMin, aMin: daMin + 45 }) };
  return imp.pastiStorico ?? { pranzo: [], cena: [] };
};
const sette = (daMin = h(13, 30)) => Array.from({ length: 7 }, (_, i) => [i + 1, daMin]);

test('la soglia è 7 registrazioni', () => assert.equal(REGISTRAZIONI_MINIME, 7));

test('solo la base: il modello è la base', () => {
  const m = modelloPasti({ pranzo: [], cena: [] }, BASE);
  assert.equal(m.pranzo.daMin, h(13));
  assert.equal(m.pranzo.aMin, h(13, 45));
  assert.equal(m.cena.daMin, h(20));
});

test('6 registrazioni alle 13:30 più un’eccezione alle 15:00: mediana 13:30, l’eccezione non sposta nulla', () => {
  const m = modelloPasti(storico([...sette().slice(0, 6), [7, h(15)]]), BASE, OGGI);
  assert.equal(m.pranzo.daMin, h(13, 30));
});

test('con meno di 7 registrazioni la base riempie i posti mancanti', () => {
  // 3 alle 13:30 + 4 posti di base (13:00): la mediana resta alla base
  assert.equal(modelloPasti(storico(sette().slice(0, 3)), BASE, OGGI).pranzo.daMin, h(13));
  // 5 alle 13:30 + 2 di base: la mediana passa a 13:30
  assert.equal(modelloPasti(storico(sette().slice(0, 5)), BASE, OGGI).pranzo.daMin, h(13, 30));
});

test('meno di 7 registrazioni e senza base: nessun modello', () => {
  assert.deepEqual(modelloPasti(storico(sette().slice(0, 6))), {});
  assert.equal(modelloPasti(storico(sette())).pranzo.daMin, h(13, 30));
});

test('affidabile: 7 registrazioni concentrate negli ultimi 14 giorni sì; vecchie o sparse no', () => {
  assert.equal(modelloPasti(storico(sette()), BASE, OGGI).pranzo.affidabile, true);
  const vecchie = sette().map(([fa, m]) => [fa + 30, m]);
  assert.equal(modelloPasti(storico(vecchie), BASE, OGGI).pranzo.affidabile, false);
  const sparse = [h(11), h(12), h(13), h(14), h(15), h(11), h(15)].map((m, i) => [i + 1, m]);
  assert.equal(modelloPasti(storico(sparse), BASE, OGGI).pranzo.affidabile, false, 'scarto mediano oltre 15 minuti');
  assert.equal(modelloPasti(storico(sette().slice(0, 6)), BASE, OGGI).pranzo.affidabile, false);
});

test('domandaPasto: null finché il pasto non è trascorso, poi chiede', () => {
  const imp = { pastiAbituali: BASE };
  assert.equal(domandaPasto(imp, OGGI, h(13, 44)), null);
  assert.deepEqual(domandaPasto(imp, OGGI, h(13, 45)), { fascia: 'pranzo', daMin: h(13), aMin: h(13, 45) });
  assert.equal(domandaPasto(imp, OGGI, h(16))?.fascia, 'pranzo');
});

test('domandaPasto: null con un evento nella fascia, con pastiNo, con pastiChiesti, con modello affidabile', () => {
  const ora = h(14);
  const evento = { perGiorno: { [OGGI]: { eventi: [{ id: 'p', tipo: 'pasto', daMin: h(12, 30), aMin: h(13, 15) }] } } };
  assert.equal(domandaPasto(evento, OGGI, ora), null);
  assert.equal(domandaPasto({ perGiorno: { [OGGI]: { eventi: [], pastiNo: ['pranzo'] } } }, OGGI, ora), null);
  assert.equal(domandaPasto({ perGiorno: { [OGGI]: { eventi: [], pastiChiesti: ['pranzo'] } } }, OGGI, ora), null);
  assert.equal(domandaPasto({ pastiStorico: storico(sette()) }, OGGI, ora), null);
  // registrazione di oggi già data: non si richiede
  assert.equal(domandaPasto({ pastiStorico: storico([[0, h(13)]]) }, OGGI, ora), null);
});

test('risposta «No»: segna la fascia come chiesta e non crea registrazioni', () => {
  const imp = { pastiAbituali: BASE, pastiStorico: storico(sette().slice(0, 2)) };
  const g = segnaPastoChiesto({ eventi: [] }, 'pranzo');
  assert.deepEqual(g.pastiChiesti, ['pranzo']);
  assert.equal(segnaPastoChiesto(g, 'pranzo'), g, 'idempotente');
  const dopo = { ...imp, perGiorno: { [OGGI]: g } };
  assert.deepEqual(dopo.pastiStorico, imp.pastiStorico);
  assert.equal(storicoPasti(dopo).pranzo.length, 2);
  assert.equal(domandaPasto(dopo, OGGI, h(14)), null);
  assert.equal(domandaPasto(dopo, OGGI, h(21))?.fascia, 'cena', 'la cena è un’altra fascia');
});

test('senza orari impostati valgono i predefiniti (pranzo 13:00, cena 20:00): nel piano e nella domanda del pranzo', () => {
  assert.deepEqual(pastiDelGiorno({}, OGGI).map((p) => [p.fascia, p.daMin]), [['pranzo', h(13)], ['cena', h(20)]]);
  assert.equal(occupazioniPasti({}, OGGI, OGGI).length, 2);
  assert.equal(domandaPasto({}, OGGI, h(14))?.fascia, 'pranzo');
});

test('pastiDelGiorno e occupazioniPasti usano imp.pastiAbituali come base', () => {
  const p = pastiDelGiorno({ pastiAbituali: BASE }, OGGI);
  assert.deepEqual(p.map((x) => [x.fascia, x.daMin, x.aMin]), [['pranzo', h(13), h(13, 45)], ['cena', h(20), h(20, 45)]]);
  const q = pastiDelGiorno({ pastiAbituali: { pranzo: { daMin: h(12), aMin: h(12, 30) } } }, OGGI);
  assert.deepEqual(q.map((x) => x.fascia), ['pranzo', 'cena'], 'una fascia senza orario impostato usa il predefinito');
  assert.deepEqual(q.find((x) => x.fascia === 'pranzo'), { fascia: 'pranzo', daMin: h(12), aMin: h(12, 30), origine: 'previsto' });
  assert.equal(occupazioniPasti({ pastiAbituali: BASE }, OGGI, OGGI).length, 2);
  assert.equal(pastiDelGiorno({ pastiAbituali: BASE, perGiorno: { [OGGI]: rifiutaPasto({ eventi: [] }, 'pranzo') } }, OGGI).length, 1);
});

test('domandaPasto: non oltre 3 ore dalla fine prevista del pasto', () => {
  const imp = { pastiAbituali: BASE };
  assert.equal(domandaPasto(imp, OGGI, h(13, 45) + 180)?.fascia, 'pranzo');
  assert.equal(domandaPasto(imp, OGGI, h(13, 45) + 181), null);
  assert.notEqual(domandaPasto(imp, OGGI, h(23, 0))?.fascia, 'pranzo', 'alle 23 non chiede più il pranzo');
});

test('domandaPasto: dopo 3 «No» di fila senza registrazione smette (chi salta il pasto)', () => {
  const chiesti = (n) => Object.fromEntries(Array.from({ length: n }, (_, i) => [addDays(OGGI, -(i + 1)), { eventi: [], pastiChiesti: ['pranzo'], pastiSaltati: ['pranzo'] }]));
  assert.equal(domandaPasto({ pastiAbituali: BASE, perGiorno: chiesti(2) }, OGGI, h(14))?.fascia, 'pranzo');
  assert.equal(domandaPasto({ pastiAbituali: BASE, perGiorno: chiesti(3) }, OGGI, h(14)), null);
  // una registrazione in uno di quei giorni interrompe la serie: si torna a chiedere
  const conRegistrazione = { pastiAbituali: BASE, perGiorno: chiesti(3), pastiStorico: storico([[2, h(13)]]) };
  assert.equal(domandaPasto(conRegistrazione, OGGI, h(14))?.fascia, 'pranzo');
});

test('registrazioni vecchie di oltre 28 giorni non contano: il modello torna alla base', () => {
  const vecchie = Array.from({ length: 7 }, (_, i) => [60 + i, h(15)]); // 60–66 giorni fa, tutte alle 15:00
  const m = modelloPasti(storico(vecchie), BASE, OGGI);
  assert.equal(m.pranzo.daMin, h(13), 'solo la base: le abitudini di due mesi fa non pesano');
  assert.equal(m.pranzo.n, 0);
  // senza `oggi` (nessun riferimento) si usa l'ultima registrazione: comportamento invariato
  assert.equal(modelloPasti(storico(vecchie), BASE).pranzo.daMin, h(15));
});

test('una registrazione recente pesa, una di 29 giorni fa no', () => {
  const m = modelloPasti(storico([[1, h(14)], [29, h(15)]]), BASE, OGGI);
  assert.equal(m.pranzo.n, 1);
});

test('la prima settimana: dopo 1, 2, 3 e 7 giorni di pranzo alle 14:00 con base 13:00 il modello si sposta gradualmente', () => {
  const dopo = (n) => modelloPasti(storico(Array.from({ length: n }, (_, i) => [i + 1, h(14)])), BASE, OGGI).pranzo.daMin;
  assert.deepEqual([0, 1, 2, 3, 4, 7].map(dopo), [h(13), h(13), h(13), h(13), h(14), h(14)]);
});
