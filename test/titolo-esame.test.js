import test from 'node:test';
import assert from 'node:assert/strict';
import { dividiTitolo } from '../src/core/testi.js';

test('un nome corto resta intero', () => {
  assert.deepEqual(dividiTitolo('Immunologia'), { titolo: 'Immunologia', sotto: '' });
});
test('il modulo dopo "›" diventa il sottotitolo', () => {
  assert.deepEqual(dividiTitolo('Anatomia › Anatomia umana + Anatomia di superficie'), { titolo: 'Anatomia', sotto: 'Anatomia umana + Anatomia di superficie' });
});
test('moduli uniti con "+": il primo è il titolo, il resto il sottotitolo', () => {
  const r = dividiTitolo('Anatomia umana + Anatomia di superficie e topografica ad interesse medico-chirurgico');
  assert.equal(r.titolo, 'Anatomia umana');
  assert.equal(r.sotto, '+ Anatomia di superficie e topografica ad interesse medico-chirurgico');
});
test('un separatore all\'inizio non spezza il nome', () => {
  assert.deepEqual(dividiTitolo('A + B'), { titolo: 'A + B', sotto: '' });
});
