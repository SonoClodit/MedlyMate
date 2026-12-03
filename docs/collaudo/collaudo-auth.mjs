// Flusso di accesso con Supabase simulato (nessun account vero, nessuna email): errori in italiano, registrazione con
// conferma email, recupero password, link scaduto, nuova password, assenza di rete. Chromium emulato, non Safari.
// Uso: node collaudo-auth.mjs <desktop|ipad|iphone>
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
const DEV = process.argv[2] ?? 'desktop';
const BASE = process.env.URL ?? 'http://localhost:4173/';
const PROFILI = {
  desktop: { viewport: { width: 1280, height: 800 } },
  ipad: { viewport: { width: 820, height: 1180 }, hasTouch: true, isMobile: true, userAgent: 'Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1' },
  iphone: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1' },
};
const tocco = DEV !== 'desktop';
const clic = (l) => (tocco ? l.tap() : l.click());
const esiti = []; const ok = (n, v, x = '') => { esiti.push({ n, ok: !!v }); console.log(v ? 'PASS' : 'FAIL', DEV, n, x); };
const json = (r, b, s = 200) => r.fulfill({ status: s, contentType: 'application/json', body: JSON.stringify(b) });
const b = await chromium.launch();
let comportamento = {};
const chiamate = [];
async function apri(hash = '') {
  const ctx = await b.newContext(PROFILI[DEV]);
  const p = await ctx.newPage(); p.errori = [];
  p.on('pageerror', (e) => p.errori.push(e.message));
  await p.route('**/api/**', (r) => r.fulfill({ status: 503, body: '' }));
  await p.route('https://api.pwnedpasswords.com/**', (r) => r.fulfill({ status: 200, body: '' }));
  await p.route('https://rrvpprlqzjbsazarjtpz.supabase.co/**', (r) => {
    const u = new URL(r.request().url()); const m = r.request().method(); chiamate.push(`${m} ${u.pathname}`);
    const c = comportamento[u.pathname];
    if (c === 'rete') return r.abort();
    if (c) return json(r, c.body, c.status ?? 200);
    if (u.pathname.endsWith('attivazione_punti_focus')) return json(r, null);
    return /rpc|rest/.test(u.pathname) ? json(r, []) : json(r, {});
  });
  await p.goto(BASE + hash); await p.waitForTimeout(2500);
  return p;
}
const campo = (p, e) => p.getByLabel(e, { exact: true });
const compila = async (p, email, pw) => { await campo(p, 'Email').fill(email); if (pw !== undefined && (await campo(p, 'Password').count())) await campo(p, 'Password').fill(pw); };
const testo = (p) => p.locator('main').innerText();

