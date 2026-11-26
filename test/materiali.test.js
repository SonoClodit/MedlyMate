import { test } from 'node:test';
import assert from 'node:assert/strict';
import { aggiungiLink, aggiungiFile, togliMateriale, materialiDi, controllaFile, nomeFileSicuro, LIMITE_FILE } from '../src/core/materiali.js';

const K = 'medicina|2';

test('aggiungiLink: solo http e https, titolo dal dominio se manca, in ordine di aggiunta', () => {
  let r = aggiungiLink({}, K, 'IMMUNOLOGIA', { url: 'https://moodle2.units.it/course/view.php?id=1' }, 'a1', '2026-11-26');
  assert.equal(r.errore, undefined);
  r = aggiungiLink(r.imp, K, 'IMMUNOLOGIA', { url: 'www.youtube.com/watch?v=x', titolo: '  Lezione 3  ' }, 'a2', '2026-11-27');
  const m = materialiDi(r.imp, K, 'IMMUNOLOGIA');
  assert.deepEqual(m.map((x) => [x.id, x.tipo, x.titolo, x.url]), [
    ['a1', 'link', 'moodle2.units.it', 'https://moodle2.units.it/course/view.php?id=1'],
    ['a2', 'link', 'Lezione 3', 'https://www.youtube.com/watch?v=x'],
  ]);
  assert.ok(aggiungiLink({}, K, 'X', { url: 'javascript:alert(1)' }, 'b', '2026-11-26').errore);
  assert.ok(aggiungiLink({}, K, 'X', { url: '' }, 'b', '2026-11-26').errore);
  assert.ok(aggiungiLink({}, K, 'X', { url: 'https://a.it', titolo: 'x'.repeat(121) }, 'b', '2026-11-26').errore);
});

test('materiali salvati come oggetto per id: due dispositivi si uniscono senza perdere nulla', () => {
  const r = aggiungiLink({}, K, 'X', { url: 'https://a.it' }, 'id1', '2026-11-26');
  assert.equal(typeof r.imp.materiali[K].X, 'object');
  assert.ok(!Array.isArray(r.imp.materiali[K].X));
  assert.equal(r.imp.materiali[K].X.id1.url, 'https://a.it/');
});

test('aggiungiFile e togliMateriale', () => {
  let { imp } = aggiungiFile({}, K, 'X', { titolo: 'Appunti.pdf', percorso: 'u/f1-appunti.pdf', dimensione: 1200, mime: 'application/pdf' }, 'f1', '2026-11-26');
  assert.deepEqual(materialiDi(imp, K, 'X')[0], { id: 'f1', tipo: 'file', titolo: 'Appunti.pdf', percorso: 'u/f1-appunti.pdf', dimensione: 1200, mime: 'application/pdf', aggiunto: '2026-11-26' });
  imp = togliMateriale(imp, K, 'X', 'f1');
  assert.deepEqual(materialiDi(imp, K, 'X'), []);
});

test('controllaFile: massimo 20 MB, niente file vuoti né eseguibili', () => {
  assert.equal(LIMITE_FILE, 20 * 1024 * 1024);
  assert.equal(controllaFile({ name: 'a.pdf', size: 1000 }), null);
  assert.ok(controllaFile({ name: 'a.pdf', size: LIMITE_FILE + 1 }));
  assert.ok(controllaFile({ name: 'a.pdf', size: 0 }));
  assert.ok(controllaFile({ name: 'virus.exe', size: 10 }));
});

test('nomeFileSicuro: niente percorsi, accenti né caratteri strani, estensione conservata', () => {
  assert.equal(nomeFileSicuro('../Àppunti di Immunologia (1).PDF'), 'appunti-di-immunologia-1.pdf');
  assert.equal(nomeFileSicuro('...'), 'file');
});
