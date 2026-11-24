import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validaModuli, idModulo, esamiDelPiano, ripartisciFatti, costruisciStato } from '../src/core/stato.js';
import { fabbisognoMin } from '../src/core/carico.js';

const piani = [
  { corso: 'medicina', anno: 2, nome: 'C.I. ANATOMIA UMANA', cfu: 13, tipo: 'mnemonico', moduli: ['Neuroanatomia', 'Anatomia umana', 'Anatomia di superficie e topografica'] },
  { corso: 'medicina', anno: 2, nome: 'IMMUNOLOGIA', cfu: 5, tipo: 'misto' },
];
const ANA = 'C.I. ANATOMIA UMANA';
const moduli = { [ANA]: [{ nome: 'Neuroanatomia', cfu: 5 }, { nome: 'Anatomia umana', cfu: 6 }, { nome: 'Anatomia di superficie e topografica', cfu: 2 }] };
const oggi = '2026-11-24';
const liberi = () => 240;

test('validaModuli: la somma dei CFU deve tornare, messaggi chiari', () => {
  assert.equal(validaModuli({ cfu: 13 }, moduli[ANA]), null);
  assert.equal(validaModuli({ cfu: 13 }, [{ nome: 'A', cfu: 5 }, { nome: 'B', cfu: 6 }]), 'I CFU dei moduli fanno 11, ma l’esame ne ha 13');
  assert.equal(validaModuli({ cfu: 13 }, [{ nome: 'A', cfu: 13 }]), 'Servono almeno due moduli');
  assert.equal(validaModuli({ cfu: 13 }, [{ nome: 'A', cfu: 7 }, { nome: ' ', cfu: 6 }]), 'Ogni modulo deve avere un nome');
  assert.equal(validaModuli({ cfu: 13 }, [{ nome: 'A', cfu: 7 }, { nome: 'a', cfu: 6 }]), 'Due moduli hanno lo stesso nome');
  assert.equal(validaModuli({ cfu: 13 }, [{ nome: 'A', cfu: 13 }, { nome: 'B', cfu: 0 }]), 'Ogni modulo deve avere almeno 0,5 CFU');
  assert.equal(validaModuli({ cfu: 13 }, [{ nome: 'A', cfu: 12.5 }, { nome: 'B', cfu: 0.5 }]), null);
  assert.equal(validaModuli({ cfu: 13 }, [{ nome: 'A', cfu: 12.3 }, { nome: 'B', cfu: 0.7 }]), 'I CFU vanno indicati a passi di 0,5');
});

test('esamiDelPiano con moduli: un esame per modulo, stesso tipo, fabbisogno dai suoi CFU', () => {
  const e = esamiDelPiano({ piani, corso: 'medicina', anno: 2, appelli: {}, moduli });
  assert.deepEqual(e.map((x) => [x.id, x.nome, x.cfu, x.gruppo]), [
    [idModulo(ANA, 'Neuroanatomia'), 'Neuroanatomia', 5, ANA],
    [idModulo(ANA, 'Anatomia umana'), 'Anatomia umana', 6, ANA],
    [idModulo(ANA, 'Anatomia di superficie e topografica'), 'Anatomia di superficie e topografica', 2, ANA],
    ['IMMUNOLOGIA', 'IMMUNOLOGIA', 5, null],
  ]);
  assert.ok(e.slice(0, 3).every((x) => x.tipo === 'mnemonico'));
  // la somma dei moduli è esattamente il fabbisogno dell'esame intero
  const somma = e.slice(0, 3).reduce((t, x) => t + x.fabbisognoMin, 0);
  assert.equal(somma, fabbisognoMin({ cfu: 13, tipo: 'mnemonico' }));
});

test('esamiDelPiano: moduli non validi vengono ignorati (esame intero)', () => {
  const sbagliati = { [ANA]: [{ nome: 'A', cfu: 5 }, { nome: 'B', cfu: 5 }] };
  const e = esamiDelPiano({ piani, corso: 'medicina', anno: 2, appelli: {}, moduli: sbagliati });
  assert.equal(e[0].id, ANA);
  assert.equal(e[0].cfu, 13);
});

test('appelli dei moduli: ognuno i suoi', () => {
  const appelli = { [idModulo(ANA, 'Neuroanatomia')]: { appelli: ['2027-01-12'], scelto: '2027-01-12' } };
  const e = esamiDelPiano({ piani, corso: 'medicina', anno: 2, appelli, moduli });
  assert.equal(e[0].data, '2027-01-12');
  assert.equal(e[1].data, null);
});

test('ripartisciFatti: ore dell’esame intero divise tra i moduli per CFU, e viceversa; il totale non cambia', () => {
  const esami = esamiDelPiano({ piani, corso: 'medicina', anno: 2, appelli: {}, moduli });
  const r = ripartisciFatti({ [ANA]: 1300, IMMUNOLOGIA: 60 }, esami);
  assert.deepEqual(r, { [idModulo(ANA, 'Neuroanatomia')]: 500, [idModulo(ANA, 'Anatomia umana')]: 600, [idModulo(ANA, 'Anatomia di superficie e topografica')]: 200, IMMUNOLOGIA: 60 });
  // resti: nessun minuto perso
  const r2 = ripartisciFatti({ [ANA]: 100 }, esami);
  assert.equal(Object.values(r2).reduce((t, x) => t + x, 0), 100);
  // riuniti: i minuti dei moduli tornano all'esame intero
  const interi = esamiDelPiano({ piani, corso: 'medicina', anno: 2, appelli: {} });
  assert.deepEqual(ripartisciFatti({ [idModulo(ANA, 'Neuroanatomia')]: 90, [idModulo(ANA, 'Anatomia umana')]: 30 }, interi), { [ANA]: 120 });
});

test('costruisciStato con moduli: quantità giuste per ogni modulo nel piano', () => {
  const appelli = {
    [idModulo(ANA, 'Neuroanatomia')]: { appelli: ['2027-01-12'], scelto: '2027-01-12' },
    [idModulo(ANA, 'Anatomia umana')]: { appelli: ['2027-02-15'], scelto: '2027-02-15' },
  };
  const fatti = { x: { esameId: ANA, minuti: 1300, data: '2026-11-20' } };
  const s = costruisciStato({ oggi, piani, corso: 'medicina', anno: 2, appelli, moduli, liberi, fatti, pianoPrecedente: null });
  const neuro = idModulo(ANA, 'Neuroanatomia');
  assert.equal(s.fattiMin[neuro], 500);
  const pianificati = s.piano.blocchi.filter((b) => b.esameId === neuro).reduce((t, b) => t + b.minuti, 0);
  assert.equal(pianificati + 500, fabbisognoMin({ cfu: 5, tipo: 'mnemonico' }));
  assert.ok(!s.piano.blocchi.some((b) => b.esameId === idModulo(ANA, 'Anatomia di superficie e topografica')), 'senza data non entra');
});
