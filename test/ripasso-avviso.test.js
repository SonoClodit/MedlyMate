import { test } from 'node:test';
import assert from 'node:assert/strict';
import { giornata } from '../src/core/oggi.js';

const esami = [{ id: 'fis', nome: 'Fisica', data: '2026-12-20', fabbisognoMin: 1200 }];
const ripasso = { esameId: 'fis', data: '2026-11-24', tipo: 'ripasso', minuti: 60, fatto: false };

test('ripasso di oggi: avviso "adesso è il momento del ripasso", una volta per esame', () => {
  const g = giornata({ oggi: '2026-11-24', occupazioni: [], pianificati: [ripasso, { ...ripasso, minuti: 30 }], esami, rischi: [] });
  const avvisi = g.avvisi.filter((a) => a.tipo === 'ripasso');
  assert.equal(avvisi.length, 1);
  assert.equal(avvisi[0].titolo, 'Adesso è il momento del ripasso di Fisica');
  assert.match(avvisi[0].testo, /non contano/);
});

test('nessun ripasso oggi: nessun avviso di ripasso', () => {
  const g = giornata({ oggi: '2026-11-24', occupazioni: [], pianificati: [], esami, rischi: [] });
  assert.equal(g.avvisi.filter((a) => a.tipo === 'ripasso').length, 0);
});

test('il messaggio "inizia il ripasso" compare il primo giorno; i giorni dopo resta il blocco di ripasso', () => {
  const primoGiorno = giornata({ oggi: '2026-11-24', occupazioni: [], pianificati: [ripasso], esami, rischi: [], ripassiPrecedenti: [] });
  assert.equal(primoGiorno.avvisi.filter((a) => a.tipo === 'ripasso').length, 1);
  const giornoDopo = giornata({ oggi: '2026-11-25', occupazioni: [], pianificati: [{ ...ripasso, data: '2026-11-25' }], esami, rischi: [], ripassiPrecedenti: ['fis'] });
  assert.equal(giornoDopo.avvisi.filter((a) => a.tipo === 'ripasso').length, 0);
  assert.equal(giornoDopo.daFare.length, 1);
  assert.equal(giornoDopo.daFare[0].tipo, 'ripasso');
});
