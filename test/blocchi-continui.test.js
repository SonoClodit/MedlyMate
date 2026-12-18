// Blocchi continui (Fase pianificazione, 07/12/2026): nessuna pausa programmata; uno studio lungo resta un blocco
// solo, i pezzi contigui dello stesso esame si uniscono, niente blocchi sotto 30 minuti; il ripasso sta tra 45 e 90 minuti
// (45 la sera) e alterna gli esami. Le pause le decide lo studente in Focus, che conta solo il tempo netto.
import test from 'node:test';
import assert from 'node:assert/strict';
import { collocaStudio, giornata, minutiFatti } from '../src/core/oggi.js';
import { finestreStudio, opzioniDel } from '../src/core/occupazioni.js';
import { avvia, pausa, riprendi, termina, fattiDaSessione } from '../src/core/focus.js';

const h = (hh, mm = 0) => hh * 60 + mm;
const MIN = 60_000;
const durata = (p) => p.aMin - p.daMin;
const giorno = (extra = {}) => ({ inizioMin: h(8), fineMin: h(20), ...extra });

// generatore riproducibile per le proprietà sulle giornate
let seme = 20261207;
const rnd = () => { seme = (seme * 1664525 + 1013904223) % 4294967296; return seme / 4294967296; };
const intero = (a, b) => a + Math.floor(rnd() * (b - a + 1));
const casuale = () => {
  const occupazioni = [];
  let t = h(8);
  for (let i = intero(0, 3); i > 0; i--) {
    const da = t + intero(0, 4) * 30 + 30; const a = da + intero(1, 6) * 30;
    if (a > h(21)) break;
    occupazioni.push({ daMin: da, aMin: a, tipo: i % 2 ? 'lezione' : 'impegno' }); t = a;
  }
  const attivita = Array.from({ length: intero(1, 5) }, (_, i) => ({
    id: `e${i}`, minuti: [30, 45, 60, 90, 120, 135, 180, 240, 300][intero(0, 8)], tipo: rnd() < 0.4 ? 'ripasso' : 'studio',
  }));
  const energia = [undefined, undefined, 45, 60, 120][intero(0, 4)];
  const opzioni = { preferenza: rnd() < 0.7 ? 'sera' : 'mattina', ...(energia ? { sessioneMax: energia } : {}) };
  return { occupazioni, attivita, opzioni };
};
const CASI = Array.from({ length: 300 }, casuale);

test('nessuna pausa programmata: il piano non produce pause, solo blocchi di studio', () => {
  const r = collocaStudio({ occupazioni: [{ daMin: h(13), aMin: h(14), tipo: 'lezione' }], attivita: [{ id: 's', minuti: 300 }], opzioni: giorno() });
  assert.equal(r.pause, undefined);
  assert.deepEqual(r.nonCollocati, []);
  assert.equal(r.pezzi.reduce((t, p) => t + durata(p), 0), 300);
});

test('uno studio lungo in una finestra libera resta un blocco continuo', () => {
  const r = collocaStudio({ occupazioni: [], attivita: [{ id: 's', minuti: 200, tipo: 'studio' }], opzioni: giorno({ fineMin: h(12) }) });
  assert.deepEqual(r.pezzi.map((p) => [p.daMin, p.aMin]), [[h(8), h(8) + 200]]);
});

test('un blocco di studio può durare fino a 4 ore senza spezzarsi a 90 minuti', () => {
  const r = collocaStudio({ occupazioni: [], attivita: [{ id: 's', minuti: 240, tipo: 'studio' }], opzioni: giorno({ fineMin: h(12) }) });
  assert.deepEqual(r.pezzi.map(durata), [240]);
});

test('pezzi contigui dello stesso esame si uniscono in un solo blocco', () => {
  // 280 minuti in due finestre: 8–12 (240) e 14–15 (60). Il primo pezzo da 140 e il secondo da 140 finiscono
  // attaccati nella prima finestra: diventano un solo blocco 8–12, il resto va alla finestra dopo.
  const occupazioni = [{ daMin: h(13, 30), aMin: h(15), tipo: 'lezione' }];
  const r = collocaStudio({ occupazioni, attivita: [{ id: 's', minuti: 280, tipo: 'studio' }], opzioni: giorno({ fineMin: h(15), inizioMin: h(8), preferenza: 'mattina' }) });
  const prima = r.pezzi[0];
  assert.equal(prima.daMin, h(8));
  assert.equal(durata(prima), 240);
  assert.equal(r.pezzi.reduce((t, p) => t + durata(p), 0), 280 - (r.nonCollocati[0]?.minuti ?? 0));
  // due blocchi attaccati dello stesso esame solo se la somma supererebbe il tetto di 4 ore
  for (let i = 1; i < r.pezzi.length; i++) {
    const [a, b] = [r.pezzi[i - 1], r.pezzi[i]];
    if (a.id === b.id && a.aMin === b.daMin) assert.ok(durata(a) + durata(b) > 240, 'due blocchi attaccati che potevano essere uno solo');
  }
});

