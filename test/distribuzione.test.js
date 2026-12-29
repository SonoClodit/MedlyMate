// Nuova distribuzione delle ore (docs/distribuzione-piano/README.md): principale + seconda, quote da 90 minuti,
// ripasso protetto, difficoltà e priorità scelte dallo studente.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { addDays, daysBetween, eachDay } from '../src/core/dates.js';
import { costruisciPiano } from '../src/core/piano.js';
import { ripassoMinimoMin } from '../src/core/ripasso.js';
import { impostaDifficolta, difficoltaDi, impostaPriorita, prioritaDi, ORE_PESANTE } from '../src/core/preferenzeEsame.js';
import { costruisciStato, ultimoStudioPrimaDi } from '../src/core/stato.js';
import { rischiConPriorita } from '../src/core/esami.js';
import { calcolaGiornata } from '../src/core/calcolo.js';

const OGGI = '2026-12-28';
const esame = (id, cfu, ore, giorni, altro = {}) => ({ id, nome: id, cfu, tipo: 'misto', fabbisognoMin: Math.round(ore * 60), data: addDays(OGGI, giorni), ...altro });
const piano = (esami, oreGiorno, altro = {}) => costruisciPiano({ esami, oggi: OGGI, liberi: () => oreGiorno * 60, ...altro });
const di = (p, id, tipo = 'studio') => p.blocchi.filter((b) => b.esameId === id && b.tipo === tipo);
const tot = (bl) => bl.reduce((t, b) => t + b.minuti - (b.arrotondatoMin ?? 0), 0);
const manca = (p, id) => p.rischi.find((r) => r.esameId === id)?.mancantiMin ?? 0;
const oggiDi = (p, d = OGGI) => p.blocchi.filter((b) => b.data === d && b.tipo === 'studio').sort((a, b) => b.minuti - a.minuti);

