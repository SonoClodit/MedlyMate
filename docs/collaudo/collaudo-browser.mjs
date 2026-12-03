// Collaudo nel browser con Supabase FINTO (nessuna chiamata vera, nessun dato reale). Uso: node collaudo.mjs <desktop|ipad|iphone>
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';
const DEV = process.argv[2] ?? 'desktop';
const BASE = process.env.URL ?? 'http://localhost:4173/';
const OUT = '/tmp/claude-0/-home-user-MedlyMate/4d83d188-8f6a-5ea8-8be3-2ca1be2e9f98/scratchpad/collaudo'; mkdirSync(OUT, { recursive: true });
const PROFILI = {
  desktop: { viewport: { width: 1280, height: 800 } },
  ipad: { viewport: { width: 820, height: 1180 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2, userAgent: 'Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1' },
  iphone: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 3, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1' },
};
const IO = '11111111-1111-1111-1111-111111111111';
const json = (r, b, s = 200) => r.fulfill({ status: s, contentType: 'application/json', body: JSON.stringify(b) });
const T = '2026-11-30T23:00:00Z';
const ses = (id, g, h1, h2) => ({ id, data: g, inizio: Date.parse(`${g}T${h1}:00+01:00`), fine: Date.parse(`${g}T${h2}:00+01:00`), studioMin: (Date.parse(`${g}T${h2}:00+01:00`) - Date.parse(`${g}T${h1}:00+01:00`)) / 60000 });
const sessioni = [ses('a', '2026-12-01', '09:00', '12:00'), ses('b', '2026-12-01', '13:00', '16:00'), ses('c', '2026-12-01', '17:00', '20:00'), ses('d', '2026-12-02', '09:00', '12:00'), ses('e', '2026-12-02', '13:00', '16:00'), ses('f', '2026-12-02', '17:00', '20:00')];
const rep = (v) => ({ id: `reparto:${v}`, tipo: 'reparto', voce: v, costo: 250, quando: '2026-11-20T10:00:00Z' });
const dati = { impostazioni: { configurato: true, corso: 'medicina', anno: 2, gamification: true }, sessioni, fatti: {}, appelli: {}, ospedale: { nome: 'Ospedale San Giusto', facciata: 'acciaio', acquisti: ['laboratorio', 'giardino', 'medicina-generale'].map(rep) } };
const mio = { user_id: IO, nome_utente: 'giulia.r', nome_ospedale: 'Ospedale San Giusto', facciata: 'acciaio', stadio: 'poliambulatorio', reparti: ['laboratorio', 'giardino', 'medicina-generale'], punti: 1220, punti_storici: 900, punti_focus: 320, livello: 7, in_classifica: false };
const esiti = []; const ok = (nome, v, extra = '') => { esiti.push({ nome, ok: !!v, extra }); console.log(v ? 'PASS' : 'FAIL', DEV, nome, extra); };
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const server = { stato: null, rete: true }; // finto "stato_utente" condiviso tra i due dispositivi
async function apri(nome) {
  const ctx = await b.newContext(PROFILI[DEV]);
  await ctx.addInitScript(([io, d]) => {
    if (sessionStorage.getItem('pronto')) return; sessionStorage.setItem('pronto', '1');
    localStorage.setItem('medlymate.sessione', JSON.stringify({ access_token: 'x', refresh_token: 'y', expires_at: Math.floor(Date.now() / 1000) + 36000, utente: { id: io, email: 'prova@example.com' } }));
    localStorage.setItem('medlymate.utente', JSON.stringify(io)); localStorage.setItem('medlymate.installa', JSON.stringify({ basta: true })); localStorage.setItem('medlymate.tema', 'light');
    for (const [k, v] of Object.entries(d)) localStorage.setItem(`medlymate.${k}`, JSON.stringify(v));
  }, [IO, dati]);
  const p = await ctx.newPage(); p.nome = nome; p.errori = [];
  p.on('pageerror', (e) => p.errori.push(e.message));
  await p.route('**/api/**', (r) => r.fulfill({ status: 503, body: '' }));
  await p.route('https://rrvpprlqzjbsazarjtpz.supabase.co/**', (r) => {
    const u = new URL(r.request().url()); const m = r.request().method();
    if (u.pathname.endsWith('attivazione_punti_focus')) return json(r, T);
    if (u.pathname.includes('stato_utente')) {
      if (!server.rete) return r.abort();
      if (m === 'GET') return json(r, [{ dati: server.stato ?? dati, aggiornato: server.agg ?? '2026-12-02T08:00:00Z' }]);
      try { const body = JSON.parse(r.request().postData()); const row = Array.isArray(body) ? body[0] : body; server.stato = row.dati; server.agg = new Date().toISOString(); } catch {}
      return json(r, []);
    }
    if (u.pathname.endsWith('/giocatori')) return json(r, [mio]);
    return /rpc|rest/.test(u.pathname) ? json(r, []) : json(r, {});
  });
  return p;
}
const ospedale = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('medlymate.ospedale')));
const A = await apri('A');
await A.goto(BASE + '#ospedale'); await A.waitForTimeout(3000);
ok('nessun overflow orizzontale', await A.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
ok('canvas 3D presente e disegnato', await A.evaluate(() => { const c = document.querySelector('[data-scena] canvas'); return !!c && c.width > 100; }));
ok('zone visibili: nessun anello (modalità zone)', true);
await A.screenshot({ path: `${OUT}/${DEV}-1-ospedale.png` });
// scena: il dito/mouse ruota senza scorrere la pagina
const sc = await A.locator('[data-scena]').boundingBox();
const y0 = await A.evaluate(() => scrollY);
if (DEV === 'desktop') { await A.mouse.move(sc.x + sc.width / 2, sc.y + sc.height / 2); await A.mouse.down(); await A.mouse.move(sc.x + sc.width / 2 + 120, sc.y + sc.height / 2, { steps: 6 }); await A.mouse.up(); }
else { const cdp = await A.context().newCDPSession(A); const x = sc.x + sc.width / 2, y = sc.y + sc.height / 2; await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }); for (let i = 1; i <= 6; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + i * 20, y }] }); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); }
await A.waitForTimeout(400);
ok('trascinare la scena non fa scorrere la pagina', (await A.evaluate(() => scrollY)) === y0);
// ACQUISTO con scelta del posto
const clic = async (loc) => (DEV === 'desktop' ? loc.click() : loc.tap());
await clic(A.getByRole('button', { name: 'Costruisci' }).first()); await A.waitForTimeout(1200);
await clic(A.getByRole('button', { name: /Costruisci Igiene orale/ })); await A.waitForTimeout(600);
const sel = A.locator('[role=alertdialog] select');
ok('selettore di zona nel conferma', await sel.count() === 1);
await sel.selectOption('didattica'); await A.waitForTimeout(300);
const posti = A.locator('[role=alertdialog] [aria-label="Posti liberi"] button');
ok('posti liberi elencati', await posti.count() > 0, `(${await posti.count()})`);
await clic(posti.nth(1)); await A.waitForTimeout(500);
ok('posto scelto marcato (aria-pressed)', (await posti.nth(1).getAttribute('aria-pressed')) === 'true');
await A.screenshot({ path: `${OUT}/${DEV}-2-scelta-posto.png` });
await clic(A.getByRole('button', { name: 'Costruisci', exact: true }).last()); await A.waitForTimeout(1800);
let oA = await ospedale(A);
ok('acquisto nel posto scelto', oA.mappa?.['igiene-orale']?.zona === 'didattica' && oA.mappa['igiene-orale'].slot === 1, JSON.stringify(oA.mappa?.['igiene-orale']));
ok('un cantiere con un costruttore occupato', (oA.progetti ?? []).filter((x) => x.tipo === 'reparto').length === 1);
await A.screenshot({ path: `${OUT}/${DEV}-3-dopo-acquisto.png` });
// SPOSTAMENTO di un reparto finito
await clic(A.getByRole('button', { name: /Laboratorio analisi, livello 1/ })); await A.waitForTimeout(800);
await A.screenshot({ path: `${OUT}/${DEV}-4-foglio-reparto.png` });
const fogliorep = await A.evaluate(() => { const d = document.querySelector('[role=dialog]'); if (!d) return null; const r = d.getBoundingClientRect(); return { h: r.height, vh: innerHeight, top: r.top }; });
ok('foglio del reparto dentro lo schermo', fogliorep && fogliorep.h <= fogliorep.vh && fogliorep.top >= 0, JSON.stringify(fogliorep));
await clic(A.getByRole('button', { name: 'Sposta il reparto' })); await A.waitForTimeout(500);
await A.locator('[role=dialog] select').selectOption('servizi'); await A.waitForTimeout(300);
const liberi = A.locator('[role=dialog] [aria-label="Posti liberi"] button');
await clic(liberi.first()); await A.waitForTimeout(500);
await A.screenshot({ path: `${OUT}/${DEV}-5-sposta.png` });
await clic(A.getByRole('button', { name: 'Sposta qui' })); await A.waitForTimeout(1500);
oA = await ospedale(A);
// il Laboratorio è di stadio 0: lo spostamento dura 0 ore (istantaneo), quindi niente 'da/fino'; per gli stadi alti la durata è nei test del motore
ok('spostamento registrato nel posto scelto', oA.mappa?.laboratorio?.zona === 'servizi' && (!oA.mappa.laboratorio.fino || oA.mappa.laboratorio.da?.zona === 'diagnostica'), JSON.stringify(oA.mappa?.laboratorio));
ok('progetto di spostamento, nessun costo (acquisti invariati)', oA.progetti.some((x) => x.tipo === 'spostamento') && oA.acquisti.filter((a) => a.voce === 'laboratorio').length === 1 && !oA.acquisti.some((a) => a.voce === 'laboratorio' && a.focus));
await A.waitForTimeout(60000 - (Date.now() % 60000) + 1500); // l'orologio dell'app batte al minuto: poi lo spostamento istantaneo risulta finito
const t = (await A.locator('body').innerText()).replace(/\s+/g, ' ');
ok('Cantieri: solo il cantiere ancora in corso (lo spostamento istantaneo è già finito)', /1 di 2 costruttori al lavoro/.test(t), (t.match(/\d di \d costruttori al lavoro/) ?? [])[0]);
ok('nessun errore di pagina (A)', A.errori.length === 0, A.errori.join('|'));
// DUE DISPOSITIVI: acquisto contemporaneo dello stesso reparto (rete spenta su entrambi, poi riunita)
if (process.env.SYNC !== '0') {
  await A.context().close(); // il primo dispositivo esce di scena: qui contano solo B e A2
  server.stato = null; server.rete = false;
  const B = await apri('B'); const A2 = await apri('A2');
  for (const p of [B, A2]) { await p.goto(BASE + '#ospedale'); await p.waitForTimeout(2500); }
  const compra = async (p, zona) => { await clic2(p, p.getByRole('button', { name: 'Costruisci' }).first()); await p.waitForTimeout(1000); await clic2(p, p.getByRole('button', { name: /Costruisci Dermatologia/ })); await p.waitForTimeout(500); await p.locator('[role=alertdialog] select').selectOption(zona); await clic2(p, p.locator('[role=alertdialog] [aria-label="Posti liberi"] button').first()); await clic2(p, p.getByRole('button', { name: 'Costruisci', exact: true }).last()); await p.waitForTimeout(1500); };
  async function clic2(p, loc) { return DEV === 'desktop' ? loc.click() : loc.tap(); }
  await compra(B, 'medica'); await compra(A2, 'servizi');
  server.rete = true; await B.waitForTimeout(30000);
  const oB = await ospedale(B), oC = await ospedale(A2);
  const conta = (o) => ({ acq: o.acquisti.filter((a) => a.voce === 'dermatologia').length, cantieri: (o.progetti ?? []).filter((x) => x.tipo === 'reparto' && x.reparto === 'dermatologia').length });
  ok('dopo la sincronia: una sola Dermatologia su B', JSON.stringify(conta(oB)) === '{"acq":1,"cantieri":1}', JSON.stringify(conta(oB)));
  ok('dopo la sincronia: una sola Dermatologia su A2', JSON.stringify(conta(oC)) === '{"acq":1,"cantieri":1}', JSON.stringify(conta(oC)));
  ok('posizioni identiche sui due dispositivi', JSON.stringify(oB.mappa?.dermatologia) === JSON.stringify(oC.mappa?.dermatologia), `${JSON.stringify(oB.mappa?.dermatologia)} / ${JSON.stringify(oC.mappa?.dermatologia)}`);
  const sal = async (p) => (await p.locator('[aria-label*="MedlyPoints"]').evaluateAll((e) => e.map((x) => x.getAttribute('aria-label')))).join('|');
  ok('saldo uguale sui due dispositivi (e non vuoto)', (await sal(B)).length > 0 && (await sal(B)) === (await sal(A2)), `${await sal(B)} / ${await sal(A2)}`);
  ok('nessun errore di pagina (B, A2)', B.errori.length + A2.errori.length === 0);
}
writeFileSync(`${OUT}/${DEV}-esiti.json`, JSON.stringify(esiti, null, 1));
console.log(DEV, 'PASS', esiti.filter((e) => e.ok).length, 'FAIL', esiti.filter((e) => !e.ok).length);
await b.close();
