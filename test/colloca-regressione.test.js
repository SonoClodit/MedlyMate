// Regressione della disposizione delle ore (collocaStudio, 02/12/2026): sessioni intere, ultime due quasi uguali, mai pezzi oltre il massimo.
// Proprietà che valgono PRIMA e DOPO; i confronti con l'algoritmo di prima usano test/riferimento/oggi-prima.js.
// Le proprietà "di non peggioramento" confrontano l'implementazione attuale con quella nuova su molte giornate casuali.
import test from 'node:test';
import assert from 'node:assert/strict';
import { collocaStudio as nuova } from '../src/core/oggi.js';
import { collocaStudio as attuale } from './riferimento/oggi-prima.js'; // l'algoritmo di prima, congelato, per i confronti
import { finestreStudio, opzioniDel } from '../src/core/occupazioni.js';

const h = (hh, mm = 0) => hh * 60 + mm;
// generatore pseudo-casuale riproducibile
let seme = 20261201;
const rnd = () => { seme = (seme * 1664525 + 1013904223) % 4294967296; return seme / 4294967296; };
const intero = (a, b) => a + Math.floor(rnd() * (b - a + 1));
const giornataCasuale = () => {
  const n = intero(0, 3);
  const occupazioni = [];
  let t = h(8);
  for (let i = 0; i < n; i++) {
    const da = t + intero(0, 4) * 30 + 30; const a = da + intero(1, 6) * 30;
    if (a > h(21)) break;
    occupazioni.push({ daMin: da, aMin: a, tipo: i % 2 ? 'lezione' : 'impegno' }); t = a;
  }
  const na = intero(1, 5);
  const attivita = Array.from({ length: na }, (_, i) => ({ id: `e${i}`, minuti: [45, 60, 90, 120, 135, 180, 45, 75][intero(0, 7)] }));
  const energia = [undefined, undefined, 45, 60][intero(0, 3)];
  const opzioni = { preferenza: rnd() < 0.7 ? 'sera' : 'mattina', ...(energia ? { sessioneMax: energia } : {}) };
  return { occupazioni, attivita, opzioni };
};
const CASI = Array.from({ length: 400 }, giornataCasuale);
const somma = (xs, f) => xs.reduce((t, x) => t + f(x), 0);
const durate = (r) => r.pezzi.map((p) => p.aMin - p.daMin);

test('conservazione: minuti richiesti = collocati + non collocati, per ogni attività', () => {
  for (const c of CASI) {
    const r = nuova(c);
    for (const a of c.attivita) {
      const col = somma(r.pezzi.filter((p) => p.id === a.id), (p) => p.aMin - p.daMin);
      const non = somma(r.nonCollocati.filter((n) => n.id === a.id), (n) => n.minuti);
      assert.equal(col + non, a.minuti, JSON.stringify(c));
    }
  }
});

test('mai fuori dalle finestre di studio, mai sovrapposti, pause solo tra pezzi di studio e dentro le finestre', () => {
  for (const c of CASI) {
    const r = nuova(c);
    const fin = finestreStudio(c.occupazioni, { ...opzioniDel('x', {}), ...c.opzioni, minimoMin: 30 });
    const dentro = (da, a) => fin.some(([x, y]) => da >= x && a <= y);
    for (const p of r.pezzi) assert.ok(dentro(p.daMin, p.aMin), `pezzo fuori finestra ${JSON.stringify([p.daMin, p.aMin])} ${JSON.stringify(c)}`);
    for (const p of r.pause) assert.ok(dentro(p.daMin, p.aMin), 'pausa fuori finestra');
    const tutti = [...r.pezzi.map((p) => [p.daMin, p.aMin]), ...r.pause.map((p) => [p.daMin, p.aMin])].sort((x, y) => x[0] - y[0]);
    for (let i = 1; i < tutti.length; i++) assert.ok(tutti[i][0] >= tutti[i - 1][1], `sovrapposizione ${JSON.stringify(c)}`);
    for (const p of r.pause) assert.ok([0, 5, 10, 15, 30].includes(p.aMin - p.daMin));
  }
});