test('due esami, 6 h al giorno: 4 h alla principale e 2 h alla seconda, tutte e due da subito', () => {
  const p = piano([esame('A', 5, 100, 35), esame('B', 7, 120, 56)], 6);
  assert.deepEqual(oggiDi(p).map((b) => b.minuti), [240, 120]);
  assert.deepEqual(p.rischi, []);
});
test('nessuna materia sparisce per settimane quando il tempo basta', () => {
  const esami = [esame('A', 5, 108, 35), esame('B', 7, 151, 56)];
  const p = piano(esami, 5);
  for (const e of esami) {
    const g = [OGGI, ...di(p, e.id).map((b) => b.data)].sort();
    for (let i = 1; i < g.length; i++) assert.ok(daysBetween(g[i - 1], g[i]) <= 7, `${e.id}: ${g[i - 1]} → ${g[i]}`);
  }
});
test('la proporzione cede alle scadenze: se il tempo stringe la giornata va tutta all’appello vicino', () => {
  const p = piano([esame('A', 2, 24, 5), esame('B', 8, 60, 60)], 5);
  assert.equal(manca(p, 'A'), 0);
  assert.ok(oggiDi(p).every((b) => b.esameId === 'A'));
});
test('giornate sotto le 3 ore: una materia sola, e l’altra torna entro tre giorni', () => {
  const p = piano([esame('A', 5, 80, 56), esame('B', 7, 120, 120)], 2.5);
  const primi = eachDay(OGGI, addDays(OGGI, 13)).map((d) => oggiDi(p, d));
  assert.ok(primi.every((b) => b.length === 1));
  const suoi = primi.map((b) => b[0].esameId);
  for (let i = 0; i + 3 <= suoi.length; i++) assert.equal(new Set(suoi.slice(i, i + 3)).size, 2, suoi.join(''));
});
test('la seconda ruota anche ricalcolando ogni giorno: conta quello che si è studiato davvero', () => {
  for (const [ore, esami] of [[2.5, [esame('A', 5, 80, 56), esame('B', 7, 120, 120)]], [6, [esame('A', 5, 90, 44), esame('B', 7, 120, 63), esame('C', 8, 130, 82)]]]) {
    const fattiMin = {}; const ultimi = {}; const visti = [];
    for (const g of eachDay(OGGI, addDays(OGGI, 11))) {
      const p = costruisciPiano({ esami, oggi: g, liberi: () => ore * 60, fattiMin, ultimoStudio: { ...ultimi } });
      assert.deepEqual(p.rischi, [], g);
      const b = p.blocchi.filter((x) => x.data === g && x.tipo === 'studio');
      visti.push(b.map((x) => x.esameId));
      for (const x of b) { fattiMin[x.esameId] = (fattiMin[x.esameId] ?? 0) + x.minuti; ultimi[x.esameId] = g; }
    }
    for (let i = 0; i + 4 <= visti.length; i++) assert.equal(new Set(visti.slice(i, i + 4).flat()).size, esami.length, JSON.stringify(visti));
  }
});
test('ripasso protetto: almeno 30 min per CFU anche se le ore non bastano, e le ore mancanti sono dichiarate', () => {
  const p = piano([esame('A', 5, 108, 23), esame('B', 7, 151, 32)], 5);
  assert.deepEqual([ripassoMinimoMin(5), ripassoMinimoMin(7), ripassoMinimoMin(1)], [150, 210, 60]);
  assert.ok(tot(di(p, 'A', 'ripasso')) >= 150 && tot(di(p, 'B', 'ripasso')) >= 210);
  assert.equal(manca(p, 'A'), 0); // prima l'appello più vicino
  assert.equal(tot(di(p, 'B')) + manca(p, 'B'), 151 * 60);
});
test('priorità: con poco tempo le ore mancanti passano all’altro esame, il totale non cambia', () => {
  const esami = (x) => [esame('A', 5, 108, 23), esame('B', 7, 151, 32, x)];
  const senza = piano(esami({}), 5);
  const con = piano(esami({ prioritario: true }), 5);
  assert.ok(manca(con, 'B') < manca(senza, 'B'));
  assert.ok(manca(con, 'A') > 0);
  assert.equal(con.rischi.reduce((t, r) => t + r.mancantiMin, 0), senza.rischi.reduce((t, r) => t + r.mancantiMin, 0));
  // con tempo sufficiente non cambia i rischi
  assert.deepEqual(piano([esame('A', 5, 60, 35), esame('B', 7, 80, 56, { prioritario: true })], 5).rischi, []);
});
test('la più pesante passa davanti a parità di tutto il resto, la leggera dietro; le ore restano', () => {
  const due = (a, b) => piano([esame('A', 6, 100, 40, { difficolta: a }), esame('B', 6, 100, 40, { difficolta: b })], 6);
  assert.equal(oggiDi(due('normale', 'pesante'))[0].esameId, 'B');
  assert.equal(oggiDi(due('leggero', 'normale'))[0].esameId, 'B');
  assert.equal(tot(di(due('leggero', 'normale'), 'A')), 6000);
});

