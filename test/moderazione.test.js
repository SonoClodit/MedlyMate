import { test } from 'node:test';
import assert from 'node:assert/strict';
import { moderaNome, normalizza } from '../src/core/moderazione.js';

// I nomi che gli altri vedono (nome utente, nome dell'ospedale) passano da qui, nell'app e nel database.

test('normalizza: minuscole, senza accenti, numeri e simboli al posto delle lettere, lettere ripetute', () => {
  assert.equal(normalizza('Città'), 'citta');
  assert.equal(normalizza('C4ZZ0'), 'cazzo');
  assert.equal(normalizza('m3rd@'), 'merda');
  assert.equal(normalizza('$tr0nz0'), 'stronzo');
  assert.equal(normalizza('cazzzzzo'), 'cazzo');
});

test('nomi normali passano, ripuliti dagli spazi in più', () => {
  assert.deepEqual(moderaNome('  Ospedale  San Giusto ', 'ospedale'), { ok: true, errore: null, nome: 'Ospedale San Giusto' });
  for (const n of ['Montenegro', 'Policlinico Sussex', 'Calcolo Renale', 'Clinica Cocchi', 'Sant’Anna', 'Ospedale Peacock']) {
    assert.equal(moderaNome(n, 'ospedale').ok, true, n);
  }
  assert.equal(moderaNome('giulia.rossi_98', 'utente').ok, true);
});

test('parolacce, bestemmie e insulti, anche camuffati, non passano', () => {
  for (const n of ['Ospedale del Cazzo', 'C4zz0 Hospital', 'M3RDA', 'Porco Dio', 'porcod1o', 'Vaffanculo', 'Stronzo Clinic', 'fuck this', 'sh1t', 'Minchia', 'P*ttana', 'Dio cane', 'Ricchione']) {
    const r = moderaNome(n, 'ospedale');
    assert.equal(r.ok, false, n);
    assert.equal(r.errore, 'Questo nome non va bene: scegline un altro');
  }
  assert.equal(moderaNome('cazzone99', 'utente').ok, false);
  assert.equal(moderaNome('negro', 'utente').ok, false, 'parola intera vietata');
});

test('nome utente: 3–20 caratteri, lettere, numeri, punto e trattino basso, inizia con una lettera, niente nomi riservati', () => {
  assert.equal(moderaNome('ab', 'utente').errore, 'Da 3 a 20 caratteri');
  assert.equal(moderaNome('a'.repeat(21), 'utente').errore, 'Da 3 a 20 caratteri');
  assert.equal(moderaNome('giulia rossi', 'utente').errore, 'Solo lettere, numeri, punto e trattino basso, senza spazi');
  assert.equal(moderaNome('9giulia', 'utente').errore, 'Deve iniziare con una lettera');
  assert.equal(moderaNome('Admin', 'utente').errore, 'Questo nome è riservato');
  assert.equal(moderaNome('medlymate_staff', 'utente').errore, 'Questo nome è riservato');
  assert.deepEqual(moderaNome('Giulia.R', 'utente'), { ok: true, errore: null, nome: 'giulia.r' }, 'il nome utente si salva in minuscolo');
});

test('nome dell’ospedale: 2–40 caratteri, niente link, email o numeri di telefono', () => {
  assert.equal(moderaNome('A', 'ospedale').errore, 'Da 2 a 40 caratteri');
  assert.equal(moderaNome('x'.repeat(41), 'ospedale').errore, 'Da 2 a 40 caratteri');
  assert.equal(moderaNome('www.sito.com', 'ospedale').errore, 'Niente link, email o numeri di telefono');
  assert.equal(moderaNome('scrivimi a me@mail.it', 'ospedale').errore, 'Niente link, email o numeri di telefono');
  assert.equal(moderaNome('Chiama 3331234567', 'ospedale').errore, 'Niente link, email o numeri di telefono');
  assert.equal(moderaNome('Ospedale <b>', 'ospedale').errore, 'Usa lettere, numeri, spazi e la punteggiatura semplice');
});

test('il database usa gli stessi elenchi dell’app', async () => {
  const { readFile } = await import('node:fs/promises');
  const { VIETATE_OVUNQUE, VIETATE_INTERE } = await import('../src/core/moderazione.js');
  const sql = await readFile(new URL('../supabase/gioco.sql', import.meta.url), 'utf8');
  const elenco = (segno) => [...sql.split(`-- ${segno}`)[1].split(']')[0].matchAll(/'([^']+)'/g)].map((m) => m[1]);
  assert.deepEqual(elenco('VIETATE_OVUNQUE'), VIETATE_OVUNQUE);
  assert.deepEqual(elenco('VIETATE_INTERE'), VIETATE_INTERE);
});

test('censura: le parole che non passano diventano iniziale e asterischi, il resto resta', async () => {
  const { censura } = await import('../src/core/moderazione.js');
  assert.equal(censura('Ospedale del Cazzo'), 'Ospedale del C***o');
  assert.equal(censura('C4zz0 Hospital'), 'C***0 Hospital');
  assert.equal(censura('Porco Dio'), 'P***o D*o', 'bestemmia in due parole: si censurano tutte e due');
  assert.equal(censura('Ospedale San Giusto'), 'Ospedale San Giusto');
  assert.equal(censura('Montenegro'), 'Montenegro');
  assert.equal(censura('vaffanculo a tutti'), 'v********o a tutti');
  assert.equal(censura(''), '');
});
