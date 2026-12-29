// Pagine di materiale: correggono le ore per CFU (fattore tra 1 e 1,3, solo CFU di teoria); le pagine lette riducono quello che resta.
// Errore peggiore: sbagliare le ore di studio.
import { test } from 'node:test';
import { ripassoMinimoMin } from '../src/core/ripasso.js';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PAGINE_PER_CFU, fattorePagine, fabbisognoMin, fabbisognoConPagineLette } from '../src/core/carico.js';
import { addDays } from '../src/core/dates.js';
import { costruisciPiano } from '../src/core/piano.js';

// pagine.js si carica qui: finché non esiste falliscono solo i test che lo usano
const { pagineDi, impostaPagine, segnaPagineLette, pagineLetteDi, segnaPagineSessione } = await import('../src/core/pagine.js').catch(() => ({}));
const { calcolaGiornata } = await import('../src/core/calcolo.js');

const K = 'medicina|2';
const oggi = '2026-11-25';
const piani = [{ corso: 'medicina', anno: 2, nome: 'IMMUNOLOGIA', cfu: 9, tipo: 'mnemonico' }];
const appelli = { IMMUNOLOGIA: { appelli: ['2027-03-15'], scelto: '2027-03-15' } };
const impBase = { corso: 'medicina', anno: 2, oreStudio: { 0: 5, 1: 5, 2: 5, 3: 5, 4: 5, 5: 5, 6: 5 }, seguiti: null, tirocini: [], impegni: [], giornata: {}, sessioni: [], oreSessione: null, perGiorno: {} };
const calcola = (imp = impBase, fatti = {}) => calcolaGiornata({ oggi, imp, piani, appelli, fatti, chiave: K });
const conPagine = (n, altro = {}) => ({ ...impBase, pagine: { [K]: { IMMUNOLOGIA: n } }, ...altro });
const fabb = (imp, fatti) => calcola(imp, fatti).esami[0].fabbisognoMin;

test('25 pagine per CFU; il fattore sta tra 1 e 1,3', () => {
  assert.equal(PAGINE_PER_CFU, 25);
  assert.equal(fattorePagine(8, 200), 1);
  assert.equal(fattorePagine(8, 220), 1.1);
  assert.equal(fattorePagine(8, 10), 1);
  assert.equal(fattorePagine(8, 5000), 1.3);
  for (const p of [0, undefined, null, '', NaN, -5]) assert.equal(fattorePagine(8, p), 1, String(p));
});

test('senza pagine il calcolo è invariato', () => {
  const base = fabbisognoMin({ cfu: 9, tipo: 'misto', orePerCfu: 17.3, fattore: 1.1 });
  assert.equal(base, Math.round(9 * 17.3 * 1.1 * 60));
  assert.equal(fabbisognoMin({ cfu: 9, tipo: 'misto', orePerCfu: 17.3, fattore: 1.1, pagine: 0 }), base);
  const senza = calcola(impBase);
  for (const imp of [conPagine(0), { ...impBase, pagine: {} }, { ...impBase, pagineLette: {} }]) {
    const c = calcola(imp);
    assert.deepEqual(c.piano, senza.piano);
    assert.deepEqual(c.esami, senza.esami);
  }
});

test('più pagine = più ore, mai oltre il fattore', () => {
  const base = fabb(impBase);
  const valori = [50, 180, 225, 250, 290, 5000].map((n) => fabb(conPagine(n)));
  for (let i = 1; i < valori.length; i++) assert.ok(valori[i] >= valori[i - 1]);
  assert.ok(Math.abs(valori[0] - base) <= 1);
  assert.equal(valori[2], base); // 225 = 9 CFU × 25
  assert.ok(Math.abs(valori.at(-1) - base * 1.3) <= 1);
});

test('esame grande con poche pagine non esplode (e nemmeno crolla)', () => {
  const base = fabbisognoMin({ cfu: 18, tipo: 'misto' });
  assert.equal(fabbisognoMin({ cfu: 18, tipo: 'misto', pagine: 30 }), base);
  assert.equal(fabbisognoMin({ cfu: 18, tipo: 'misto', pagine: 999999 }), base * 1.3);
});

test('la stima mostrata segue le pagine e ricorda quella senza', () => {
  const s0 = calcola(impBase).esami[0].stima;
  const s = calcola(conPagine(270)).esami[0].stima;
  assert.equal(s.fattorePagine, 1.2);
  assert.ok(Math.abs(s.ore.consigliate - s0.ore.consigliate * 1.2) < 1e-9);
  assert.equal(s.oreSenzaPagine, s0.ore.consigliate);
  assert.equal(s0.fattorePagine, undefined);
});