// ── I 400 piani di riferimento ───────────────────────────────────────────────
const RIF = JSON.parse(readFileSync(new URL('./riferimento/piani400.json', import.meta.url), 'utf8'));
const casi = RIF.piani.map((p) => {
  const vuoti = new Set(p.giorniVuoti.map((g) => addDays(RIF.oggi, g)));
  const liberi = (d) => (vuoti.has(d) ? 0 : p.oreGiorno * 60);
  const esami = p.esami.map((e, i) => ({ id: `E${i}`, tipo: 'misto', cfu: e.cfu, fabbisognoMin: e.ore * 60, data: addDays(RIF.oggi, e.giorni) }));
  return { n: p.n, perse: p.perseMin, esami, liberi, piano: costruisciPiano({ esami, oggi: RIF.oggi, liberi }) };
});
test('400 piani: mai più ore perse di prima, oltre al ripasso protetto (arrotondato: meno di un’ora per esame)', () => {
  for (const c of casi) {
    const ora = c.piano.rischi.reduce((t, r) => t + r.mancantiMin, 0);
    assert.ok(ora <= c.perse + c.esami.reduce((t, e) => t + ripassoMinimoMin(e.cfu) + 59, 0), `piano ${c.n}: ${ora} contro ${c.perse}`);
  }
});
test('400 piani: ripasso minimo per ogni esame se nella sua finestra c’è posto anche per gli altri', () => {
  let interi = 0; let totale = 0;
  for (const c of casi) for (const e of c.esami) { totale++; if (tot(di(c.piano, e.id, 'ripasso')) >= ripassoMinimoMin(e.cfu)) interi++; }
  assert.ok(interi / totale >= 0.9, `${interi} su ${totale}`);
});
test('400 piani: quote sotto i 90 minuti rare e sempre dichiarate', () => {
  const lunghi = casi.filter((c) => c.liberi(c.esami[0].data) >= 180);
  const quote = lunghi.flatMap((c) => c.piano.blocchi.filter((b) => b.tipo === 'studio'));
  const corte = quote.filter((b) => b.minuti < 90);
  assert.ok(corte.every((b) => b.minimoRidotto === true));
  assert.ok(corte.length / quote.length <= 0.03, `${corte.length} su ${quote.length}`);
});

