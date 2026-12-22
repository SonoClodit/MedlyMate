import { test } from 'node:test';
import assert from 'node:assert/strict';
import { costruisciPiano } from '../src/core/piano.js';

// Priorità per dimensione: la materia più grande parte subito, le piccole entrano quando serve, mai più di 3 materie al giorno.
const OGGI = '2026-12-01';
const liberi = () => 480;
const studio = (p) => p.blocchi.filter((b) => b.tipo === 'studio');
const minutiIl = (p, id, d) => p.blocchi.filter((b) => b.esameId === id && b.data === d).reduce((s, b) => s + b.minuti, 0);
// i minuti aggiunti per arrivare alla quota minima (arrotondatoMin) non sono ore necessarie
// il richiamo (30 min) è fuori dalle ore dell'esame: non si somma come studio
const somma = (p, id) => p.blocchi.filter((b) => b.esameId === id && b.tipo !== 'ripasso' && b.tipo !== 'prova' && b.tipo !== 'richiamo').reduce((s, b) => s + b.minuti - (b.arrotondatoMin ?? 0), 0);
const mancanti = (p, id) => p.rischi.find((r) => r.esameId === id)?.mancantiMin ?? 0;

// Con le quote per materia tutte partono da oggi (non c'è più l'attesa RITMO_MIN) e niente tetto di 4 ore: la quota
// segue il ritmo necessario per arrivare all'appello.
test('materia grande: studio da oggi, più della piccola che ha la scadenza prima', () => {
  const esami = [
    { id: 'PICCOLA', tipo: 'misto', data: '2026-12-21', fabbisognoMin: 1500 },
    { id: 'GRANDE', tipo: 'misto', data: '2027-01-31', fabbisognoMin: 9000 },
  ];
  const p = costruisciPiano({ esami, oggi: OGGI, liberi, fattiMin: {} });
  assert.ok(minutiIl(p, 'GRANDE', OGGI) > minutiIl(p, 'PICCOLA', OGGI), `oggi GRANDE ${minutiIl(p, 'GRANDE', OGGI)}`);
  assert.ok(minutiIl(p, 'PICCOLA', OGGI) >= 60);
  assert.deepEqual(p.rischi, []);
  assert.equal(somma(p, 'GRANDE'), 9000);
  assert.equal(somma(p, 'PICCOLA'), 1500);
});

test('materia piccola con scadenza vicina: resta fattibile e tutta prima dell’appello', () => {
  const esami = [
    { id: 'PICCOLA', tipo: 'misto', data: '2026-12-05', fabbisognoMin: 600 },
    { id: 'GRANDE', tipo: 'misto', data: '2027-01-31', fabbisognoMin: 9000 },
  ];
  const p = costruisciPiano({ esami, oggi: OGGI, liberi, fattiMin: {} });
  assert.deepEqual(p.rischi, []);
  assert.equal(somma(p, 'PICCOLA'), 600);
  assert.ok(p.blocchi.filter((b) => b.esameId === 'PICCOLA').every((b) => b.data < '2026-12-05'));
});

test('al massimo 3 materie di studio in ogni giornata', () => {
  const esami = [
    { id: 'A', tipo: 'misto', data: '2026-12-10', fabbisognoMin: 1200 },
    { id: 'B', tipo: 'misto', data: '2026-12-12', fabbisognoMin: 1200 },
    { id: 'C', tipo: 'misto', data: '2026-12-15', fabbisognoMin: 1200 },
    { id: 'D', tipo: 'misto', data: '2026-12-20', fabbisognoMin: 1200 },
    { id: 'E', tipo: 'misto', data: '2026-12-25', fabbisognoMin: 1200 },
    { id: 'F', tipo: 'misto', data: '2027-01-10', fabbisognoMin: 1200 },
  ];
  const p = costruisciPiano({ esami, oggi: OGGI, liberi, fattiMin: {} });
  const perGiorno = new Map();
  for (const b of studio(p)) {
    if (!perGiorno.has(b.data)) perGiorno.set(b.data, new Set());
    perGiorno.get(b.data).add(b.esameId);
  }
  for (const [d, s] of perGiorno) assert.ok(s.size <= 3, `${d}: ${[...s]}`);
});

test('una sola sessione di studio per materia e giornata', () => {
  const esami = [
    { id: 'GRANDE', tipo: 'pratico', data: '2027-01-31', fabbisognoMin: 9000 },
    { id: 'PICCOLA', tipo: 'misto', data: '2026-12-21', fabbisognoMin: 1500 },
  ];
  const p = costruisciPiano({ esami, oggi: OGGI, liberi, fattiMin: {} });
  const viste = new Set();
  for (const b of studio(p)) {
    const k = `${b.esameId}|${b.data}`;
    assert.ok(!viste.has(k), k);
    viste.add(k);
  }
});

// Generatore pseudocasuale con seme fisso: stesse giornate a ogni esecuzione
function casi(n) {
  let s = 7;
  const r = () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; };
  const out = [];
  for (let i = 0; i < n; i++) {
    const k = 1 + Math.floor(r() * 5);
    const esami = Array.from({ length: k }, (_, j) => {
      const giorni = 5 + Math.floor(r() * 120);
      const d = new Date(Date.UTC(2026, 11, 1 + giorni));
      return { id: `E${j}`, tipo: ['mnemonico', 'pratico', 'misto'][Math.floor(r() * 3)], data: d.toISOString().slice(0, 10), fabbisognoMin: 300 + Math.floor(r() * 6000) };
    });
    out.push({ esami, liberi: 120 + Math.floor(r() * 360) });
  }
  return out;
}

test('quantità esatte, in giornate casuali: studiato + mancante = fabbisogno', () => {
  for (const c of casi(150)) {
    const p = costruisciPiano({ esami: c.esami, oggi: OGGI, liberi: () => c.liberi, fattiMin: {} });
    for (const e of c.esami) {
      const fatto = somma(p, e.id) + mancanti(p, e.id);
      assert.equal(fatto, e.fabbisognoMin, `${e.id} in ${JSON.stringify(c)}`);
    }
  }
});
