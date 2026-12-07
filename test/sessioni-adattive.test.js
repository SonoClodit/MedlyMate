// Durata adattiva delle sessioni al primo Focus tardivo: le sessioni non ancora iniziate slittano dello stesso ritardo
// (durate, ordine e pause conservate) se entrano; altrimenti si riorganizzano, senza sovrapporre, senza minuti in più
// e dichiarando ciò che non entra. Scenari: anticipo, ritardo con tutto che entra, ritardo grande, impegni, pasti,
// sessioni già fatte, tempo insufficiente, tetto di durata.
import test from 'node:test';
import assert from 'node:assert/strict';
import { giornata, idSessione, BLOCCO_MAX } from '../src/core/oggi.js';
import { registraRitardo } from '../src/core/giorno.js';
import { formatoDurata } from '../src/core/testi.js';

const oggi = '2026-11-25';
const h = (x) => { const [a, b = 0] = String(x).split(':').map(Number); return a * 60 + b; };
const f = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const esami = [{ id: 'A', nome: 'A', data: '2027-01-15' }, { id: 'B', nome: 'B', data: '2027-01-20' }];
const pianificati = [{ esameId: 'A', data: oggi, minuti: 180, tipo: 'studio' }, { esameId: 'B', data: oggi, minuti: 120, tipo: 'studio' }];
const pranzo = { data: oggi, daMin: h('12'), aMin: h('13'), tipo: 'impegno', titolo: 'Pranzo', margine: 0, viaggio: false };
const impegno = (da, a, tipo = 'impegno', titolo = 'Impegno') => ({ data: oggi, daMin: h(da), aMin: h(a), tipo, titolo, margine: 0, viaggio: false, previsto: tipo === 'pasto' });

const calcola = ({ ritardo, fatti = {}, occ = [pranzo], blocchi = pianificati, opzioni = {} } = {}) => giornata({
  oggi, occupazioni: occ, pianificati: blocchi, esami, fatti,
  opzioni: { ...opzioni, perGiorno: ritardo ? { [oggi]: { ritardo } } : {} },
});
const orari = (g) => g.daFare.map((s) => [s.id, s.daMin, s.aMin]);
const tot = (g) => g.daFare.reduce((t, s) => t + s.minuti, 0);
const senzaSovrapposizioni = (g) => {
  const v = [...g.daFare].sort((a, b) => a.daMin - b.daMin);
  return v.every((s, i) => i === 0 || s.daMin >= v[i - 1].aMin);
};
const nonFatte = (g) => g.daFare.filter((s) => !s.fatto);
const senzaSpazio = (g) => g.avvisi.find((a) => a.tipo === 'senza-spazio');
const sovrappone = (s, [da, a]) => s.daMin < a && da < s.aMin;

// --- (1) avvio in anticipo: nessun ritardo, la giornata resta quella di sempre ---

test('(1) avvio in anticipo: registraRitardo non registra nulla e la giornata è quella di sempre', () => {
  const aperte = [{ id: 'A#0', blocco: 'A', daMin: h('13'), fatto: false }];
  const r = registraRitardo({}, aperte, 'A', h('12:30'));
  assert.deepEqual(r, {});
  assert.deepEqual(orari(calcola({ opzioni: r })), orari(calcola()));
});

test('(1) un ritardo negativo passato direttamente a giornata non cambia nulla', () => {
  const base = calcola();
  assert.deepEqual(orari(calcola({ ritardo: { da: h('13'), a: h('12:30') } })), orari(base));
});

// --- (2) avvio in ritardo di 30 minuti con tutto che entra ---

const bl45 = [
  { esameId: 'A', data: oggi, minuti: 60, tipo: 'ripasso' },
  { esameId: 'A', data: oggi, minuti: 45, tipo: 'studio' },
  { esameId: 'B', data: oggi, minuti: 75, tipo: 'studio' },
];

