// Motore puro dei MedlyPoints da solo tempo effettivo in Focus (Fase 2, 03/12/2026). Non collegato all'app né al database.
import test from 'node:test';
import assert from 'node:assert/strict';
import { puntiFocus, MINUTI_PER_PUNTO, FOCUS_MINIMO_MIN, TETTO_SESSIONE_MIN, TETTO_GIORNO_MIN } from '../src/core/puntifocus.js';

const MIN = 60000;
const T0 = Date.UTC(2027, 0, 11, 8, 0); // lunedì 11/01/2027 09:00 locale (UTC+1)
const s = (id, inizioMin, studioMin, extra = {}) => ({
  id, data: '2027-01-11', inizio: T0 + inizioMin * MIN, fine: T0 + (inizioMin + (extra.durata ?? studioMin)) * MIN, studioMin, ...extra,
});

test('costanti: 1 punto ogni 3 minuti, minimo 10 minuti, tetti 180 per sessione e 480 al giorno', () => {
  assert.equal(MINUTI_PER_PUNTO, 3); assert.equal(FOCUS_MINIMO_MIN, 10);
  assert.equal(TETTO_SESSIONE_MIN, 180); assert.equal(TETTO_GIORNO_MIN, 480);
});

test('proporzionale ai minuti effettivi', () => {
  assert.equal(puntiFocus([s('a', 0, 60)]).totale, 20);
  assert.equal(puntiFocus([s('a', 0, 59)]).totale, 19);   // 59 / 3 = 19,67
  assert.equal(puntiFocus([s('a', 0, 90)]).totale, 30);
  assert.equal(puntiFocus([s('a', 0, 10)]).totale, 3);
});

test('sotto 10 minuti di studio non dà nulla; spezzare non regala punti', () => {
  assert.equal(puntiFocus([s('a', 0, 9)]).totale, 0);
  assert.equal(puntiFocus([s('a', 0, 9), s('b', 20, 9)]).totale, 0);
  assert.ok(puntiFocus([s('a', 0, 10), s('b', 20, 10)]).totale <= puntiFocus([s('c', 0, 20)]).totale);
});

test('nessun bonus: due sessioni da 45 valgono come una da 90 (a meno dell’arrotondamento), nessun extra per le lunghe', () => {
  const unaLunga = puntiFocus([s('a', 0, 120)]).totale;
  const due = puntiFocus([s('a', 0, 60), s('b', 70, 60)]).totale;
  assert.equal(unaLunga, due);
  assert.equal(puntiFocus([s('a', 0, 90)]).totale, 2 * puntiFocus([s('a', 0, 45)]).totale);
});

test('la pausa non conta: vale lo studio effettivo, anche se la sessione dura di più', () => {
  assert.equal(puntiFocus([s('a', 0, 60, { durata: 90, pausaMin: 30 })]).totale, 20);
});

test('i minuti non possono superare la durata della sessione dai suoi timestamp', () => {
  assert.equal(puntiFocus([s('a', 0, 120, { durata: 60 })]).totale, 20);
});

test('tetto per sessione: oltre 180 minuti non si guadagna più', () => {
  assert.equal(puntiFocus([s('a', 0, 500)]).totale, 60);
});

test('tetto al giorno: oltre 480 minuti effettivi nello stesso giorno non si guadagna più', () => {
  const sess = [s('a', 0, 170), s('b', 180, 170), s('c', 360, 170), s('d', 540, 170)];
  const r = puntiFocus(sess);
  assert.equal(r.minuti, 480);
  assert.equal(r.totale, 160);                    // 480 minuti cumulati / 3
});

test('il tetto del giorno si azzera il giorno dopo', () => {
  const g2 = (id, m) => ({ ...s(id, 0, m), data: '2027-01-12', inizio: T0 + 1440 * MIN, fine: T0 + (1440 + m) * MIN });
  assert.equal(puntiFocus([s('a', 0, 170), s('b', 180, 170), s('c', 360, 170), g2('d', 170)]).minuti, 480 + 170);
});

test('stessa sessione due volte (stesso id, anche da due dispositivi): conta una volta sola', () => {
  const a = s('a', 0, 60);
  assert.equal(puntiFocus([a, { ...a }, { ...a, studioMin: 60 }]).totale, 20);
});

