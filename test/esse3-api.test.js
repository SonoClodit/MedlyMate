import { test } from 'node:test';
import assert from 'node:assert/strict';
import { urlEsse3, leggiEsse3 } from '../api/esse3.js';

test('urlEsse3: solo esse3.units.it e solo le pagine pubbliche degli appelli', () => {
  assert.equal(urlEsse3('/ListaAppelliOfferta.do', 'fac_id=10005&cds_id=10302'), 'https://esse3.units.it/ListaAppelliOfferta.do?fac_id=10005&cds_id=10302');
  assert.equal(urlEsse3('/e3rest/api/calesa-service-v1/appelli', 'cdsId=1'), 'https://esse3.units.it/e3rest/api/calesa-service-v1/appelli?cdsId=1');
  assert.equal(urlEsse3('/ListaAppelliOfferta.do', ''), 'https://esse3.units.it/ListaAppelliOfferta.do');
  assert.throws(() => urlEsse3('/auth/Logon.do', ''), /non permessa/);
  assert.throws(() => urlEsse3('https://altro.it/ListaAppelliOfferta.do', ''), /non permessa/);
  assert.throws(() => urlEsse3('/ListaAppelliOfferta.do/../auth/Logon.do', ''), /non permessa/);
  assert.throws(() => urlEsse3('/ListaAppelliOfferta.do', 'x'.repeat(600)), /troppo lunga/);
});

test('leggiEsse3: errore chiaro se il sito non risponde', async () => {
  await assert.rejects(leggiEsse3('/ListaAppelliOfferta.do', '', async () => ({ ok: false, status: 503 })), /503/);
  assert.equal(await leggiEsse3('/ListaAppelliOfferta.do', '', async () => ({ ok: true, text: async () => '<html>ok</html>' })), '<html>ok</html>');
});