// ── Preferenze dell'esame ─────────────────────────────────────────────────────
test('difficoltà e priorità: si salvano per corso e anno, valori non validi ignorati, togliere resta scritto', () => {
  const k = 'medicina|2';
  let imp = impostaDifficolta({ corso: 'medicina' }, k, 'A', 'pesante');
  assert.equal(difficoltaDi(imp, k, 'A'), 'pesante');
  assert.equal(difficoltaDi(imp, k, 'B'), 'normale');
  assert.equal(difficoltaDi(imp, 'medicina|3', 'A'), 'normale');
  assert.equal(impostaDifficolta(imp, k, 'A', 'boh'), imp);
  imp = impostaDifficolta(imp, k, 'A', 'normale');
  assert.equal(imp.difficolta[k].A, 'normale'); // non si cancella: la sincronia tra dispositivi la vede
  imp = impostaPriorita(imp, k, 'A');
  assert.equal(prioritaDi(imp, k), 'A');
  imp = impostaPriorita(imp, k, null);
  assert.equal(prioritaDi(imp, k), null);
  assert.ok(k in imp.priorita);
});
test('pesante: 20% di ore in più, nel fabbisogno e nella stima; leggero: stesse ore', () => {
  const piani = [{ corso: 'medicina', anno: 2, nome: 'A', cfu: 6, tipo: 'misto', semestre: 1 }];
  const s = (d) => costruisciStato({ oggi: OGGI, piani, corso: 'medicina', anno: 2, appelli: {}, liberi: () => 0, difficolta: d }).esami[0];
  assert.equal(ORE_PESANTE, 1.2);
  assert.equal(s({ A: 'pesante' }).fabbisognoMin, Math.round(s({}).fabbisognoMin * 1.2));
  assert.ok(Math.abs(s({ A: 'pesante' }).stima.ore.consigliate - s({}).stima.ore.consigliate * 1.2) < 0.01);
  assert.equal(s({ A: 'leggero' }).fabbisognoMin, s({}).fabbisognoMin);
});
test('calcolaGiornata legge difficoltà e priorità dalle impostazioni', () => {
  const piani = ['A', 'B'].map((nome) => ({ corso: 'medicina', anno: 2, nome, cfu: 6, tipo: 'misto', semestre: 1 }));
  const appelli = { A: { appelli: ['2027-01-30'], scelto: '2027-01-30' }, B: { appelli: ['2027-02-08'], scelto: '2027-02-08' } };
  const k = 'medicina|2';
  const g = (altro) => calcolaGiornata({ oggi: OGGI, piani, appelli, chiave: k, imp: { corso: 'medicina', anno: 2, oreStudio: [3.5, 3.5, 3.5, 3.5, 3.5, 3.5, 3.5], ...altro } });
  assert.ok(g({}).piano.rischi.some((r) => r.esameId === 'B') && !g({}).piano.rischi.some((r) => r.esameId === 'A'));
  assert.ok(g({ priorita: { [k]: 'B' } }).piano.rischi.some((r) => r.esameId === 'A'));
  assert.ok(g({ difficolta: { [k]: { A: 'pesante' } } }).esami[0].fabbisognoMin > g({}).esami[0].fabbisognoMin);
});
test('ultimo studio: solo prima di oggi, senza i richiami, e per i moduli del gruppo', () => {
  const fatti = { 'A|2026-12-20|studio#0': { esameId: 'A', minuti: 60, data: '2026-12-20' }, 'A|2026-12-26|richiamo#0': { esameId: 'A', minuti: 30, data: '2026-12-26' }, x: { esameId: 'A', minuti: 60, data: OGGI } };
  assert.deepEqual(ultimoStudioPrimaDi(fatti, OGGI), { A: '2026-12-20' });
});
test('effetto della priorità, prima di sceglierla: stessi numeri del piano', () => {
  const esami = [esame('A', 5, 108, 23), esame('B', 7, 151, 32)];
  const vero = costruisciPiano({ esami: [esami[0], { ...esami[1], prioritario: true }], oggi: OGGI, liberi: () => 300 }).rischi;
  assert.deepEqual(rischiConPriorita({ esami, id: 'B', oggi: OGGI, liberi: () => 300 }), vero);
});
test('ricalcolando ogni giorno, con tempo di sobra: tutte le ore e il ripasso pieno (2 h per CFU) per tutti', () => {
  const g = (n) => addDays(OGGI, n);
  const esami = [['A', 5, 50], ['B', 7, 65]].map(([id, cfu, n]) => ({ id, nome: id, cfu, fabbisognoMin: cfu * 1290, data: g(n) }));
  const fattiMin = {}; const fatti = {}; const ripasso = {};
  for (let n = 0; n < 65; n++) {
    const vivi = esami.filter((e) => e.data > g(n));
    const p = costruisciPiano({ esami: vivi, oggi: g(n), liberi: () => 300, fattiMin: { ...fattiMin }, ultimoStudio: ultimoStudioPrimaDi(fatti, g(n), vivi) });
    for (const b of p.blocchi.filter((x) => x.data === g(n) && x.tipo !== 'richiamo')) {
      const dove = b.tipo === 'studio' ? fattiMin : ripasso;
      dove[b.esameId] = (dove[b.esameId] ?? 0) + b.minuti;
      if (b.tipo === 'studio') fatti[`${b.esameId}${n}`] = { esameId: b.esameId, minuti: b.minuti, data: g(n) };
    }
  }
  for (const e of esami) {
    assert.ok(fattiMin[e.id] >= e.fabbisognoMin, `${e.id}: studio ${fattiMin[e.id]}`);
    assert.ok(ripasso[e.id] >= 120 * e.cfu, `${e.id}: ripasso ${ripasso[e.id]}`);
  }
});
test('margine stretto: la materia con l’appello lontano torna a intervalli regolari, non sparisce', () => {
  const esami = [esame('A', 5, 107.5, 70), esame('B', 4, 86, 115)];
  const p = piano(esami, 2);
  const g = [OGGI, ...di(p, 'B').map((b) => b.data)].sort();
  assert.equal(p.rischi.length, 0);
  for (let i = 1; i < g.length; i++) assert.ok(daysBetween(g[i - 1], g[i]) <= 14, `${g[i - 1]} → ${g[i]}`);
});
