// Notifiche e popup di Focus: quando scattano. Le pause le decide lo studente; il tempo fuori non è studio finché non risponde.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { avvia, pausa, riprendi, cambiaAttivita, segno, rispondiAssenza, tempi, prossimaTappa, tappaDaProgrammare, tappaRaggiunta, confermaTappa, SOGLIA_ASSENZA_MS } from '../src/core/focus.js';

const MIN = 60_000;
const T0 = Date.parse('2026-12-22T09:00:00Z');
const att = { esameId: 'ana', argomento: 'Studio', bloccoId: 'ana|2026-12-22|studio' };
const obiettivo = () => avvia({ id: 'o', ora: T0, attivita: att, modo: 'programmato', obiettivoMin: 50 });
const cicli = () => avvia({ id: 'c', ora: T0, attivita: att, modo: 'cicli', ciclo: { studioMin: 25, pausaMin: 5 } });
const libero = (a = att) => avvia({ id: 'l', ora: T0, attivita: a, modo: 'libero' });
const vivo = (s, min) => segno(s, T0 + min * MIN); // l'app è rimasta aperta fino a quel momento
const materie = [{ esameId: 'ana', quota: 90, fatto: 30 }, { esameId: 'fis', quota: 40, fatto: 0 }];

test('la domanda «stavi studiando?» parte da 5 minuti di assenza', () => {
  assert.equal(SOGLIA_ASSENZA_MS, 5 * MIN);
});

test('1. obiettivo: popup quando lo studio arriva all’obiettivo, una volta sola', () => {
  assert.equal(tappaRaggiunta(vivo(obiettivo(), 49), T0 + 49 * MIN), null);
  const s = vivo(obiettivo(), 50);
  const t = tappaRaggiunta(s, T0 + 50 * MIN);
  assert.equal(t.tipo, 'obiettivo');
  assert.equal(s.stato, 'attiva');
  assert.equal(tappaRaggiunta(confermaTappa(s, T0 + 50 * MIN, t.chiave), T0 + 51 * MIN), null);
});

test('2. cicli: a fine tratto «è iniziata la pausa», ma la pausa non parte da sola', () => {
  const s = vivo(cicli(), 25);
  const t = tappaRaggiunta(s, T0 + 25 * MIN);
  assert.equal(t.tipo, 'fine-studio');
  assert.equal(t.titolo, 'È iniziata la pausa');
  assert.equal(s.stato, 'attiva');
  assert.equal(tappaRaggiunta(confermaTappa(s, T0 + 25 * MIN, t.chiave), T0 + 26 * MIN), null);
});

test('2. cicli: la pausa messa a mano programma «è il momento di ricominciare»', () => {
  const s = pausa(cicli(), T0 + 26 * MIN);
  const t = prossimaTappa(s, T0 + 27 * MIN);
  assert.equal(t.quando, T0 + 31 * MIN);
  assert.equal(t.titolo, 'È il momento di ricominciare');
});

test('2. cicli: finita la pausa lo dice, senza domande e senza riprendere da sola', () => {
  const s = pausa(vivo(cicli(), 26), T0 + 26 * MIN);
  const t = tappaRaggiunta(s, T0 + 90 * MIN);
  assert.equal(t.tipo, 'fine-pausa');
  assert.equal(t.titolo, 'È finita la pausa');
  assert.equal(s.stato, 'pausa');
  assert.equal(tappaRaggiunta(confermaTappa(s, T0 + 90 * MIN, t.chiave), T0 + 91 * MIN), null);
});

test('2. cicli: il secondo giro avvisa di nuovo', () => {
  let s = pausa(cicli(), T0 + 25 * MIN);
  s = confermaTappa(s, T0 + 31 * MIN, 'fine-pausa|1');
  s = riprendi(s, T0 + 31 * MIN);
  s = vivo(s, 56);
  assert.equal(tappaRaggiunta(s, T0 + 56 * MIN).chiave, 'fine-studio|2');
});

test('3. libero: popup quando la materia raggiunge le ore previste per oggi (contando quelle già registrate)', () => {
  const opz = { materie, nome: () => 'Anatomia' };
  assert.equal(prossimaTappa(libero(), T0 + 10 * MIN, opz).quando, T0 + 60 * MIN);
  assert.equal(tappaRaggiunta(vivo(libero(), 59), T0 + 59 * MIN, opz), null);
  const t = tappaRaggiunta(vivo(libero(), 60), T0 + 60 * MIN, opz);
  assert.equal(t.tipo, 'materia');
  assert.equal(t.testo, 'Hai completato le ore previste per Anatomia oggi. Vuoi continuare a studiare?');
});

test('3. libero: ore di oggi già completate prima di iniziare, nessun avviso', () => {
  const opz = { materie: [{ esameId: 'ana', quota: 90, fatto: 90 }] };
  assert.equal(prossimaTappa(libero(), T0 + MIN, opz), null);
  assert.equal(tappaRaggiunta(vivo(libero(), 30), T0 + 30 * MIN, opz), null);
});

test('3. libero: conta solo lo studio di quella materia', () => {
  const s = cambiaAttivita(libero(), T0 + 20 * MIN, { esameId: 'fis', argomento: 'Studio' });
  assert.equal(prossimaTappa(s, T0 + 25 * MIN, { materie }).quando, T0 + 60 * MIN);
});

test('4. finché non risponde non scatta nulla: il tempo fuori non è studio', () => {
  for (const s of [vivo(obiettivo(), 40), vivo(cicli(), 10), vivo(libero(), 40)]) {
    assert.equal(tappaRaggiunta(s, T0 + 120 * MIN, { materie }), null);
  }
});

test('4. «non ho studiato»: il tempo fuori è pausa e l’avviso non scatta', () => {
  for (const base of [obiettivo(), libero()]) {
    const s = rispondiAssenza(vivo(base, 40), T0 + 120 * MIN, false);
    assert.equal(s.stato, 'pausa');
    assert.deepEqual(tempi(s, T0 + 120 * MIN), { studioMs: 40 * MIN, pausaMs: 80 * MIN, interruzioniMs: 0 });
    assert.equal(tappaRaggiunta(s, T0 + 120 * MIN, { materie }), null);
    assert.equal(tappaDaProgrammare(s, { materie }), null);
  }
});

test('4. «ho studiato»: il tempo conta e compare l’avviso', () => {
  for (const [base, tipo] of [[obiettivo(), 'obiettivo'], [cicli(), 'fine-studio'], [libero(), 'materia']]) {
    const s = rispondiAssenza(vivo(base, 10), T0 + 70 * MIN, true);
    assert.equal(tappaRaggiunta(s, T0 + 70 * MIN, { materie }).tipo, tipo);
  }
});

test('programmazione: l’orario non cambia e non sparisce col passare del tempo', () => {
  assert.equal(tappaDaProgrammare(obiettivo()).quando, T0 + 50 * MIN);
  assert.equal(tappaDaProgrammare(cicli()).quando, T0 + 25 * MIN);
  assert.equal(tappaDaProgrammare(pausa(cicli(), T0 + 26 * MIN)).quando, T0 + 31 * MIN);
  assert.equal(tappaDaProgrammare(libero(), { materie }).quando, T0 + 60 * MIN);
  assert.equal(tappaDaProgrammare(pausa(obiettivo(), T0 + MIN)), null); // in pausa a mano: annullata
  assert.equal(tappaDaProgrammare(null), null);
});
