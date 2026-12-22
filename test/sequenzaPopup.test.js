import { test } from 'node:test';
import assert from 'node:assert/strict';
import { prossimoFoglio, fogliSospesi } from '../src/core/sequenzaPopup.js';

const G = '2026-12-22';
const nuovo = { modalita: 'browser', notificheAttive: false, notifichePossibili: true, homeGia: false, notificheGia: false, checkinVisto: null, checkinFattoOggi: false, giorno: G };

test('primo accesso dal web: Home, poi check-in, poi nulla (niente notifiche dal web)', () => {
  assert.equal(prossimoFoglio(nuovo), 'home');
  assert.equal(prossimoFoglio({ ...nuovo, homeGia: true }), 'checkin');
  assert.equal(prossimoFoglio({ ...nuovo, homeGia: true, checkinVisto: G }), null);
});

test('app installata sulla Home: notifiche se non attive, poi check-in', () => {
  const app = { ...nuovo, modalita: 'app', homeGia: true };
  assert.equal(prossimoFoglio(app), 'notifiche');
  assert.equal(prossimoFoglio({ ...app, notificheGia: true }), 'checkin');
  assert.equal(prossimoFoglio({ ...app, notificheAttive: true }), 'checkin');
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

test('secondo giorno: il check-in torna al primo accesso della giornata', () => {
  assert.equal(prossimoFoglio({ ...nuovo, homeGia: true, notificheGia: true, checkinVisto: G, giorno: '2026-12-23' }), 'checkin');
});

test('check-in già fatto oggi: niente', () => {
  assert.equal(prossimoFoglio({ ...nuovo, checkinFattoOggi: true }), null);
});

test('gli altri fogli automatici aspettano: durante la sequenza e per il resto di quel giorno', () => {
  assert.equal(fogliSospesi(nuovo), true);
  assert.equal(fogliSospesi({ ...nuovo, checkinVisto: G, checkinFattoOggi: true }), true);
  assert.equal(fogliSospesi({ ...nuovo, homeGia: true, notificheGia: true, checkinVisto: G, giorno: '2026-12-23' }), true);
  assert.equal(fogliSospesi({ ...nuovo, homeGia: true, notificheGia: true, checkinVisto: G, checkinFattoOggi: true, giorno: '2026-12-23' }), false);
});

test('il check-in torna al primo accesso di ogni giornata', () => {
  assert.equal(prossimoFoglio({ ...nuovo, homeGia: true, notificheGia: true, checkinVisto: '2026-12-21' }), 'checkin');
  assert.equal(prossimoFoglio({ ...nuovo, homeGia: true, notificheGia: true, checkinVisto: G }), null);
});
