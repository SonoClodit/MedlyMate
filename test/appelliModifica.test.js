import { test } from 'node:test';
import assert from 'node:assert/strict';
import { aggiungiAppello, scegliAppello, togliAppello, leggiModuli } from '../src/core/appelli.js';

const oggi = '2026-11-24';

test('aggiungiAppello: il primo appello viene anche scelto', () => {
  const r = aggiungiAppello({}, 'IMMUNOLOGIA', '2027-01-15', oggi);
  assert.deepEqual(r.appelli, { IMMUNOLOGIA: { appelli: ['2027-01-15'], scelto: '2027-01-15' } });
  assert.deepEqual(r.esito, { ok: 'Appello aggiunto e scelto: l’esame entra nel piano' });
});

test('aggiungiAppello: i successivi si aggiungono in ordine senza cambiare la scelta', () => {
  const prima = { IMMUNOLOGIA: { appelli: ['2027-02-10'], scelto: '2027-02-10' } };
  const r = aggiungiAppello(prima, 'IMMUNOLOGIA', '2027-01-15', oggi);
  assert.deepEqual(r.appelli.IMMUNOLOGIA, { appelli: ['2027-01-15', '2027-02-10'], scelto: '2027-02-10' });
  assert.deepEqual(r.esito, { ok: 'Appello aggiunto' });
});

test('aggiungiAppello: data mancante, passata, di oggi o doppia', () => {
  const prima = { IMMUNOLOGIA: { appelli: ['2027-01-15'], scelto: '2027-01-15' } };
  assert.deepEqual(aggiungiAppello(prima, 'IMMUNOLOGIA', '', oggi), { appelli: prima, esito: { errore: 'Scegli una data' } });
  assert.deepEqual(aggiungiAppello(prima, 'IMMUNOLOGIA', '2026-11-24', oggi).esito, { errore: 'Scegli una data dopo oggi' });
  assert.deepEqual(aggiungiAppello(prima, 'IMMUNOLOGIA', '2026-10-01', oggi).esito, { errore: 'Scegli una data dopo oggi' });
  const doppio = aggiungiAppello(prima, 'IMMUNOLOGIA', '2027-01-15', oggi);
  assert.equal(doppio.appelli, prima);
  assert.deepEqual(doppio.esito, { ok: 'Questo appello c’è già' });
});

test('aggiungiAppello: non tocca gli altri esami', () => {
  const prima = { MICROBIOLOGIA: { appelli: ['2027-02-03'], scelto: null } };
  const r = aggiungiAppello(prima, 'IMMUNOLOGIA', '2027-01-15', oggi);
  assert.deepEqual(r.appelli.MICROBIOLOGIA, prima.MICROBIOLOGIA);
});

test('scegliAppello: sceglie, e toccando di nuovo toglie la scelta', () => {
  const prima = { IMMUNOLOGIA: { appelli: ['2027-01-15', '2027-02-10'], scelto: '2027-01-15' } };
  const a = scegliAppello(prima, 'IMMUNOLOGIA', '2027-02-10');
  assert.equal(a.IMMUNOLOGIA.scelto, '2027-02-10');
  assert.equal(scegliAppello(a, 'IMMUNOLOGIA', '2027-02-10').IMMUNOLOGIA.scelto, null);
});

test('togliAppello: toglie la data, e la scelta se era quella', () => {
  const prima = { IMMUNOLOGIA: { appelli: ['2027-01-15', '2027-02-10'], scelto: '2027-01-15' } };
  assert.deepEqual(togliAppello(prima, 'IMMUNOLOGIA', '2027-01-15').IMMUNOLOGIA, { appelli: ['2027-02-10'], scelto: null });
  assert.deepEqual(togliAppello(prima, 'IMMUNOLOGIA', '2027-02-10').IMMUNOLOGIA, { appelli: ['2027-01-15'], scelto: '2027-01-15' });
});

test('leggiModuli: righe del modulo → moduli, virgola decimale, righe vuote saltate', () => {
  const righe = [{ nome: ' Neuroanatomia ', cfu: '4' }, { nome: 'Splancnologia', cfu: '4,5' }, { nome: '', cfu: '' }, { nome: 'Senza cfu', cfu: '' }];
  const m = leggiModuli(righe);
  assert.deepEqual(m.slice(0, 2), [{ nome: 'Neuroanatomia', cfu: 4 }, { nome: 'Splancnologia', cfu: 4.5 }]);
  assert.equal(m.length, 3);
  assert.ok(Number.isNaN(m[2].cfu));
});

import { righeModuli } from '../src/core/appelli.js';

test('righeModuli: almeno due righe e sempre una sola vuota in fondo', () => {
  assert.deepEqual(righeModuli([]), [{ nome: '', cfu: '' }, { nome: '', cfu: '' }]);
  assert.deepEqual(righeModuli([{ nome: 'A', cfu: '4' }]), [{ nome: 'A', cfu: '4' }, { nome: '', cfu: '' }]);
  assert.deepEqual(righeModuli([{ nome: 'A', cfu: '' }, { nome: 'B', cfu: '' }]), [{ nome: 'A', cfu: '' }, { nome: 'B', cfu: '' }, { nome: '', cfu: '' }]);
  // vuote in mezzo o in fondo: restano solo quelle scritte, più una vuota
  assert.deepEqual(righeModuli([{ nome: 'A', cfu: '' }, { nome: '', cfu: '' }, { nome: 'C', cfu: '2' }, { nome: '', cfu: '' }, { nome: ' ', cfu: '' }]),
    [{ nome: 'A', cfu: '' }, { nome: 'C', cfu: '2' }, { nome: '', cfu: '' }]);
});