test('(2) ritardo 30 min, con durate 60/45/75 (non da 90): stesse durate, stesso ordine, slittamento esatto', () => {
  const base = calcola({ blocchi: bl45 });
  // nessuna pausa programmata: i blocchi sono uno dopo l'altro
  assert.deepEqual(orari(base).map((x) => [x[1], x[2]]), [[h('13'), h('14')], [h('14'), h('14:45')], [h('14:45'), h('16')]]);
  const g = calcola({ blocchi: bl45, ritardo: { da: h('13'), a: h('13:30') } });
  assert.deepEqual(orari(g).map((x) => x.slice(1)), [[h('13:30'), h('14:30')], [h('14:30'), h('15:15')], [h('15:15'), h('16:30')]]);
  assert.deepEqual(g.daFare.map((s) => s.minuti), [60, 45, 75]);
  assert.equal(tot(g), 180);
  assert.deepEqual(g.daFare.map((s) => s.id), base.daFare.map((s) => s.id));
});

test('(2) ritardo 30 min con blocchi lunghi: slittati di 30 min, nessuna pausa programmata', () => {
  const base = calcola();
  const g = calcola({ ritardo: { da: h('13'), a: h('13:30') } });
  assert.deepEqual(g.daFare.map((s) => [s.daMin, s.aMin]), base.daFare.map((s) => [s.daMin + 30, s.aMin + 30]));
  assert.equal(g.pause, undefined);
  assert.equal(tot(g), tot(base));
  assert.equal(senzaSpazio(g), undefined);
});

// --- (3) avvio molto in ritardo: non tutto entra ---

test('(3) avvio 08:00 → 17:30: ciò che non entra è dichiarato, nessuna sessione falsa, nessun minuto in più', () => {
  const g = calcola({ ritardo: { da: h('8'), a: h('17:30') } });
  // una materia per blocco: A (180) e B (90 di 120) non si uniscono, il resto è dichiarato
  assert.deepEqual(orari(g).map((x) => x.slice(1)), [[h('17:30'), h('20:30')], [h('20:30'), h('22')]]);
  assert.equal(tot(g), 270);
  const fuori = senzaSpazio(g);
  assert.ok(fuori, 'l’avviso di tempo insufficiente deve esserci');
  assert.ok(fuori.titolo.includes(formatoDurata(300 - tot(g))), `l’avviso dichiara ${formatoDurata(300 - tot(g))}`);
  assert.ok(senzaSovrapposizioni(g));
  assert.ok(g.daFare.every((s) => s.daMin >= h('17:30')), 'niente prima dell’avvio reale');
});

test('(3) ritardo grande: il totale collocato più il dichiarato è esattamente il richiesto', () => {
  const g = calcola({ ritardo: { da: h('13'), a: h('21:30') } });
  const richiesti = pianificati.reduce((t, b) => t + b.minuti, 0);
  assert.ok(tot(g) < richiesti);
  assert.ok(senzaSpazio(g));
  assert.ok(senzaSpazio(g).titolo.includes(formatoDurata(richiesti - tot(g))));
  assert.ok(senzaSovrapposizioni(g));
});

// --- (4) impegni: le sessioni slittate non si sovrappongono a una lezione o a un impegno ---

test('(4) lezione 10-11 e avvio 08:00 → 08:30 con preferenza mattina: nessuna sessione dentro la lezione', () => {
  const lezione = impegno('10', '11', 'lezione', 'Anatomia');
  const g = calcola({ occ: [lezione], ritardo: { da: h('8'), a: h('8:30') }, opzioni: { preferenza: 'mattina' } });
  assert.ok(nonFatte(g).every((s) => !sovrappone(s, [h('10'), h('11')])));
  assert.ok(senzaSovrapposizioni(g));
  assert.equal(tot(g), 300);
});

test('(4) impegno 14-15 con preferenza mattina e avvio 08:00 → 08:30: la sessione che slitterebbe dentro l’impegno va altrove', () => {
  const imp = impegno('14', '15');
  const g = calcola({ occ: [imp], ritardo: { da: h('8'), a: h('8:30') }, opzioni: { preferenza: 'mattina' } });
  assert.ok(nonFatte(g).every((s) => !sovrappone(s, [h('14'), h('15')])));
  assert.ok(senzaSovrapposizioni(g));
  assert.equal(tot(g), 300);
  assert.equal(senzaSpazio(g), undefined);
});

// --- (5) pasti previsti: cena 19-20 non si sovrappone ---

