import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PROFILI, puntiSettimana, simula } from '../src/core/taratura.js';
import { STADI, REPARTI } from '../src/core/ospedale.js';

// Obiettivi del ritmo del gioco (prezzi e livelli degli stadi). Da rivedere con i dati veri d'uso.
const sim = (k) => simula(puntiSettimana(PROFILI[k]));

test('punti a settimana dei tre profili, dalle regole vere', () => {
  assert.ok(puntiSettimana(PROFILI.leggero) < puntiSettimana(PROFILI.regolare));
  assert.ok(puntiSettimana(PROFILI.regolare) < puntiSettimana(PROFILI.intenso));
});

test('studente regolare: primo reparto la prima settimana, mai più di 4 settimane senza comprare nulla', () => {
  const r = sim('regolare');
  assert.equal(r.primo, 1);
  assert.ok(r.attesaMassima <= 4, `attesa massima ${r.attesaMassima}`);
});

test('studente regolare: policlinico nel secondo semestre (settimane 22–32), tutto in circa due anni (60–80)', () => {
  const r = sim('regolare');
  assert.ok(r.stadi.policlinico >= 22 && r.stadi.policlinico <= 32, `policlinico alla settimana ${r.stadi.policlinico}`);
  assert.ok(r.tutto >= 60 && r.tutto <= 80, `tutto alla settimana ${r.tutto}`);
});

test('studente leggero: non resta mai più di 8 settimane senza un acquisto', () => {
  const r = sim('leggero');
  assert.ok(r.primo <= 2);
  assert.ok(r.attesaMassima <= 8, `attesa massima ${r.attesaMassima}`);
});

test('studente intenso: non finisce tutto prima della settimana 30', () => {
  assert.ok(sim('intenso').tutto >= 30, `tutto alla settimana ${sim('intenso').tutto}`);
});

test('nessuna voce costa più di 8 settimane di studio leggero', () => {
  const tetto = puntiSettimana(PROFILI.leggero) * 8;
  for (const x of [...STADI, ...REPARTI]) assert.ok(x.costo <= tetto, `${x.id} costa ${x.costo}`);
});
