// Quota minima di studio: 90 minuti per tutti (28/12/2026, prima 20 min × CFU). Scende, mai sotto 60, solo per l'ultimo
// avanzo o nelle giornate corte. Ore perse contro il motore di prima (test/riferimento/piano-prima.js) sui 400 piani.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { addDays } from '../src/core/dates.js';
import { costruisciPiano } from '../src/core/piano.js';
import { costruisciPiano as pianoPrima } from './riferimento/piano-prima.js';

// quote.js si carica qui: finché non esiste falliscono solo i test che lo usano, ognuno con il suo nome
const { QUOTA_MINIMA, quoteDiOggi, quoteDiDomani } = await import('../src/core/quote.js').catch(() => ({}));
import { ripassoMinimoMin } from '../src/core/ripasso.js';

const OGGI = '2026-12-22';
const minimo = () => 90; // la regola, scritta anche qui: non dipende dal codice che si prova
const studio = (p, id) => p.blocchi.filter((b) => b.tipo === 'studio' && (!id || b.esameId === id));
const perse = (p) => p.rischi.reduce((t, r) => t + r.mancantiMin, 0);
const esame = (id, cfu, ore, giorni) => ({ id, cfu, tipo: 'misto', fabbisognoMin: Math.round(ore * 60), data: addDays(OGGI, giorni) });
const piano = (esami, oreGiorno, altro = {}) => costruisciPiano({ esami, oggi: OGGI, liberi: () => oreGiorno * 60, ...altro });

const { piani } = JSON.parse(readFileSync(new URL('./riferimento/piani400.json', import.meta.url), 'utf8'));
const ingresso = (p) => {
  const vuoti = new Set(p.giorniVuoti.map((g) => addDays(OGGI, g)));
  return { oggi: OGGI, esami: p.esami.map((e, i) => esame(`E${i}`, e.cfu, e.ore, e.giorni)), liberi: (d) => (vuoti.has(d) ? 0 : p.oreGiorno * 60) };
};
let calcolati; // una volta sola per tutti i test
const tutti = () => (calcolati ??= piani.map((p) => { const x = ingresso(p); return { n: p.n, x, nuovo: costruisciPiano(x) }; }));
const nessuno = (elenco, cosa) => assert.equal(elenco.length, 0, `${cosa}: ${elenco.length} casi, i primi: ${elenco.slice(0, 5).join(' | ')}`);

// ── La regola ─────────────────────────────────────────────────────────────────
test('M1 la quota minima è una sessione piena, uguale per tutti gli esami', () => assert.equal(QUOTA_MINIMA, 90));
test('un esame solo: usa la giornata, e l’avanzo non resta mai sotto i 90 minuti', () => {
  assert.deepEqual(studio(piano([esame('A', 6, 4, 12)], 4)).map((b) => [b.data, b.minuti]), [[OGGI, 240]]);
  assert.deepEqual(studio(piano([esame('A', 6, 4.5, 12)], 4)).map((b) => b.minuti), [180, 90]);
});
test('nessun massimo per materia: se il ritmo lo chiede si va oltre le 4 h', () => {
  const p = piano([esame('A', 13, 100, 27)], 8);
  assert.ok(Math.max(...studio(p).map((b) => b.minuti)) > 240);
  assert.equal(perse(p), 0);
});

// ── Residuo sotto il minimo ───────────────────────────────────────────────────
test('M5 residuo sotto il minimo: si arrotonda a 90 minuti e lo si dichiara', () => {
  const p = piano([esame('A', 6, 40 / 60, 5)], 4);
  assert.deepEqual(studio(p).map((b) => [b.data, b.minuti, b.arrotondatoMin]), [[OGGI, 90, 50]]);
  assert.equal(perse(p), 0);
});
test('M6 appello domani: 3 h di ripasso protetto e il resto allo studio, arrotondato solo fin dove c’è posto', () => {
  const p = piano([esame('A', 6, 40 / 60, 1)], 4);
  assert.deepEqual(studio(p).map((b) => [b.data, b.minuti, b.arrotondatoMin, b.minimoRidotto]), [[OGGI, 60, 20, true]]);
  assert.equal(p.blocchi.find((b) => b.tipo === 'ripasso').minuti, 180);
});
test('M8 giornate da un’ora: quote da 60 minuti, dichiarate, e nessuna ora persa', () => {
  const p = piano([esame('A', 2, 10, 27)], 1);
  assert.equal(perse(p), 0);
  assert.ok(studio(p).length === 10 && studio(p).every((b) => b.minuti === 60 && b.minimoRidotto === true));
});
test('M8 meno di un’ora libera: nessuna quota, e le ore mancanti sono dichiarate', () => {
  const p = piano([esame('A', 13, 40, 27)], 50 / 60);
  assert.equal(studio(p).length, 0);
  assert.equal(perse(p), 2400);
});

