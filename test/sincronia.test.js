import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scegliStato, serveConfigurazione, passoConfigurazione } from '../src/core/sincronia.js';

const vecchio = '2026-11-24T08:00:00.000Z';
const nuovo = '2026-11-24T10:00:00.000Z';
const dati = (x) => ({ impostazioni: { corso: 'medicina', anno: x } });

test('scegliStato: vince la copia più recente; quella locale più nuova va caricata', () => {
  assert.deepEqual(scegliStato({ locale: { dati: dati(2), aggiornato: nuovo }, remoto: { dati: dati(3), aggiornato: vecchio } }), { usa: 'locale', dati: dati(2), carica: true });
  assert.deepEqual(scegliStato({ locale: { dati: dati(2), aggiornato: vecchio }, remoto: { dati: dati(3), aggiornato: nuovo } }), { usa: 'remoto', dati: dati(3), carica: false });
  assert.deepEqual(scegliStato({ locale: { dati: dati(2), aggiornato: nuovo }, remoto: { dati: dati(2), aggiornato: nuovo } }), { usa: 'remoto', dati: dati(2), carica: false });
});

test('scegliStato: primo accesso da un dispositivo nuovo prende il server; dati locali senza server vengono caricati', () => {
  assert.deepEqual(scegliStato({ locale: { dati: {}, aggiornato: null }, remoto: { dati: dati(3), aggiornato: vecchio } }), { usa: 'remoto', dati: dati(3), carica: false });
  assert.deepEqual(scegliStato({ locale: { dati: dati(2), aggiornato: vecchio }, remoto: null }), { usa: 'locale', dati: dati(2), carica: true });
  assert.deepEqual(scegliStato({ locale: { dati: {}, aggiornato: null }, remoto: null }), { usa: 'nessuno', dati: {}, carica: false });
});

test('scegliStato: i dati locali di un altro utente non vengono mai usati né caricati', () => {
  assert.deepEqual(scegliStato({ locale: { dati: dati(2), aggiornato: nuovo, utente: 'altro' }, remoto: null, utente: 'io' }), { usa: 'nessuno', dati: {}, carica: false });
  assert.deepEqual(scegliStato({ locale: { dati: dati(2), aggiornato: nuovo, utente: 'altro' }, remoto: { dati: dati(3), aggiornato: vecchio }, utente: 'io' }), { usa: 'remoto', dati: dati(3), carica: false });
  // dati locali di prima del login (senza utente): sono dello studente che sta entrando
  assert.deepEqual(scegliStato({ locale: { dati: dati(2), aggiornato: nuovo, utente: null }, remoto: null, utente: 'io' }), { usa: 'locale', dati: dati(2), carica: true });
});

test('configurazione iniziale: serve finché non è completata, e riprende dal passo giusto', () => {
  assert.equal(serveConfigurazione(undefined), true);
  assert.equal(serveConfigurazione({ corso: 'medicina', anno: 2 }), true);
  assert.equal(serveConfigurazione({ configurato: true }), false);
  assert.equal(passoConfigurazione({}), 'corso');
  assert.equal(passoConfigurazione({ corso: 'medicina', anno: 2, passo: 'lezioni' }), 'lezioni');
  assert.equal(passoConfigurazione({ corso: 'medicina', anno: 2, passo: 'boh' }), 'corso');
});

import { unisciStati } from '../src/core/sincronia.js';

const fatto = (min) => ({ esameId: 'IMMUNOLOGIA', minuti: min, data: '2026-11-25' });

test('unisciStati: la spunta fatta su un dispositivo arriva all’altro', () => {
  const base = { fatti: {} };
  const iphone = { fatti: { a: fatto(60) } };
  const ipad = { fatti: {} };
  assert.deepEqual(unisciStati(base, ipad, iphone), { fatti: { a: fatto(60) } });
});

test('unisciStati: modifiche diverse sui due dispositivi si tengono entrambe', () => {
  const base = { fatti: { a: fatto(60) }, impostazioni: { anno: 2, oreStudio: { 1: 3, 2: 3 } } };
  const locale = { fatti: { a: fatto(60), b: fatto(30) }, impostazioni: { anno: 2, oreStudio: { 1: 4, 2: 3 } } };
  const remoto = { fatti: { a: fatto(60), c: fatto(45) }, impostazioni: { anno: 2, oreStudio: { 1: 3, 2: 5 } } };
  assert.deepEqual(unisciStati(base, locale, remoto), {
    fatti: { a: fatto(60), b: fatto(30), c: fatto(45) },
    impostazioni: { anno: 2, oreStudio: { 1: 4, 2: 5 } },
  });
});

