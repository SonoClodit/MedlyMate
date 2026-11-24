import { test } from 'node:test';
import assert from 'node:assert/strict';
import { messaggioErrore, tokenDaHash, validaCredenziali, scadeTra } from '../src/core/account.js';

test('validaCredenziali: email e password, più severa quando si crea l’account', () => {
  assert.equal(validaCredenziali({ email: 'a@b.it', password: 'x', modo: 'accedi' }), null);
  assert.equal(validaCredenziali({ email: 'ab.it', password: 'segretissima', modo: 'accedi' }), 'Controlla l’email: manca qualcosa');
  assert.equal(validaCredenziali({ email: 'a@b.it', password: '', modo: 'accedi' }), 'Scrivi la password');
  assert.equal(validaCredenziali({ email: 'a@b.it', password: 'corta', modo: 'registrati' }), 'La password deve avere almeno 8 caratteri');
  assert.equal(validaCredenziali({ email: 'a@b.it', password: 'abbastanza', modo: 'registrati' }), null);
  assert.equal(validaCredenziali({ email: 'a@b.it', modo: 'recupera' }), null);
});

test('messaggioErrore: risposte di Supabase in italiano', () => {
  assert.equal(messaggioErrore(400, { error_code: 'invalid_credentials', msg: 'Invalid login credentials' }), 'Email o password non corrette');
  assert.equal(messaggioErrore(400, { error: 'invalid_grant', error_description: 'Invalid login credentials' }), 'Email o password non corrette');
  assert.equal(messaggioErrore(400, { error_code: 'email_not_confirmed' }), 'Prima conferma l’email: apri il link che ti abbiamo mandato');
  assert.equal(messaggioErrore(422, { error_code: 'user_already_exists' }), 'Esiste già un account con questa email: accedi');
  assert.equal(messaggioErrore(422, { error_code: 'weak_password' }), 'Password troppo debole: usane una più lunga e meno prevedibile');
  assert.equal(messaggioErrore(429, {}), 'Troppi tentativi in poco tempo: riprova tra qualche minuto');
  assert.equal(messaggioErrore(0, null), 'Nessuna connessione: riprova quando sei online');
  assert.equal(messaggioErrore(500, { msg: 'boh' }), 'Qualcosa non ha funzionato (errore 500): riprova');
});

test('tokenDaHash: legge il link di conferma o di nuova password, ignora gli hash dell’app', () => {
  const h = '#access_token=abc&expires_in=3600&refresh_token=def&token_type=bearer&type=recovery';
  assert.deepEqual(tokenDaHash(h), { access_token: 'abc', refresh_token: 'def', expires_in: 3600, type: 'recovery' });
  assert.equal(tokenDaHash('#oggi'), null);
  assert.equal(tokenDaHash(''), null);
  assert.deepEqual(tokenDaHash('#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid'), { errore: 'Il link è scaduto o è già stato usato: chiedine uno nuovo' });
});

test('scadeTra: il token si rinnova un minuto prima della scadenza', () => {
  assert.equal(scadeTra({ expires_at: 1000 }, 900 * 1000), true);
  assert.equal(scadeTra({ expires_at: 1000 }, 800 * 1000), false);
  assert.equal(scadeTra(null, 0), true);
});