test('sessioni sovrapposte su due dispositivi: i minuti sovrapposti contano una volta', () => {
  const a = s('a', 0, 60), b = s('b', 30, 60);          // 0-60 e 30-90: sovrapposti 30
  const r = puntiFocus([a, b]);
  assert.equal(r.minuti, 90);                            // 60 + (60-30)
  assert.equal(r.totale, 30);
  assert.equal(puntiFocus([b, a]).totale, 30);           // indipendente dall'ordine
});

test('sessione interamente dentro un’altra: nessun punto in più', () => {
  assert.equal(puntiFocus([s('a', 0, 120), s('b', 30, 30)]).totale, 40);
});

test('niente punti prima dell’attivazione T: solo le sessioni con inizio >= T', () => {
  const T = T0 + 100 * MIN;
  const r = puntiFocus([s('a', 0, 60), s('b', 100, 60), s('c', 200, 60)], { da: T });
  assert.equal(r.totale, 40);
  assert.deepEqual(r.sessioni.map((x) => x.id), ['b', 'c']);
});

test('ricalcolo, non incremento: lo stesso insieme dà sempre lo stesso risultato', () => {
  const sess = [s('a', 0, 60), s('b', 100, 45), s('c', 200, 30)];
  assert.deepEqual(puntiFocus(sess), puntiFocus([...sess].reverse()));
  assert.deepEqual(puntiFocus(sess), puntiFocus(sess));
});

test('dati malformati o senza studio non danno punti e non rompono nulla', () => {
  assert.equal(puntiFocus().totale, 0);
  assert.equal(puntiFocus([null, {}, { id: 'x' }, { id: 'y', studioMin: -5, inizio: 1, fine: 2 }, { id: 'z', studioMin: 60 }]).totale, 0);
});

test('lo studio fuori da Focus non entra: il motore legge solo le sessioni Focus', () => {
  const r = puntiFocus([s('a', 0, 60)], { fatti: { 'E|autonomo|1': { minuti: 600, manuale: true, autonomo: true } } });
  assert.equal(r.totale, 20);
});

test('i resti si cumulano: tre sessioni da 11 minuti valgono 11 punti (33 minuti), non 9', () => {
  const r = puntiFocus([s('a', 0, 11), s('b', 30, 11), s('c', 60, 11)]);
  assert.equal(r.minuti, 33); assert.equal(r.totale, 11);
  assert.equal(r.sessioni.reduce((t, x) => t + x.punti, 0), 11);   // i punti per sessione sommano al totale
});
test('la somma dei punti per sessione è sempre uguale al totale, in qualsiasi ordine di arrivo', () => {
  const sess = [s('a', 0, 14), s('b', 30, 25), s('c', 70, 10), s('d', 100, 31), s('e', 150, 17)];
  const r = puntiFocus(sess);
  assert.equal(r.sessioni.reduce((t, x) => t + x.punti, 0), r.totale);
  assert.equal(r.totale, Math.floor((14 + 25 + 10 + 31 + 17) / 3));
  assert.equal(puntiFocus([...sess].reverse()).totale, r.totale);
});
test('sovrapposizione parziale: conta solo il tempo non coperto, in proporzione allo studio', () => {
  // a 0-60 (60 min di studio), b 40-100 (60 min di studio, di cui 20 coperti da a): b vale 40
  const r = puntiFocus([s('a', 0, 60), s('b', 40, 60)]);
  assert.equal(r.minuti, 100); assert.equal(r.totale, 33);
  // con una pausa dentro b: studio 45 su 60 di durata, 20 coperti -> 45 * 40/60 = 30
  assert.equal(puntiFocus([s('a', 0, 60), s('b', 40, 45, { durata: 60 })]).minuti, 90);
});
test('tre dispositivi sovrapposti a catena: ogni minuto di orologio conta una volta', () => {
  const r = puntiFocus([s('a', 0, 60), s('b', 30, 60), s('c', 50, 60)]);   // coprono 0-110
  assert.equal(r.minuti, 110);
});
test('una sessione piccola sovrapposta quasi del tutto non cresce con i residui: il tempo libero decide', () => {
  const r = puntiFocus([s('a', 0, 120), s('b', 10, 20)]);                  // b è dentro a
  assert.equal(r.minuti, 120);
});

test('puntiPrevisti: dai minuti che restano, come una sessione che parte adesso', async () => {
  const { puntiPrevisti } = await import('../src/core/puntifocus.js');
  const adesso = Date.parse('2026-12-10T09:00:00Z');
  assert.equal(puntiPrevisti([], 60, adesso, { da: 0 }), 20);
  assert.equal(puntiPrevisti([], 0, adesso, { da: 0 }), 0);
});
