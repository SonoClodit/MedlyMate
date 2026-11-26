import { test } from 'node:test';
import assert from 'node:assert/strict';
import { linkInvito, codiceDaIndirizzo, traguardiSociali } from '../src/core/inviti.js';
import { esitoAmicizia } from '../src/core/gioco.js';

test('link d’invito e lettura del codice dall’indirizzo', () => {
  assert.equal(linkInvito('https://medlymate.vercel.app', 'ab12cd34ef56'), 'https://medlymate.vercel.app/?invito=ab12cd34ef56');
  assert.equal(codiceDaIndirizzo('?invito=AB12cd34ef56&oggi=2026-11-26'), 'ab12cd34ef56');
  assert.equal(codiceDaIndirizzo('?invito=corto'), null, 'codici non validi si ignorano');
  assert.equal(codiceDaIndirizzo(''), null);
});

test('traguardi da amico: primo amico, 5 amici, qualcuno entrato con il tuo invito', () => {
  const t = (amici, invitati) => Object.fromEntries(traguardiSociali({ amici, invitati }).map((x) => [x.id, x.ottenuto]));
  assert.deepEqual(t(0, 0), { 'primo-amico': false, 'cinque-amici': false, 'invito-accettato': false });
  assert.deepEqual(t(1, 0), { 'primo-amico': true, 'cinque-amici': false, 'invito-accettato': false });
  assert.deepEqual(t(5, 2), { 'primo-amico': true, 'cinque-amici': true, 'invito-accettato': true });
  assert.ok(traguardiSociali({ amici: 0, invitati: 0 }).every((x) => x.titolo && x.descrizione));
});

test('esito di un invito usato', () => {
  assert.equal(esitoAmicizia('accettata', 'luca'), 'Ora tu e luca siete amici');
  assert.equal(esitoAmicizia('gia_amici', 'luca'), 'Tu e luca siete già amici');
});