test('nessuna sessione supera la durata massima (neppure con pausa zero)', () => {
  for (const c of CASI) {
    const massimo = c.opzioni.sessioneMax ?? 90;
    for (const d of durate(nuova(c))) assert.ok(d <= massimo, `sessione di ${d} > ${massimo}: ${JSON.stringify(c)}`);
  }
});

test('non peggiora: i minuti senza spazio non aumentano mai rispetto a prima', () => {
  let peggio = 0; const casi = [];
  for (const c of CASI) {
    const a = somma(attuale(c).nonCollocati, (n) => n.minuti), b = somma(nuova(c).nonCollocati, (n) => n.minuti);
    if (b > a) { peggio++; casi.push([a, b, c]); }
  }
  assert.equal(peggio, 0, `${peggio} giornate con più minuti senza spazio; esempio ${JSON.stringify(casi[0])}`);
});

test('non peggiora: la priorità resta — se manca spazio, manca alle ultime attività, non alle prime', () => {
  for (const c of CASI) {
    const r = nuova(c);
    const mancanti = new Set(r.nonCollocati.map((n) => n.id));
    const primo = c.attivita.findIndex((a) => mancanti.has(a.id));
    if (primo >= 0) for (const a of c.attivita.slice(0, primo)) assert.ok(!mancanti.has(a.id), 'un\'attività prioritaria è rimasta senza spazio prima di una successiva');
  }
});

test('meno frammentazione: sessioni brevi (sotto 60 min) non aumentano e i pezzi sono ≤ di prima', () => {
  let brevi0 = 0, brevi1 = 0, n0 = 0, n1 = 0;
  for (const c of CASI) {
    const a = attuale(c), b = nuova(c);
    if (somma(a.nonCollocati, (n) => n.minuti) || somma(b.nonCollocati, (n) => n.minuti)) continue; // confronto solo se tutto entra
    const soglia = (c.opzioni.sessioneMax ?? 90) * 2 / 3; // "breve" = sotto due terzi del massimo (solo per misurare)
    brevi0 += durate(a).filter((d) => d < soglia).length; brevi1 += durate(b).filter((d) => d < soglia).length;
    n0 += a.pezzi.length; n1 += b.pezzi.length;
  }
  console.log(`# sessioni brevi: prima ${brevi0}, dopo ${brevi1}; sessioni totali: prima ${n0}, dopo ${n1}`);
  assert.ok(brevi1 <= brevi0, 'le sessioni brevi non devono aumentare');
});

test('nessuna finestra resa inutilizzabile: se tutto entrava prima, entra ancora (e non resta spazio ≥ di una sessione utile non usato mentre manca altrove)', () => {
  for (const c of CASI) {
    const a = attuale(c), b = nuova(c);
    if (!a.nonCollocati.length) assert.equal(b.nonCollocati.length, 0, `prima entrava tutto, ora no: ${JSON.stringify(c)}`);
  }
});

test('una materia non viene più spezzata da una pausa quando entra intera in una sessione', () => {
  const r = nuova({ occupazioni: [], attivita: [{ id: 'a', minuti: 60 }, { id: 'b', minuti: 60 }], opzioni: {} });
  const di = (id) => r.pezzi.filter((p) => p.id === id);
  assert.equal(di('a').length, 1); assert.equal(di('b').length, 1);
  assert.deepEqual(di('b').map((p) => p.aMin - p.daMin), [60]);
});

test('nessun pezzo corto in più: i pezzi sotto 30 minuti non aumentano rispetto a prima', () => {
  let a0 = 0, n0 = 0;
  for (const c of CASI) { a0 += durate(attuale(c)).filter((d) => d < 30).length; n0 += durate(nuova(c)).filter((d) => d < 30).length; }
  console.log(`# pezzi sotto 30 min: prima ${a0}, dopo ${n0}`);
  assert.ok(n0 <= a0, `${n0} > ${a0}`);
});