test('impostaPagine: numero intero, vuoto o 0 = non indicato', () => {
  assert.equal(pagineDi(impostaPagine({}, K, 'X', ' 320 ').imp, K, 'X'), 320);
  assert.equal(pagineDi(impostaPagine(conPagine(5), K, 'IMMUNOLOGIA', '').imp, K, 'IMMUNOLOGIA'), 0);
  assert.equal(pagineDi({}, K, 'X'), 0);
  for (const x of ['-3', '1,5', 'abc', '100001']) assert.ok(impostaPagine({}, K, 'X', x).errore, x);
});

test('pagine lette: si sommano per sessione, senza contare due volte, e solo prima del giorno chiesto', () => {
  let imp = segnaPagineLette({}, K, 'X', { id: 's1', pagine: 20, data: '2026-11-23' });
  imp = segnaPagineLette(imp, K, 'X', { id: 's2', pagine: 15, data: oggi });
  imp = segnaPagineLette(imp, K, 'X', { id: 's1', pagine: 20, data: '2026-11-23' });
  assert.equal(pagineLetteDi(imp, K, 'X'), 35);
  assert.equal(pagineLetteDi(imp, K, 'X', { primaDi: oggi }), 20);
  assert.equal(pagineLetteDi(imp, K, 'Y'), 0);
  assert.equal(segnaPagineLette(imp, K, 'X', { id: 's3', pagine: 0, data: oggi }), imp);
});

test('pagine lette: riducono ciò che resta, senza sommarsi al tempo già studiato', () => {
  const a = { fabbisognoMin: 6000, pagine: 200 };
  assert.equal(fabbisognoConPagineLette({ ...a, lette: 0 }), 6000);
  assert.equal(fabbisognoConPagineLette({ ...a, lette: 50 }), 4500);
  // il tempo già speso su quelle pagine non si sottrae una seconda volta: resta il minore dei due residui
  assert.equal(fabbisognoConPagineLette({ ...a, lette: 50, fattiMin: 1500 }), 6000);
  assert.equal(fabbisognoConPagineLette({ ...a, lette: 100, fattiMin: 1000 }), 4000);
  // senza il totale delle pagine le pagine lette non contano
  assert.equal(fabbisognoConPagineLette({ fabbisognoMin: 6000, lette: 100 }), 6000);
});

test('pagine lette: la pratica resta tutta, e un esame non va mai sotto 60 minuti', () => {
  assert.equal(fabbisognoConPagineLette({ fabbisognoMin: 6000, praticaMin: 1000, pagine: 100, lette: 100 }), 1000);
  assert.equal(fabbisognoConPagineLette({ fabbisognoMin: 6000, pagine: 100, lette: 500 }), 60);
});

test('pagine lette nel piano: da domani, mai nella quota di oggi', () => {
  const base = fabb(conPagine(225));
  const lette = (data) => conPagine(225, { pagineLette: { [K]: { IMMUNOLOGIA: { s1: { n: 45, data } } } } });
  assert.equal(fabb(lette(oggi)), base);
  assert.equal(fabb(lette('2026-11-24')), Math.ceil(base * 0.8));
});

test('400 piani con le pagine non indicate: nessuna ora persa oltre al ripasso protetto', () => {
  const { piani: rif } = JSON.parse(readFileSync(new URL('./riferimento/piani400.json', import.meta.url), 'utf8'));
  for (const p of rif) {
    const vuoti = new Set(p.giorniVuoti.map((g) => addDays(oggi, g)));
    const esami = p.esami.map((e, i) => {
      const x = { id: `E${i}`, cfu: e.cfu, tipo: 'misto', data: addDays(oggi, e.giorni) };
      const min = Math.round(e.ore * 60);
      return { ...x, fabbisognoMin: fabbisognoConPagineLette({ fabbisognoMin: min, pagine: 0, lette: 0 }) };
    });
    const r = costruisciPiano({ esami, oggi, liberi: (d) => (vuoti.has(d) ? 0 : p.oreGiorno * 60) });
    assert.ok(r.rischi.reduce((t, x) => t + x.mancantiMin, 0) <= p.perseMin + esami.reduce((t, e) => t + ripassoMinimoMin(e.cfu) + 59, 0), `piano ${p.n}`);
  }
});

