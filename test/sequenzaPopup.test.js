import { test } from 'node:test';
import assert from 'node:assert/strict';
import { prossimoFoglio, fogliSospesi } from '../src/core/sequenzaPopup.js';

const G = '2026-12-22';
const nuovo = { modalita: 'browser', notificheAttive: false, notifichePossibili: true, homeGia: false, notificheGia: false, checkinVisto: null, checkinFattoOggi: false, giorno: G };

test('primo accesso dal web: Home, notifiche, check-in, poi nulla', () => {
  assert.equal(prossimoFoglio(nuovo), 'home');
  assert.equal(prossimoFoglio({ ...nuovo, homeGia: true }), 'notifiche');
  assert.equal(prossimoFoglio({ ...nuovo, homeGia: true, notificheGia: true }), 'checkin');
  assert.equal(prossimoFoglio({ ...nuovo, homeGia: true, notificheGia: true, checkinVisto: G }), null);
});

test('iPhone o iPad dal browser: le notifiche non si possono attivare, quindi Home e poi check-in', () => {
  const s = { ...nuovo, notifichePossibili: false };
  assert.equal(prossimoFoglio(s), 'home');
  assert.equal(prossimoFoglio({ ...s, homeGia: true }), 'checkin');
});

test('primo accesso dall’app installata: notifiche se non attive, poi check-in', () => {
  const s = { ...nuovo, modalita: 'app' };
  assert.equal(prossimoFoglio(s), 'notifiche');
  assert.equal(prossimoFoglio({ ...s, notificheAttive: true }), 'checkin');
  assert.equal(prossimoFoglio({ ...s, notificheGia: true }), 'checkin');
});

test('secondo giorno: la sequenza non si ripete', () => {
  assert.equal(prossimoFoglio({ ...nuovo, checkinVisto: G, giorno: '2026-12-23' }), null);
});

test('check-in già fatto oggi: niente', () => {
  assert.equal(prossimoFoglio({ ...nuovo, checkinFattoOggi: true }), null);
});

test('gli altri fogli automatici aspettano: durante la sequenza e per il resto di quel giorno', () => {
  assert.equal(fogliSospesi(nuovo), true);
  assert.equal(fogliSospesi({ ...nuovo, checkinVisto: G }), true);
  assert.equal(fogliSospesi({ ...nuovo, checkinVisto: G, giorno: '2026-12-23' }), false);
});

import { statoIniziale } from '../src/core/sequenzaPopup.js';

test('chi usava già l\'app prima dell\'aggiornamento non vede il check-in', () => {
  const r = statoIniziale({ salvato: {}, primaVersione: false, configurato: true });
  assert.equal(r.checkin, 'gia-visto');
  assert.equal(prossimoFoglio({ ...nuovo, homeGia: true, notificheGia: true, checkinVisto: r.checkin }), null);
});

test('nuovo dispositivo: il check-in resta da mostrare dopo la configurazione', () => {
  assert.deepEqual(statoIniziale({ salvato: {}, primaVersione: false, configurato: false }), {});
});

test('dopo la prima versione lo stato salvato non cambia', () => {
  assert.deepEqual(statoIniziale({ salvato: { home: true }, primaVersione: true, configurato: true }), { home: true });
});
