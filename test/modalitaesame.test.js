import { test } from 'node:test';
import assert from 'node:assert/strict';
import { giornata } from '../src/core/oggi.js';
import { modalitaEsame, GIORNI_MODALITA } from '../src/core/modalitaesame.js';

const esami = [
  { id: 'imm', nome: 'IMMUNOLOGIA', data: '2026-12-01', fabbisognoMin: 600 },
  { id: 'mic', nome: 'MICROBIOLOGIA', data: '2027-01-20', fabbisognoMin: 600 },
];

test('modalitaEsame: gli esami con l\'appello entro 7 giorni (oggi compreso escluso: è il giorno dell\'esame), dal più vicino', () => {
  assert.equal(GIORNI_MODALITA, 7);
  assert.deepEqual(modalitaEsame(esami, '2026-11-26').map((e) => [e.id, e.giorni]), [['imm', 5]]);
  assert.deepEqual(modalitaEsame(esami, '2026-11-24').map((e) => e.giorni), [7]);
  assert.deepEqual(modalitaEsame(esami, '2026-11-23'), []);
  assert.deepEqual(modalitaEsame(esami, '2026-12-01'), []); // il giorno dell'appello si chiede l'esito
  assert.deepEqual(modalitaEsame([{ id: 'x', nome: 'X', data: null }], '2026-11-26'), []);
});

test('giornata: negli ultimi 7 giorni lo studio di quell\'esame si presenta come ripasso finale; id e minuti non cambiano', () => {
  const pianificati = [
    { esameId: 'imm', data: '2026-11-26', minuti: 90, tipo: 'studio', fatto: false },
    { esameId: 'mic', data: '2026-11-26', minuti: 60, tipo: 'studio', fatto: false },
  ];
  const g = giornata({ oggi: '2026-11-26', occupazioni: [], pianificati, esami, rischi: [] });
  const imm = g.daFare.filter((a) => a.esameId === 'imm');
  const mic = g.daFare.filter((a) => a.esameId === 'mic');
  assert.ok(imm.every((a) => a.etichetta === 'Ripasso finale' && a.modalitaEsame === true));
  assert.ok(imm.every((a) => a.blocco === 'imm|2026-11-26|studio'));
  assert.equal(imm.reduce((t, a) => t + a.minuti, 0), 90);
  assert.ok(mic.every((a) => a.etichetta === 'Studio' && !a.modalitaEsame));
});

test('giornata: se l\'esame è in ritardo lo studio resta "Studio" (servono ancora argomenti nuovi)', () => {
  const pianificati = [{ esameId: 'imm', data: '2026-11-26', minuti: 90, tipo: 'studio', fatto: false }];
  const g = giornata({ oggi: '2026-11-26', occupazioni: [], pianificati, esami, rischi: [{ esameId: 'imm', mancantiMin: 300 }] });
  assert.ok(g.daFare.every((a) => a.etichetta === 'Studio' && !a.modalitaEsame));
});