test('(5) cena prevista 19-20 e ritardo 30 min: nessuna sessione nella cena, pranzo intatto, nessun minuto perso', () => {
  const cena = impegno('19', '20', 'pasto', 'Cena');
  const g = calcola({ occ: [pranzo, cena], ritardo: { da: h('13'), a: h('13:30') } });
  assert.ok(nonFatte(g).every((s) => !sovrappone(s, [h('19'), h('20')])));
  assert.ok(nonFatte(g).every((s) => !sovrappone(s, [h('12'), h('13')])));
  assert.ok(senzaSovrapposizioni(g));
  assert.equal(tot(g), 300);
  assert.equal(senzaSpazio(g), undefined);
});

// --- (6) sessioni già completate: conservate con il loro orario, non duplicate ---

test('(6) sessione già fatta 13:30-15:00 con ritardo: resta lì, il resto slitta, nessun id duplicato', () => {
  const blocco = `A|${oggi}|studio`;
  const fatti = { [idSessione(blocco, 0)]: { esameId: 'A', minuti: 90, data: oggi, daMin: h('13:30'), aMin: h('15') } };
  const g = calcola({ ritardo: { da: h('13'), a: h('13:30') }, fatti });
  const fatta = g.daFare.filter((s) => s.fatto);
  assert.deepEqual(fatta.map((s) => [s.id, s.daMin, s.aMin]), [[idSessione(blocco, 0), h('13:30'), h('15')]]);
  // la sessione fatta non si muove; il resto scorre in blocchi continui dalla sua fine
  assert.deepEqual(nonFatte(g).map((s) => [s.daMin, s.aMin]), [[h('15'), h('16:30')], [h('16:30'), h('18:30')]]);
  assert.equal(tot(g), 300);
  assert.equal(new Set(g.daFare.map((s) => s.id)).size, g.daFare.length, 'id unici');
  assert.ok(senzaSovrapposizioni(g));
});

test('(6) sessione già fatta prima del ritardo: nessuna sessione nuova la copre, la sua durata resta nel totale', () => {
  const blocco = `A|${oggi}|studio`;
  const fatti = { [idSessione(blocco, 0)]: { esameId: 'A', minuti: 90, data: oggi, daMin: h('13'), aMin: h('14:30') } };
  const g = calcola({ ritardo: { da: h('14:45'), a: h('15:15') }, fatti });
  assert.ok(nonFatte(g).every((s) => !sovrappone(s, [h('13'), h('14:30')])));
  assert.equal(tot(g), 300);
  assert.equal(g.daFare.filter((s) => s.fatto).length, 1);
});

// --- (7) tempo insufficiente: i minuti non collocati risultano e il totale torna ---

test('(7) tempo insufficiente: collocato + non collocato = minuti da fare, e il non collocato è dichiarato', () => {
  const richiesti = 300;
  const g = calcola({ ritardo: { da: h('8'), a: h('18') } });
  const collocati = tot(g);
  const fuori = senzaSpazio(g);
  assert.ok(collocati < richiesti);
  assert.ok(fuori, 'deve esserci l’avviso');
  assert.ok(fuori.titolo.includes(formatoDurata(richiesti - collocati)));
});

// --- (8) tetto di durata ---

test('(8) nessun blocco supera BLOCCO_MAX, nemmeno dopo lo slittamento o la riorganizzazione', () => {
  for (const ritardo of [{ da: h('13'), a: h('13:30') }, { da: h('8'), a: h('17:30') }, { da: h('13'), a: h('16') }]) {
    const g = calcola({ ritardo });
    assert.ok(nonFatte(g).every((s) => s.minuti <= BLOCCO_MAX), JSON.stringify(ritardo));
  }
});

test('(8) con slittamento possibile la durata di ogni sessione resta quella originale', () => {
  const base = calcola({ blocchi: bl45 });
  const g = calcola({ blocchi: bl45, ritardo: { da: h('13'), a: h('13:30') } });
  assert.deepEqual(g.daFare.map((s) => s.minuti), base.daFare.map((s) => s.minuti));
});

// --- (9) piano come suggerimento: lo studente non è obbligato a fermarsi ---

test('(9) nessuna pausa programmata: le pause le decide lo studente in Focus', () => {
  const g = calcola({ ritardo: { da: h('13'), a: h('13:30') } });
  assert.equal(g.pause, undefined);
});

test('(9) la giornata con ritardo è stabile: stessi dati, stesso piano', () => {
  const a = calcola({ ritardo: { da: h('8'), a: h('17:30') } });
  const b = calcola({ ritardo: { da: h('8'), a: h('17:30') } });
  assert.deepEqual(orari(a), orari(b));
});
