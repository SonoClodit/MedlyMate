import { test } from 'node:test';
import assert from 'node:assert/strict';
import { singolare, formatoDurata, nomeLeggibile, dataLunga, giornoSettimana, orario } from '../src/core/testi.js';
import { giornata } from '../src/core/oggi.js';

const h = (hh, mm = 0) => hh * 60 + mm;

test('formatoDurata', () => {
  assert.equal(formatoDurata(45), '45 min');
  assert.equal(formatoDurata(60), '1 h');
  assert.equal(formatoDurata(90), '1 h 30');
  assert.equal(formatoDurata(135), '2 h 15');
  assert.equal(formatoDurata(65), '1 h 05');
  assert.equal(formatoDurata(0), '0 min');
  assert.equal(singolare(60), true);
  assert.equal(singolare(90), true);
  assert.equal(singolare(45), false);
  assert.equal(singolare(120), false);
});

test('nomi, date e orari in italiano', () => {
  assert.equal(nomeLeggibile('C.I. ANATOMIA UMANA'), 'C.I. Anatomia umana');
  assert.equal(nomeLeggibile('IMMUNOLOGIA'), 'Immunologia');
  assert.equal(nomeLeggibile('MEDICINA BASATA SULLE PROVE DI EVIDENZA 2° ANNO'), 'Medicina basata sulle prove di evidenza 2° anno');
  assert.equal(dataLunga('2026-12-14'), '14 dicembre');
  assert.equal(giornoSettimana('2026-11-24'), 'Martedì');
  assert.equal(orario(h(9, 5)), '09:05');
});

const esami = [
  { id: 'imm', nome: 'IMMUNOLOGIA', data: '2027-01-20' },
  { id: 'ana', nome: 'C.I. ANATOMIA UMANA', data: '2027-02-02' },
  { id: 'fis', nome: 'C.I. FISIOLOGIA', data: '2026-12-14' },
];
const lezioni = [
  { data: '2026-11-24', daMin: h(9), aMin: h(13), tipo: 'lezione', titolo: 'NEUROANATOMIA', docente: 'Nicolin', aula: 'Aula 1A [Edificio H3]', stato: 'normale' },
  { data: '2026-11-24', daMin: h(14), aMin: h(17), tipo: 'lezione', titolo: 'NEUROANATOMIA', docente: 'Nicolin', aula: 'Aula 1A [Edificio H3]', stato: 'normale' },
  { data: '2026-11-24', daMin: h(17), aMin: h(19), tipo: 'lezione', titolo: 'FISIOLOGIA', docente: 'Fabris', aula: 'Aula 1A [Edificio H3]', stato: 'normale' },
  { data: '2026-11-25', daMin: h(9), aMin: h(13), tipo: 'lezione', titolo: 'FISIOLOGIA', stato: 'normale' },
];
// Il piano di oggi (costruisciPiano): le ore saltate ieri sono già ridistribuite nei blocchi di oggi (nessun recupero).
const pianificati = [
  { esameId: 'ana', data: '2026-11-24', minuti: 90, tipo: 'studio', fatto: false },
  { esameId: 'imm', data: '2026-11-24', minuti: 45, tipo: 'studio', fatto: false },
  { esameId: 'imm', data: '2026-11-25', minuti: 60, tipo: 'studio', fatto: false },
];

const nessunOrario = (g) => { assert.equal(g.daFare, undefined); assert.equal(g.titoloDaFare, undefined); };

test('giornata: lezioni del giorno, frase e avvisi; lo studio non ha orari', () => {
  const g = giornata({ oggi: '2026-11-24', occupazioni: lezioni, pianificati, esami, rischi: [{ esameId: 'fis', mancantiMin: 130 }], saltatiMin: 45 });
  assert.equal(g.giorno, 'Martedì');
  assert.equal(g.titolo, '24 novembre');
  assert.equal(g.lezioni.length, 3);
  assert.equal(g.lezioni[0].titolo, 'Neuroanatomia');
  nessunOrario(g);
  assert.equal(g.frase, '3 lezioni e 2 h 15 di studio. Ieri non hai studiato 45 min: il piano le ridistribuisce nei giorni che restano.');
  assert.deepEqual(g.avvisi, [{
    tipo: 'ritardo',
    titolo: 'C.I. Fisiologia è in ritardo',
    testo: 'Al 14 dicembre mancano 2 h 10 anche usando tutto il tempo libero. Puoi dare la priorità a un esame, cambiare appello o aumentare le ore.',
    azione: { testo: 'Scegli cosa fare', href: '#esami' },
  }]);
});

test('giornata: se arriva più studio di quanto entri, lo dichiara (rete di sicurezza); il richiamo non conta', () => {
  const p = [
    { esameId: 'imm', data: '2026-11-24', minuti: 60, tipo: 'studio' },
    { esameId: 'ana', data: '2026-11-24', minuti: 240, tipo: 'studio' },
    { esameId: 'ana', data: '2026-11-24', minuti: 30, tipo: 'richiamo' },
  ];
  // libero: solo 19:30–22:00 (prima delle 9 non si studia) → 150 su 300 richiesti
  const g = giornata({ oggi: '2026-11-24', occupazioni: lezioni, pianificati: p, esami });
  assert.deepEqual(g.avvisi.map((a) => a.tipo), ['senza-spazio']);
  assert.equal(g.avvisi[0].titolo, '2 h 30 non entrano nella giornata');
  assert.equal(g.frase, '3 lezioni e 5 h di studio.');
});

test('giornata: giorno libero, tirocinio e blocchi di altri giorni', () => {
  const g = giornata({ oggi: '2026-11-26', occupazioni: [], pianificati, esami });
  assert.equal(g.frase, 'Nessuna lezione e nessuno studio in programma.');
  assert.deepEqual(g.avvisi, []);
  const t = giornata({ oggi: '2026-11-26', occupazioni: [{ data: '2026-11-26', daMin: h(8), aMin: h(13), tipo: 'tirocinio', titolo: 'Cardiologia' }], pianificati: [{ esameId: 'ana', data: '2026-11-26', minuti: 60, tipo: 'studio' }], esami });
  assert.equal(t.frase, 'Tirocinio in Cardiologia e 1 h di studio.');
});

test('giornata: un’ora d’inizio spostata restringe lo spazio di oggi', () => {
  const p = [{ esameId: 'ana', data: '2026-11-26', minuti: 120, tipo: 'studio' }];
  const g = giornata({ oggi: '2026-11-26', occupazioni: [], pianificati: p, esami, opzioni: { perGiorno: { '2026-11-26': { inizioMin: h(21) } } } });
  assert.equal(g.avvisi[0].titolo, '1 h non entra nella giornata');
});

import { minutiFatti } from '../src/core/oggi.js';
test('minutiFatti: blocco intero più le sue sessioni, niente degli altri blocchi', () => {
  const b = 'ana|2026-11-26|studio';
  const fatti = { [`${b}#0`]: { minuti: 90 }, [`${b}#2`]: { minuti: 40 }, 'ana|2026-11-27|studio#0': { minuti: 60 }, [b + 'x']: { minuti: 5 } };
  assert.equal(minutiFatti(fatti, b), 130);
  assert.equal(minutiFatti({ [b]: { minuti: 240 } }, b), 240);
  assert.equal(minutiFatti({}, b), 0);
});
