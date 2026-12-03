// scrivi() deve dire davvero se la scrittura è riuscita (D1, 03/12/2026).
import test from 'node:test';
import assert from 'node:assert/strict';
import { scriviInStorage } from "../src/core/memorizza.js";
import { creaSalvataggioAutonomo as crea } from '../src/core/salvataggioautonomo.js';

const finto = (fallisci = false) => ({ dati: {}, setItem(k, v) { if (fallisci) throw new Error('QuotaExceededError'); this.dati[k] = v; }, removeItem(k) { if (fallisci) throw new Error('x'); delete this.dati[k]; } });

test('scrittura riuscita: vero e il dato è nello storage', () => {
  const s = finto(); assert.equal(scriviInStorage(s, 'k', { a: 1 }), true); assert.equal(s.dati.k, '{"a":1}');
});
test('quota piena o storage bloccato: falso, non un successo silenzioso', () => {
  assert.equal(scriviInStorage(finto(true), 'k', { a: 1 }), false);
  assert.equal(scriviInStorage(undefined, 'k', { a: 1 }), false);
  assert.equal(scriviInStorage(null, 'k', { a: 1 }), false);
});
test('null e undefined tolgono la chiave', () => {
  const s = finto(); scriviInStorage(s, 'k', 1); assert.equal(scriviInStorage(s, 'k', null), true); assert.equal(s.dati.k, undefined);
});

test('studio autonomo: se la scrittura fallisce il foglio non dice "registrato", e la riprova riesce una volta sola', async () => {
  let fatti = {}; let fallisci = true; let scritture = 0;
  const s = crea({ leggi: () => fatti, scrivi: async (f) => { if (fallisci) throw new Error('scrittura'); fatti = f; scritture++; } });
  const dati = { esameId: 'E', minuti: 60, oggi: '2026-12-03' };
  assert.equal((await s.salva(dati)).stato, 'errore');
  assert.deepEqual(fatti, {});
  fallisci = false;
  assert.equal((await s.salva(dati)).stato, 'ok');
  assert.equal(Object.keys(fatti).length, 1); assert.equal(scritture, 1);
});
