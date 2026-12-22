// Focus (C-5): consigliata per materia, quanto resta, registrazione parziale. Nessun orario del piano.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { conStudio, studioPerEsame, prossimaMateria, avanzamentoOggi } from '../src/core/avanzamento.js';
import { avvia, cambiaAttivita, pausa, riprendi, termina, fattiDaSessione } from '../src/core/focus.js';
import { minutiFatti } from '../src/core/oggi.js';

const MIN = 60_000;
const oggi = '2026-12-22';
const ana = `ANA|${oggi}|studio`;
const sorgente = (f) => readFileSync(new URL(`../app/src/schermate/focus/${f}`, import.meta.url), 'utf8');

test('consigliata: la materia da cui ripartire, con quanto resta', () => {
  const a = avanzamentoOggi({ quote: [{ esameId: 'ANA', tipo: 'studio', minuti: 120 }], fatti: { x: { esameId: 'ANA', minuti: 35, data: oggi } }, oggi, esami: [{ id: 'ANA', data: '2027-01-18' }] });
  const m = prossimaMateria(a);
  assert.deepEqual([m.esameId, m.resta, m.blocchi[0].id], ['ANA', 85, ana]);
});

test('studio della sessione per materia: senza pause e senza richiami', () => {
  let s = avvia({ id: 's', ora: 0, attivita: { esameId: 'ANA', bloccoId: ana } });
  s = pausa(s, 10 * MIN);
  s = riprendi(s, 30 * MIN);
  s = cambiaAttivita(s, 40 * MIN, { esameId: 'FIS', bloccoId: `FIS|${oggi}|richiamo` });
  assert.deepEqual(studioPerEsame(s.segmenti, 70 * MIN), { ANA: 20 * MIN });
});

test('quanto resta dopo la sessione: parziale e in più', () => {
  const m = { quota: 120, fatto: 30 };
  assert.deepEqual(conStudio(m, 40), { fatto: 70, resta: 50, inPiu: 0 });
  assert.deepEqual(conStudio(m, 100), { fatto: 130, resta: 0, inPiu: 10 });
});

test('registrazione parziale: i minuti vanno sul blocco senza #n', () => {
  const s = termina(avvia({ id: 's', ora: 0, attivita: { esameId: 'ANA', bloccoId: `${ana}#1` } }), 25 * MIN);
  const fatti = fattiDaSessione({ sessione: s, oggi, completati: [`${ana}#1`] });
  assert.deepEqual(fatti['ANA|focus|s|0'], { esameId: 'ANA', minuti: 25, data: oggi, bloccoId: ana });
  assert.deepEqual(fatti[ana], { esameId: 'ANA', minuti: 0, data: oggi, chiuso: true });
  assert.equal(minutiFatti(fatti, ana), 25);
});

test('schermate di Focus: niente sessioni del piano, orari, soglia 0,8 o «blocco del piano»', () => {
  for (const f of ['Casa.jsx', 'Attiva.jsx', 'Attivita.jsx', 'Riepilogo.jsx']) {
    assert.doesNotMatch(sorgente(f), /daFare|prossimaAttivita|\.daMin|orario\(|0\.8\b|blocco del piano|Sessioni completate|nel piano</, f);
  }
  assert.match(sorgente('Casa.jsx'), /prossimaDiOggi\(d\)/);
  assert.match(sorgente('Attivita.jsx'), /ancora /);
  assert.match(sorgente('Riepilogo.jsx'), /conStudio\(/);
});

test('Ospedale e avvio rapido partono dalla materia giusta, con quanto resta', () => {
  const file = (f) => readFileSync(new URL(`../app/src/${f}`, import.meta.url), 'utf8');
  for (const f of ['App.jsx', 'schermate/Ospedale.jsx', 'schermate/Oggi.jsx']) assert.doesNotMatch(file(f), /prossimaAttivita|turno di oggi/, f);
  assert.match(file('schermate/Oggi.jsx'), /export const prossimaDiOggi[^\n]*[\s\S]{0,120}prossimaMateria\(/);
  assert.match(file('App.jsx'), /AZIONE === 'avvia'[^\n]*prossimaDiOggi\(d\)/);
  assert.match(file('schermate/Ospedale.jsx'), /prossimaDiOggi\(d\)/);
  assert.match(file('schermate/Ospedale.jsx'), /d\.avanzamento\.totale\.frazione/);
});

test('Riepilogo di Focus: niente «va ripassato», «Segmenti» né punti del vecchio sistema', () => {
  assert.doesNotMatch(sorgente('Riepilogo.jsx'), /ripasso|va ripassato|Segmenti'|PUNTI|nuovoSistema/);
});

test('Riepilogo di Focus: «Pagine lette» per esame, e le pagine non diventano minuti di studio', () => {
  const t = sorgente('Riepilogo.jsx');
  assert.match(t, /Pagine lette/);
  assert.match(t, /aiutano a calcolare meglio le ore che restano/);
  assert.match(t, /href="#esami"/);
  assert.doesNotMatch(t, /Pagine fatte|argomento va/);
});
