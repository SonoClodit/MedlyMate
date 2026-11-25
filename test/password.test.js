import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sha1Hex, pezziHash, trovataNelleFughe, MESSAGGIO_RUBATA } from '../src/core/password.js';

// Controllo gratuito delle password rubate (Have I Been Pwned, k-anonimato): esce solo l'inizio dell'impronta
// SHA-1, mai la password; la protezione di Supabase richiederebbe il piano a pagamento.

test('sha1Hex: impronta SHA-1 in esadecimale maiuscolo', async () => {
  assert.equal(await sha1Hex('password'), '5BAA61E4C9B93F3F0682250B6CF8331B7EE68FD8');
  assert.equal(await sha1Hex('Città'), (await sha1Hex('Città')).toUpperCase());
});

test('pezziHash: i primi 5 caratteri vanno al servizio, il resto resta sul dispositivo', () => {
  assert.deepEqual(pezziHash('5BAA61E4C9B93F3F0682250B6CF8331B7EE68FD8'), { prefisso: '5BAA6', resto: '1E4C9B93F3F0682250B6CF8331B7EE68FD8' });
});

test('trovataNelleFughe: legge la risposta del servizio (resto:conteggio per riga)', () => {
  const risposta = '0018A45C4D1DEF81644B54AB7F969B88D65:1\r\n1E4C9B93F3F0682250B6CF8331B7EE68FD8:10434004\r\n011053FD0102E94D6AE2F8B83D76FAF94F6:0';
  assert.equal(trovataNelleFughe(risposta, '1E4C9B93F3F0682250B6CF8331B7EE68FD8'), true);
  assert.equal(trovataNelleFughe(risposta, 'FFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF'), false);
  assert.equal(trovataNelleFughe(risposta, '011053FD0102E94D6AE2F8B83D76FAF94F6'), false, 'le righe di riempimento con 0 non contano');
  assert.equal(trovataNelleFughe('', '1E4C9B93F3F0682250B6CF8331B7EE68FD8'), false);
});

test('il messaggio spiega cosa fare', () => {
  assert.match(MESSAGGIO_RUBATA, /password/);
});

test('passwordRubata: al servizio arriva solo il prefisso; senza rete non blocca', async () => {
  const { passwordRubata } = await import('../src/core/password.js');
  const chiesti = [];
  const finto = async (p) => { chiesti.push(p); return '1E4C9B93F3F0682250B6CF8331B7EE68FD8:3'; };
  assert.equal(await passwordRubata('password', finto), true);
  assert.deepEqual(chiesti, ['5BAA6']);
  assert.equal(await passwordRubata('una frase lunga e mia', finto), false);
  assert.equal(await passwordRubata('password', async () => { throw new Error('offline'); }), null);
});
