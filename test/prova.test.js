import test from 'node:test';
import assert from 'node:assert/strict';

// La modalità prova non deve mai accendersi su medlymate.vercel.app né su domini diversi da Vercel/localhost.
async function provaSu(hostname, ricerca = '?prova=hospital') {
  const m = new Map();
  globalThis.localStorage = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
  globalThis.location = { hostname, search: ricerca, href: `https://${hostname}/${ricerca}`, };
  globalThis.history = { replaceState() {} };
  const mod = await import(`../app/src/dati/prova.js?${hostname}${Math.random()}`);
  return mod.provaAttiva();
}

test('prova accesa su una Preview Vercel e in locale', async () => {
  assert.equal(await provaSu('medlymate-git-integrazione-fase-c-alfonsoderosa333-1924.vercel.app'), true);
  assert.equal(await provaSu('localhost'), true);
});
test('prova mai accesa in produzione o su altri domini', async () => {
  assert.equal(await provaSu('medlymate.vercel.app'), false);
  assert.equal(await provaSu('esempio.it'), false);
  assert.equal(await provaSu('medlymate.vercel.app.evil.com'), false);
});
test('senza parametro resta spenta', async () => {
  assert.equal(await provaSu('localhost', ''), false);
});
