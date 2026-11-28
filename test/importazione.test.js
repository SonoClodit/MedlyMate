import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { importaOrari, nomiNoti, serveAggiornare, seguitiValidi } from '../src/core/importazione.js';

const fx = (n) => readFileSync(new URL(`./fixtures/${n}`, import.meta.url), 'utf8');
const piani = JSON.parse(readFileSync(new URL('../src/data/piani.json', import.meta.url), 'utf8'));

test('nomiNoti: esami e moduli del corso e anno, in maiuscolo', () => {
  const n = nomiNoti(piani, 'medicina', 2);
  assert.ok(n.includes('NEUROANATOMIA'));
  assert.ok(n.includes('C.I. FISIOLOGIA'));
  assert.ok(n.includes('FISIOLOGIA'));
  assert.ok(!n.includes('BIOLOGIA'));
});

test('prima importazione: lezioni, insegnamenti, conteggio', () => {
  const r = importaOrari({ testo: fx('orari-settimana.ics'), nomi: nomiNoti(piani, 'medicina', 2) });
  assert.equal(r.lezioni.length, 8);
  assert.equal(r.nuoveViste.length, 8);
  assert.ok(r.lezioni.every((l) => l.stato === 'normale'));
  assert.deepEqual(r.insegnamenti, ['BASI DI ISTOLOGIA E RICHIAMI PATOLOGICI SU VETRINO VIRTUALE', 'FISIOLOGIA', 'NEUROANATOMIA']);
  assert.equal(r.lezioni.find((l) => l.insegnamento === 'FISIOLOGIA').docente, 'CINGOLANI LORENZO ANGELO');
  assert.equal(r.messaggio, '8 lezioni di 3 insegnamenti');
});

test('seconda importazione: una lezione sparita diventa annullata, nulla si perde', () => {
  const prima = importaOrari({ testo: fx('orari-settimana.ics'), nomi: [] });
  const senzaUna = fx('orari-settimana.ics').replace(/BEGIN:VEVENT[\s\S]*?END:VEVENT\r?\n/, '');
  const r = importaOrari({ testo: senzaUna, nomi: [], viste: prima.nuoveViste });
  assert.equal(r.lezioni.length, 8);
  assert.equal(r.lezioni.filter((l) => l.stato === 'annullata').length, 1);
  assert.match(r.messaggio, /1 annullata/);
});

test('file senza lezioni: tiene quelle viste, segnala che non è cambiato nulla', () => {
  const prima = importaOrari({ testo: fx('orari-settimana.ics'), nomi: [] });
  const r = importaOrari({ testo: 'BEGIN:VCALENDAR\nEND:VCALENDAR', nomi: [], viste: prima.nuoveViste });
  assert.equal(r.lezioni.length, 8);
  assert.ok(r.lezioni.every((l) => l.stato === 'normale'));
  assert.equal(r.vuoto, true);
});

test('sospensioni e festività restano a parte', () => {
  const r = importaOrari({ testo: fx('orari-lista-estratto.ics'), nomi: [] });
  assert.equal(r.lezioni.length, 1);
  assert.deepEqual(r.sospensioni.map((s) => s.data), ['2026-11-02', '2026-11-03', '2026-12-08']);
});

test('serveAggiornare: ogni 6 ore, subito se mai importato', () => {
  const ora = Date.parse('2026-11-24T10:00:00Z');
  assert.equal(serveAggiornare(null, ora), true);
  assert.equal(serveAggiornare(ora - 5 * 3600e3, ora), false);
  assert.equal(serveAggiornare(ora - 7 * 3600e3, ora), true);
});

test('seguitiValidi: tiene solo nomi che esistono ancora, null se non resta nulla', () => {
  assert.deepEqual(seguitiValidi(['FISIOLOGIA', 'VECCHIO'], ['FISIOLOGIA', 'NEUROANATOMIA']), ['FISIOLOGIA']);
  assert.equal(seguitiValidi(['VECCHIO'], ['FISIOLOGIA']), null);
  assert.equal(seguitiValidi(null, ['FISIOLOGIA']), null);
});

test('migraSeguiti: dalla lista dei seguiti a quella dei non seguiti, così i corsi nuovi entrano da soli', async () => {
  const { migraSeguiti } = await import('../src/core/importazione.js');
  assert.deepEqual(migraSeguiti({ seguiti: ['FISIOLOGIA'] }, ['FISIOLOGIA', 'IMMUNOLOGIA']), { seguiti: null, nonSeguiti: ['IMMUNOLOGIA'] });
  assert.deepEqual(migraSeguiti({ seguiti: null, nonSeguiti: ['X'] }, ['FISIOLOGIA']), { seguiti: null, nonSeguiti: ['X'] });
  assert.deepEqual(migraSeguiti({}, ['FISIOLOGIA']), { seguiti: null, nonSeguiti: [] });
});