test('impostazioni: campi presenti dall’inizio e uniti tra due dispositivi', async () => {
  const { IMPOSTAZIONI_INIZIALI } = await import('../src/core/impostazioni.js');
  const { unisciStati } = await import('../src/core/sincronia.js');
  assert.deepEqual([IMPOSTAZIONI_INIZIALI.pagine, IMPOSTAZIONI_INIZIALI.pagineLette], [{}, {}]);
  const base = { impostazioni: segnaPagineLette(conPagine(100), K, 'IMMUNOLOGIA', { id: 'a', pagine: 5, data: oggi }) };
  const uno = { impostazioni: segnaPagineLette(base.impostazioni, K, 'IMMUNOLOGIA', { id: 'b', pagine: 7, data: oggi }) };
  const due = { impostazioni: segnaPagineLette(impostaPagine(base.impostazioni, K, 'X', '50').imp, K, 'IMMUNOLOGIA', { id: 'c', pagine: 9, data: oggi }) };
  const u = unisciStati(base, uno, due).impostazioni;
  assert.equal(pagineLetteDi(u, K, 'IMMUNOLOGIA'), 21);
  assert.deepEqual([pagineDi(u, K, 'IMMUNOLOGIA'), pagineDi(u, K, 'X')], [100, 50]);
});

test('Esami: le pagine si chiedono con gli appelli, il pannello delle ore dice quanto contano, niente programma', async () => {
  const { existsSync } = await import('node:fs');
  const file = (f) => readFileSync(new URL(`../app/src/${f}`, import.meta.url), 'utf8');
  const esami = file('schermate/Esami.jsx');
  const appelli = esami.slice(esami.indexOf('function Appelli('), esami.indexOf('function GiaStudiato('));
  assert.match(appelli, /<PagineMateriale/);
  assert.match(esami, /Pagine di materiale/);
  assert.match(esami, /affidabile il calcolo delle ore/);
  assert.match(file('componenti/StimaOre.jsx'), /Con \{.*pagine/);
  assert.doesNotMatch(esami, /Programma/);
  assert.equal(existsSync(new URL('../app/src/componenti/Programma.jsx', import.meta.url)), false);
});

test('riepilogo di Focus: pagine lette per esame studiato, con id e giorno della sessione', () => {
  const sessione = { id: 'f1', segmenti: [{ tipo: 'studio', da: 0, a: 60_000, esameId: 'IMMUNOLOGIA' }, { tipo: 'pausa', da: 60_000, a: 90_000 }, { tipo: 'studio', da: 90_000, a: 150_000, esameId: 'X' }] };
  const imp = segnaPagineSessione(conPagine(100), K, sessione, { IMMUNOLOGIA: '12', X: '', Y: '30' }, oggi);
  assert.equal(pagineLetteDi(imp, K, 'IMMUNOLOGIA'), 12);
  assert.equal(pagineLetteDi(imp, K, 'X'), 0, 'campo vuoto: niente');
  assert.equal(pagineLetteDi(imp, K, 'Y'), 0, 'esame non studiato in questa sessione');
  assert.deepEqual(imp.pagineLette[K].IMMUNOLOGIA, { f1: { n: 12, data: oggi } });
});

test('senza pagine da segnare le impostazioni restano identiche', () => {
  const imp = conPagine(100);
  assert.equal(segnaPagineSessione(imp, K, { id: 'f1', segmenti: [] }, undefined, oggi), imp);
});

test('pagine attese solo sui CFU di teoria: tirocini e laboratori non hanno pagine', () => {
  const senza = fabbisognoMin({ cfu: 12, cfuPratici: 2, tipo: 'misto' });
  assert.equal(fabbisognoMin({ cfu: 12, cfuPratici: 2, tipo: 'misto', pagine: 250 }), senza);
  assert.equal(fabbisognoMin({ cfu: 12, cfuPratici: 2, tipo: 'misto', pagine: 300 }), Math.round(senza * 1.2));
  assert.equal(fabbisognoMin({ cfu: 2, cfuPratici: 2, tipo: 'misto', pagine: 300 }), fabbisognoMin({ cfu: 2, cfuPratici: 2, tipo: 'misto' }), 'solo pratica: le pagine non contano');
});
test('la stima mostrata e il piano usano lo stesso fattore anche con moduli pratici', () => {
  const p = [{ ...piani[0], cfu: 9, moduli: [{ nome: 'T', cfu: 7 }, { nome: 'L', cfu: 2, taf: 'F' }] }];
  const imp = conPagine(210, {}); const m = { IMMUNOLOGIA: [['T', 'L']] };
  const e = calcolaGiornata({ oggi, imp, piani: p, appelli, moduli: m, fatti: {}, chiave: K }).esami.find((x) => x.id === 'IMMUNOLOGIA');
  assert.equal(e.stima.fattorePagine, 1.2);
  assert.ok(Math.abs(e.fabbisognoMin - e.stima.ore.consigliate * 60) <= 1);
});
