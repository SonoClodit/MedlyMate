import { test } from 'node:test';
import assert from 'node:assert/strict';
import { urlElencoCorsi, leggiCorsi } from '../api/corsi.js';

test('urlElencoCorsi: solo orari.units.it, anno accademico controllato', () => {
  assert.equal(urlElencoCorsi('2026'), 'https://orari.units.it/agendaweb/combo.php?sw=ec_&aa=2026&page=corsi');
  assert.throws(() => urlElencoCorsi('abc'), /anno accademico/);
  assert.throws(() => urlElencoCorsi('1999'), /anno accademico/);
  assert.throws(() => urlElencoCorsi('2026&x=1'), /anno accademico/);
});

test('leggiCorsi: errore se il sito risponde male, testo se va bene', async () => {
  await assert.rejects(leggiCorsi('2026', async () => ({ ok: false, status: 503 })), /503/);
  const t = await leggiCorsi('2026', async (url) => ({ ok: true, text: async () => `ok ${url}` }));
  assert.match(t, /combo\.php/);
});