// 1) validazione locale
let p = await apri();
await compila(p, 'non-una-email', 'x'); await clic(p.getByRole('button', { name: 'Accedi', exact: true }).last()); await p.waitForTimeout(500);
ok('email non valida: messaggio in italiano', /Controlla l’email/.test(await testo(p)));
// 2) credenziali sbagliate
comportamento = { '/auth/v1/token': { status: 400, body: { error_code: 'invalid_credentials', msg: 'Invalid login credentials' } } };
await compila(p, 'a@b.it', 'password-sbagliata'); await clic(p.getByRole('button', { name: 'Accedi', exact: true }).last()); await p.waitForTimeout(800);
ok('credenziali errate: "Email o password non corrette"', /Email o password non corrette/.test(await testo(p)));
// 3) email non confermata
comportamento = { '/auth/v1/token': { status: 400, body: { error_code: 'email_not_confirmed', msg: 'Email not confirmed' } } };
await clic(p.getByRole('button', { name: 'Accedi', exact: true }).last()); await p.waitForTimeout(800);
ok('email non confermata: invito a confermare', /conferma l’email/i.test(await testo(p)));
// 4) senza rete
comportamento = { '/auth/v1/token': 'rete' };
await clic(p.getByRole('button', { name: 'Accedi', exact: true }).last()); await p.waitForTimeout(800);
ok('senza rete: messaggio chiaro, nessun crash', /Nessuna connessione/.test(await testo(p)) && p.errori.length === 0);
// 5) registrazione: password corta, poi ok con conferma email
await clic(p.getByRole('button', { name: /Non hai un account/ })); await p.waitForTimeout(300);
await compila(p, 'nuovo@b.it', 'corta'); await clic(p.getByRole('button', { name: /Crea l’account/ })); await p.waitForTimeout(500);
ok('password corta rifiutata prima di chiamare il server', /almeno 8 caratteri/.test(await testo(p)) && !chiamate.some((c) => c.includes('/auth/v1/signup')));
comportamento = { '/auth/v1/signup': { status: 200, body: { id: 'u1', email: 'nuovo@b.it' } } };
await compila(p, 'nuovo@b.it', 'una-password-lunga-9'); await clic(p.getByRole('button', { name: /Crea l’account/ })); await p.waitForTimeout(900);
ok('registrazione: avviso "controlla la tua email" e ritorno su Accedi', /mandato un’email a nuovo@b\.it/.test(await testo(p)) && (await p.getByRole('heading', { name: 'Accedi' }).count()) === 1);
// 6) email già registrata
await clic(p.getByRole('button', { name: /Non hai un account/ })); comportamento = { '/auth/v1/signup': { status: 422, body: { error_code: 'user_already_exists' } } };
await compila(p, 'gia@b.it', 'una-password-lunga-9'); await clic(p.getByRole('button', { name: /Crea l’account/ })); await p.waitForTimeout(800);
ok('email già registrata: invito ad accedere', /Esiste già un account/.test(await testo(p)));
// 7) recupero password: messaggio neutro (non rivela se l'email esiste)
await clic(p.getByRole('button', { name: /Hai già un account/ })); await clic(p.getByRole('button', { name: 'Password dimenticata' })); await p.waitForTimeout(300);
comportamento = { '/auth/v1/recover': { status: 200, body: {} } };
await compila(p, 'chiunque@b.it'); await clic(p.getByRole('button', { name: 'Mandami il link' })); await p.waitForTimeout(800);
ok('recupero: messaggio neutro "Se l’email è registrata…"', /Se l’email è registrata/.test(await testo(p)));
await p.context().close();
// 8) link scaduto
comportamento = {};
p = await apri('#error=access_denied&error_code=otp_expired&error_description=expired');
ok('link scaduto: messaggio in italiano, si resta sull’accesso', /scaduto|già stato usato/.test(await testo(p)) && (await p.getByRole('heading', { name: 'Accedi' }).count()) === 1);
await p.context().close();
// 9) link di recupero valido -> nuova password
comportamento = { '/auth/v1/user': { status: 200, body: { id: '22222222-2222-2222-2222-222222222222', email: 'rec@b.it' } } };
p = await apri('#access_token=tok&refresh_token=ref&expires_in=3600&type=recovery');
ok('link di recupero: si apre "Scegli una nuova password"', (await p.getByRole('heading', { name: 'Scegli una nuova password' }).count()) === 1);
await campo(p, 'Nuova password').fill('corta'); await clic(p.getByRole('button', { name: 'Salva la password' })); await p.waitForTimeout(500);
ok('nuova password corta rifiutata', /almeno 8 caratteri/.test(await testo(p)));
await campo(p, 'Nuova password').fill('una-nuova-password-9'); await clic(p.getByRole('button', { name: 'Salva la password' })); await p.waitForTimeout(2500);
ok('nuova password salvata (PUT /auth/v1/user) e si esce dalla schermata', chiamate.includes('PUT /auth/v1/user') && (await p.getByRole('heading', { name: 'Scegli una nuova password' }).count()) === 0);
ok('il token non resta nell’indirizzo', !/access_token/.test(p.url()));
ok('nessun errore di pagina', p.errori.length === 0, p.errori.join('|'));
await b.close();
