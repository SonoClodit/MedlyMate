// Bozza del piazzamento (03/12/2026): se l'app si chiude a metà si riprende solo se ha ancora senso; la conferma non addebita due volte.
import test from 'node:test';
import assert from 'node:assert/strict';
import { OSPEDALE_INIZIALE } from '../src/core/ospedale.js';
import { GIORNO } from '../src/core/costruzione.js';
import { contoOspedale, negozioFocus, acquistaFocus } from '../src/core/economia.js';
import { decisioneBozza, giaFatto, nuovaBozza, VERSIONE_BOZZA } from '../src/core/piazzamento.js';

const T = Date.parse('2026-12-10T00:00:00Z');
const adesso = T + 3 * GIORNO;
const conto = (o) => contoOspedale({ attivazione: T, adesso, ospedale: o, storici: 0, puntiFocus: 5000, corso: 'medicina' });
const stato = (o, id) => negozioFocus({ ospedale: o, conto: conto(o), adesso }).find((r) => r.id === id).stato;
const ID = 'laboratorio';
const compra = (o = OSPEDALE_INIZIALE, quando = adesso) => acquistaFocus(o, ID, conto(o), quando, `cantiere:${ID}:${quando}`).ospedale;

test('bozza nuovo, reparto ancora acquistabile: si riprende', () => {
  const b = nuovaBozza({ modo: 'nuovo', id: ID, pos: { c: 3, r: 4, rot: 0 }, avvio: adesso });
  assert.equal(b.v, VERSIONE_BOZZA);
  assert.equal(stato(OSPEDALE_INIZIALE, ID), 'pronto');
  assert.equal(decisioneBozza(b, OSPEDALE_INIZIALE, adesso, { statoNegozio: 'pronto' }), 'riprendi');
});

test('bozza nuovo, reparto non più acquistabile (monete finite): scartata', () => {
  const b = nuovaBozza({ modo: 'nuovo', id: ID, pos: { c: 3, r: 4, rot: 0 }, avvio: adesso });
  assert.equal(decisioneBozza(b, OSPEDALE_INIZIALE, adesso, { statoNegozio: 'monete' }), 'scarta');
});

test('reparto già acquistato: la bozza si chiude come riuscita', () => {
  const o = compra();
  const b = nuovaBozza({ modo: 'nuovo', id: ID, pos: { c: 3, r: 4, rot: 0 }, avvio: adesso });
  assert.equal(decisioneBozza(b, o, adesso, { statoNegozio: 'incorso' }), 'chiudi');
});

test('sposta su reparto in cantiere: scartata; su reparto costruito: ripresa', () => {
  const o = compra();
  const b = nuovaBozza({ modo: 'sposta', id: ID, pos: { c: 3, r: 4, rot: 0 }, avvio: adesso });
  assert.equal(decisioneBozza(b, o, adesso), 'scarta');                 // cantiere ancora aperto
  assert.equal(decisioneBozza(b, o, adesso + 30 * GIORNO), 'riprendi'); // lavori finiti
  assert.equal(decisioneBozza(b, OSPEDALE_INIZIALE, adesso), 'scarta'); // mai costruito
});

test('ricolloca senza avviso aperto: scartata; con avviso: ripresa', () => {
  const b = nuovaBozza({ modo: 'ricolloca', id: ID, pos: { c: 3, r: 4, rot: 0 }, avvio: adesso });
  assert.equal(decisioneBozza(b, OSPEDALE_INIZIALE, adesso), 'scarta');
  const o = { ...compra(), avvisi: [{ id: 'a1', reparto: ID, tipo: 'spostato', quando: adesso + 1 }] };
  assert.equal(decisioneBozza(b, o, adesso + 2), 'riprendi');
});

test('versione sconosciuta o forma sbagliata: scartata', () => {
  const ok = nuovaBozza({ modo: 'nuovo', id: ID, pos: { c: 3, r: 4, rot: 0 }, avvio: adesso });
  for (const b of [{ ...ok, v: 2 }, { ...ok, modo: 'boh' }, { ...ok, pos: null }, { ...ok, pos: { c: 'x', r: 1 } }, null, 'testo', {}]) {
    assert.equal(decisioneBozza(b, OSPEDALE_INIZIALE, adesso, { statoNegozio: 'pronto' }), 'scarta');
  }
});

test('conferma doppia: un solo acquisto e un solo addebito', () => {
  let o = OSPEDALE_INIZIALE;
  const b = nuovaBozza({ modo: 'nuovo', id: ID, pos: { c: 3, r: 4, rot: 0 }, avvio: adesso });
  const conferma = () => { if (giaFatto(o, b)) return 'gia-fatto'; const r = acquistaFocus(o, ID, conto(o), adesso, `cantiere:${ID}:${adesso}`); o = r.ospedale; return r.errore ?? 'fatto'; };
  assert.equal(conferma(), 'fatto');
  assert.equal(conferma(), 'gia-fatto');
  assert.equal(o.acquisti.filter((a) => a.id === `reparto:${ID}`).length, 1);
});
