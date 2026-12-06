import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ordina, nonLette, statoTitolo, dataBreve, etichettaScheda, daAnnunciare, validaNovita, LIMITI } from '../src/core/novita.js';

const n = (id, categoria, creata, extra = {}) => ({ id, categoria, creata, titolo: id, ...extra });
const elenco = [n('a', 'novita', '2026-12-01T10:00:00Z'), n('b', 'avviso', '2026-12-06T08:00:00Z'), n('c', 'novita', '2026-12-04T09:00:00Z')];

test('ordina: dalla più recente, parità decisa dall’id', () => {
  assert.deepEqual(ordina(elenco).map((x) => x.id), ['b', 'c', 'a']);
  assert.deepEqual(ordina([n('x', 'novita', '2026-12-01T10:00:00Z'), n('y', 'novita', '2026-12-01T10:00:00Z')]).map((x) => x.id), ['y', 'x']);
});

test('nonLette: conta per categoria e ignora le lette', () => {
  assert.deepEqual(nonLette(elenco, new Set()), { novita: 2, avvisi: 1, totale: 3 });
  assert.deepEqual(nonLette(elenco, new Set(['b', 'a'])), { novita: 1, avvisi: 0, totale: 1 });
  assert.deepEqual(nonLette([], new Set()), { novita: 0, avvisi: 0, totale: 0 });
});

test('statoTitolo: tutto aggiornato, singolare e plurale', () => {
  assert.equal(statoTitolo(0), 'Tutto aggiornato');
  assert.equal(statoTitolo(1), '1 nuovo aggiornamento');
  assert.equal(statoTitolo(3), '3 nuovi aggiornamenti');
});

test('dataBreve: giorno, mese in italiano abbreviato e anno; data non valida vuota', () => {
  assert.equal(dataBreve('2026-12-06T12:00:00'), '6 Dic 2026');
  assert.equal(dataBreve('2026-01-15T12:00:00'), '15 Gen 2026');
  assert.equal(dataBreve('boh'), '');
});

test('etichettaScheda: quella scelta, altrimenti la categoria, sempre maiuscola', () => {
  assert.equal(etichettaScheda({ categoria: 'novita', etichetta: 'Aggiornamento v2.4' }), 'AGGIORNAMENTO V2.4');
  assert.equal(etichettaScheda({ categoria: 'novita', etichetta: '  ' }), 'NOVITÀ');
  assert.equal(etichettaScheda({ categoria: 'avviso' }), 'AVVISO');
});

test('daAnnunciare: solo le non lette mai viste, la più recente per prima', () => {
  assert.deepEqual(daAnnunciare(elenco, new Set(['a']), new Set(['c'])).map((x) => x.id), ['b']);
  assert.deepEqual(daAnnunciare(elenco, new Set(), new Set()).map((x) => x.id), ['b', 'c', 'a']);
});

test('validaNovita: pulisce gli spazi, la push è accesa se non detto altrimenti', () => {
  const r = validaNovita({ categoria: 'novita', etichetta: ' v2.4 ', titolo: '  Nuovo Focus ', estratto: '', testo: 'Dettagli' });
  assert.deepEqual(r, { ok: true, voce: { categoria: 'novita', etichetta: 'v2.4', titolo: 'Nuovo Focus', estratto: '', testo: 'Dettagli', push: true } });
  assert.equal(validaNovita({ categoria: 'avviso', titolo: 'x', push: false }).voce.push, false);
});

test('validaNovita: categoria, titolo e lunghezze', () => {
  assert.equal(validaNovita({ categoria: 'altro', titolo: 'x' }).ok, false);
  assert.equal(validaNovita({ categoria: 'avviso', titolo: '   ' }).errore, 'Scrivi il titolo');
  assert.match(validaNovita({ categoria: 'avviso', titolo: 'x'.repeat(LIMITI.titolo + 1) }).errore, /titolo/);
  assert.match(validaNovita({ categoria: 'avviso', titolo: 'x', estratto: 'y'.repeat(LIMITI.estratto + 1) }).errore, /estratto/);
  assert.equal(validaNovita(null).ok, false);
});