test('unisciStati: una spunta tolta su un dispositivo resta tolta', () => {
  const base = { fatti: { a: fatto(60), b: fatto(30) } };
  const locale = { fatti: { a: fatto(60), b: fatto(30) } };
  const remoto = { fatti: { a: fatto(60) } };
  assert.deepEqual(unisciStati(base, locale, remoto), { fatti: { a: fatto(60) } });
  assert.deepEqual(unisciStati(base, remoto, locale), { fatti: { a: fatto(60) } });
});

test('unisciStati: se la stessa cosa cambia su entrambi vince il dispositivo in uso', () => {
  const base = { impostazioni: { anno: 2 } };
  assert.deepEqual(unisciStati(base, { impostazioni: { anno: 3 } }, { impostazioni: { anno: 4 } }), { impostazioni: { anno: 3 } });
});

test('unisciStati: le sessioni Focus si uniscono per id', () => {
  const base = { sessioni: [{ id: 'x', fine: 1 }] };
  const r = unisciStati(base, { sessioni: [{ id: 'x', fine: 1 }, { id: 'iphone', fine: 3 }] }, { sessioni: [{ id: 'x', fine: 1 }, { id: 'ipad', fine: 2 }] });
  assert.deepEqual(r.sessioni.map((s) => s.id), ['x', 'ipad', 'iphone']);
});

test('unisciStati: chiavi che esistono solo da una parte, liste e valori semplici', () => {
  assert.deepEqual(unisciStati({}, { moduli: { '2': {} } }, {}), { moduli: { '2': {} } });
  assert.deepEqual(unisciStati({}, {}, { appelli: { x: { appelli: ['2027-01-15'], scelto: '2027-01-15' } } }), { appelli: { x: { appelli: ['2027-01-15'], scelto: '2027-01-15' } } });
  const base = { pianoGiorno: { data: '2026-11-25', blocchi: [1] } };
  assert.deepEqual(unisciStati(base, { pianoGiorno: { data: '2026-11-25', blocchi: [1, 2] } }, { pianoGiorno: { data: '2026-11-25', blocchi: [3] } }).pianoGiorno.blocchi, [1, 2]);
});

// Un dato che il server non ha (riga assente o vuota) non è una cancellazione: il dispositivo lo conserva.
test('unisciStati: il server senza un dato non cancella quello che il dispositivo ha già', () => {
  const impostazioni = { corso: 'medicina', anno: 2 };
  const base = { impostazioni, pianoGiorno: { x: 1 } };
  const locale = { impostazioni, pianoGiorno: { x: 1 }, fatti: { 'A|focus|s|m0': { esameId: 'A', minuti: 5, data: '2026-12-22' } } };
  const r = unisciStati(base, locale, {});
  assert.deepEqual(r.impostazioni, impostazioni);
  assert.deepEqual(r.pianoGiorno, { x: 1 });
  assert.deepEqual(r.fatti, locale.fatti);
});

test('unisciStati: una modifica fatta su un altro dispositivo arriva comunque', () => {
  const base = { impostazioni: { anno: 1 } };
  const locale = { impostazioni: { anno: 1 } };
  const remoto = { impostazioni: { anno: 2 } };
  assert.deepEqual(unisciStati(base, locale, remoto).impostazioni, { anno: 2 });
});

// Il setup: corso, esami (saltabile), lezioni, ore, ospedale. Il passo esami viene dopo il corso.
test('setup: il passo esami viene dopo il corso e prima delle lezioni', async () => {
  const { PASSI, passoConfigurazione } = await import('../src/core/sincronia.js');
  assert.deepEqual(PASSI, ['corso', 'esami', 'lezioni', 'ore', 'ospedale']);
  assert.equal(passoConfigurazione({ passo: 'esami' }), 'esami');
  assert.equal(passoConfigurazione({ passo: 'passo-che-non-esiste' }), 'corso');
});