// ── I 400 piani, contro il motore di prima ────────────────────────────────────
test('riferimento: il motore congelato dà ancora le ore perse salvate', () => {
  assert.equal(piani.length, 400);
  nessuno(piani.filter((p) => perse(pianoPrima(ingresso(p))) !== p.perseMin).map((p) => p.n), 'riferimento cambiato');
});
test('M9 ore perse: mai più del motore di prima oltre al ripasso protetto (meno di un’ora di arrotondamento a esame)', () => {
  const k = new Map(piani.map((p) => [p.n, p.perseMin]));
  nessuno(tutti().filter((t) => perse(t.nuovo) > k.get(t.n) + t.x.esami.reduce((s, e) => s + ripassoMinimoMin(e.cfu) + 59, 0)).map((t) => `piano ${t.n}: ${perse(t.nuovo)} min invece di ${k.get(t.n)}`), 'ore perse in più');
});
test('M4 nessuna quota di studio sotto 60 minuti, in nessun caso', () => {
  nessuno(tutti().flatMap((t) => studio(t.nuovo).filter((b) => b.minuti < 60).map((b) => `piano ${t.n} ${b.esameId} ${b.data} ${b.minuti}`)), 'sotto 60 min');
});
test('M3 sotto i 90 minuti solo se dichiarato, e mai in almeno 235 piani su 400', () => {
  const sotto = (t) => studio(t.nuovo).filter((b) => b.minuti < minimo(t.x.esami.find((e) => e.id === b.esameId).cfu));
  nessuno(tutti().flatMap((t) => sotto(t).filter((b) => b.minimoRidotto !== true).map((b) => `piano ${t.n} ${b.esameId} ${b.data} ${b.minuti}`)), 'minimo sceso senza dirlo');
  assert.ok(tutti().filter((t) => !sotto(t).length).length >= 235);
});
test('M7 conti: pianificato − arrotondato + mancante = ore necessarie, per ogni esame', () => {
  nessuno(tutti().flatMap((t) => t.x.esami.filter((e) => {
    const messi = studio(t.nuovo, e.id).reduce((s, b) => s + b.minuti - b.arrotondatoMin, 0);
    return messi + (t.nuovo.rischi.find((r) => r.esameId === e.id)?.mancantiMin ?? 0) !== e.fabbisognoMin;
  }).map((e) => `piano ${t.n} ${e.id}`)), 'conti sbagliati');
});
test('M7 si arrotonda solo l’ultimo giorno di studio di un esame, e mai oltre il minimo', () => {
  nessuno(tutti().flatMap((t) => studio(t.nuovo).filter((b) => b.arrotondatoMin !== 0 && !(b.arrotondatoMin > 0
    && b.data === studio(t.nuovo, b.esameId).at(-1).data && b.minuti <= minimo(t.x.esami.find((e) => e.id === b.esameId).cfu)))
    .map((b) => `piano ${t.n} ${b.esameId} ${b.data}`)), 'arrotondamento non previsto');
});
test('ogni giorno: mai oltre le ore libere, al massimo 3 materie, una quota per materia, mai dopo l’appello', () => {
  nessuno(tutti().flatMap((t) => {
    const giorni = Map.groupBy(studio(t.nuovo), (b) => b.data);
    return [...giorni].filter(([d, bl]) => bl.reduce((s, b) => s + b.minuti, 0) > t.x.liberi(d) || bl.length > 3 || new Set(bl.map((b) => b.esameId)).size !== bl.length
      || bl.some((b) => d >= t.x.esami.find((e) => e.id === b.esameId).data)).map(([d]) => `piano ${t.n} ${d}`);
  }), 'giornate non valide');
});
test('M10 i due piani limite: si perde al massimo il ripasso protetto', () => {
  const due = [
    [8, [[17, 42, 28], [7, 73, 22], [7, 76, 24], [15, 94, 56]], 244],
    [4, [[10, 87, 70], [7, 86, 65], [7, 70, 25]], 395],
  ];
  for (const [ore, esami, n] of due) {
    const p = piani.find((x) => x.n === n);
    assert.deepEqual([p.oreGiorno, p.esami.map((e) => [e.cfu, e.ore, e.giorni])], [ore, esami]);
    const limite = p.esami.reduce((s, e) => s + ripassoMinimoMin(e.cfu) + 59, 0);
    assert.ok(perse(costruisciPiano(ingresso(p))) <= limite, `piano ${n}`);
  }
});
test('M11 stesso ingresso, stesso piano', () => {
  for (const p of piani.slice(0, 40)) assert.deepEqual(costruisciPiano(ingresso(p)), costruisciPiano(ingresso(p)));
});

// ── Quote per l'interfaccia ───────────────────────────────────────────────────
test('quote di oggi e di domani: esame, tipo e minuti, mai un orario', () => {
  const p = piano([esame('A', 6, 40, 27), esame('F', 6, 30, 22)], 4);
  for (const [quote, giorno] of [[quoteDiOggi({ piano: p, oggi: OGGI }), OGGI], [quoteDiDomani({ piano: p, oggi: OGGI }), addDays(OGGI, 1)]]) {
    assert.ok(quote.length > 0);
    for (const q of quote) assert.deepEqual(Object.keys(q).sort(), ['arrotondatoMin', 'esameId', 'minimoRidotto', 'minuti', 'tipo']);
    assert.equal(quote.reduce((s, q) => s + q.minuti, 0), p.blocchi.filter((b) => b.data === giorno).reduce((s, b) => s + b.minuti, 0));
  }
});
test('giornata saltata o studio in più: il residuo cambia dei minuti veri, contati una volta sola', () => {
  for (const fatti of [0, 75, 600]) {
    const p = piano([esame('A', 6, 40, 26)], 4, { fattiMin: { A: fatti } });
    assert.equal(studio(p).reduce((s, b) => s + b.minuti - b.arrotondatoMin, 0) + perse(p), 2400 - fatti);
  }
});
