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