test('nessun blocco sotto 30 minuti, salvo un’attività intera che è già così corta', () => {
  for (const c of CASI) {
    const r = collocaStudio({ ...c, opzioni: { ...giorno(), ...c.opzioni } });
    for (const p of r.pezzi) {
      const att = c.attivita.find((a) => a.id === p.id);
      assert.ok(durata(p) >= 30 || durata(p) === att.minuti, `blocco di ${durata(p)} min: ${JSON.stringify(c)}`);
    }
  }
});

test('ripasso: blocchi tra 45 e 90 minuti', () => {
  const r = collocaStudio({ occupazioni: [], attivita: [{ id: 'r', minuti: 180, tipo: 'ripasso' }], opzioni: giorno({ fineMin: h(14) }) });
  assert.ok(r.pezzi.length >= 2);
  for (const p of r.pezzi) assert.ok(durata(p) >= 45 && durata(p) <= 90, `ripasso di ${durata(p)} min`);
});

test('ripasso la sera (dalle 18): blocchi di 30–45 minuti', () => {
  const r = collocaStudio({ occupazioni: [], attivita: [{ id: 'r', minuti: 40, tipo: 'ripasso' }], opzioni: giorno({ inizioMin: h(18), fineMin: h(21) }) });
  assert.deepEqual(r.pezzi.map(durata), [40]);
  const lungo = collocaStudio({ occupazioni: [], attivita: [{ id: 'r', minuti: 90, tipo: 'ripasso' }], opzioni: giorno({ inizioMin: h(18), fineMin: h(21) }) });
  for (const p of lungo.pezzi) assert.ok(durata(p) <= 45);
});

test('due ripassi di esami diversi restano ognuno di seguito: nessuna materia spezzata dall’altra', () => {
  const r = collocaStudio({
    occupazioni: [],
    attivita: [{ id: 'A', minuti: 180, tipo: 'ripasso' }, { id: 'B', minuti: 180, tipo: 'ripasso' }],
    opzioni: giorno({ fineMin: h(14) }),
  });
  const ordine = r.pezzi.map((p) => p.id);
  assert.deepEqual(ordine.slice(0, 4), ['A', 'A', 'B', 'B']);
});

test('quantità esatte e nessuna sovrapposizione, in giornate casuali', () => {
  for (const c of CASI) {
    const r = collocaStudio({ ...c, opzioni: { ...giorno(), ...c.opzioni } });
    for (const a of c.attivita) {
      const col = r.pezzi.filter((p) => p.id === a.id).reduce((t, p) => t + durata(p), 0);
      const non = r.nonCollocati.filter((n) => n.id === a.id).reduce((t, n) => t + n.minuti, 0);
      assert.equal(col + non, a.minuti, JSON.stringify(c));
    }
    const fin = finestreStudio(c.occupazioni, { ...opzioniDel('x', {}), ...giorno(), ...c.opzioni, minimoMin: 30 });
    for (const p of r.pezzi) assert.ok(fin.some(([x, y]) => p.daMin >= x && p.aMin <= y), `fuori finestra ${JSON.stringify(c)}`);
    const ordinati = [...r.pezzi].sort((x, y) => x.daMin - y.daMin);
    for (let i = 1; i < ordinati.length; i++) assert.ok(ordinati[i].daMin >= ordinati[i - 1].aMin, `sovrapposti ${JSON.stringify(c)}`);
  }
});

test('Focus: 4 ore lorde con 45 minuti di pausa valgono 3 ore e 15 minuti netti sul blocco e sull’esame', () => {
  const bloccoId = 'ANATOMIA|2026-12-07|studio';
  const att = { esameId: 'ANATOMIA', argomento: 'Arti', bloccoId };
  const T0 = Date.parse('2026-12-07T08:00:00Z');
  let s = avvia({ id: 'f1', ora: T0, attivita: att, modo: 'programmato', obiettivoMin: 240 });
  s = pausa(s, T0 + 100 * MIN);
  s = riprendi(s, T0 + 145 * MIN); // 45 minuti di pausa, decisi dallo studente
  s = termina(s, T0 + 240 * MIN);  // 240 lordi: 100 + 95 = 195 netti
  const f = fattiDaSessione({ sessione: s, oggi: '2026-12-07', completati: [bloccoId] });
  // i 195 netti restano legati al blocco; il blocco si chiude per oggi con una voce a 0 minuti
  assert.equal(minutiFatti(f, bloccoId), 195);
  assert.deepEqual(f[bloccoId], { esameId: 'ANATOMIA', minuti: 0, data: '2026-12-07', chiuso: true });
});

test('giornata: nessuna voce di pausa nel piano di oggi', () => {
  const g = giornata({
    oggi: '2026-12-07',
    occupazioni: [{ data: '2026-12-07', daMin: h(13), aMin: h(14), tipo: 'lezione', stato: 'normale', titolo: 'Anatomia' }],
    pianificati: [{ esameId: 'ANATOMIA', data: '2026-12-07', tipo: 'studio', minuti: 300, fatto: false }],
    esami: [{ id: 'ANATOMIA', nome: 'ANATOMIA', data: '2026-12-20' }],
    opzioni: { perGiorno: {} },
  });
  assert.equal(g.pause, undefined);
  assert.equal(g.daFare.reduce((t, a) => t + a.minuti, 0), 300);
});
