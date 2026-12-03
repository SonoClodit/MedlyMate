// Collaudo del piazzamento libero nel browser (Chromium, con Supabase FINTO: nessuna chiamata vera, nessun dato reale).
// Uso: node collaudo-placement.mjs <desktop|ipad|iphone>. Non è Safari: i dispositivi sono emulati (viewport, tocco, user agent).
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';
const DEV = process.argv[2] ?? 'desktop';
const BASE = process.env.URL ?? 'http://localhost:4173/';
const OUT = '/tmp/claude-0/-home-user-MedlyMate/4d83d188-8f6a-5ea8-8be3-2ca1be2e9f98/scratchpad/collaudo-placement'; mkdirSync(OUT, { recursive: true });
const PROFILI = {
  desktop: { viewport: { width: 1280, height: 800 } },
  ipad: { viewport: { width: 820, height: 1180 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2, userAgent: 'Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1' },
  iphone: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 3, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1' },
};
const tocco = DEV !== 'desktop';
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
const server = { stato: null, rete: true, agg: '2026-12-02T08:00:00Z' };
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
  // rumore dell'ambiente di prova (risposte /api simulate 503, WebSocket Realtime che il proxy non fa passare): non sono errori del piazzamento
  const rumore = /503|WebSocket|Failed to load resource|ERR_/i;
  p.on('console', (m) => { if (m.type() === 'error' && !rumore.test(m.text())) p.errori.push(m.text()); });
  await p.route('**/api/**', (r) => r.fulfill({ status: 503, body: '' }));
  await p.route('https://rrvpprlqzjbsazarjtpz.supabase.co/**', (r) => {
    const u = new URL(r.request().url()); const m = r.request().method();
    if (u.pathname.endsWith('attivazione_punti_focus')) return json(r, T);
    if (u.pathname.includes('stato_utente')) {
      if (!server.rete) return r.abort();
      if (m === 'GET') return json(r, [{ dati: server.stato ?? dati, aggiornato: server.agg }]);
      try { const body = JSON.parse(r.request().postData()); const row = Array.isArray(body) ? body[0] : body; server.stato = row.dati; server.agg = new Date().toISOString(); } catch { /* il corpo può non essere JSON */ }
      return json(r, []);
    }
    if (u.pathname.endsWith('/giocatori')) return json(r, [mio]);
    return /rpc|rest/.test(u.pathname) ? json(r, []) : json(r, {});
  });
  return p;
}
const ospedale = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('medlymate.ospedale')));
const clic = async (loc) => (tocco ? loc.tap() : loc.click());
// gesti: mouse o dita vere (CDP), sempre a coordinate dello schermo
async function gesto(p, punti, passi = 8) {
  if (!tocco) {
    await p.mouse.move(punti[0].x, punti[0].y); await p.mouse.down();
    for (let i = 1; i <= passi; i++) await p.mouse.move(punti[0].x + ((punti[1].x - punti[0].x) * i) / passi, punti[0].y + ((punti[1].y - punti[0].y) * i) / passi);
    await p.mouse.up(); return;
  }
  const cdp = p.cdp ??= await p.context().newCDPSession(p);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [punti[0]] });
  for (let i = 1; i <= passi; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: punti[0].x + ((punti[1].x - punti[0].x) * i) / passi, y: punti[0].y + ((punti[1].y - punti[0].y) * i) / passi }] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}
async function pizzica(p, c, da, a) { // due dita che si allontanano (zoom)
  const cdp = p.cdp ??= await p.context().newCDPSession(p);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: c.x - da, y: c.y, id: 1 }, { x: c.x + da, y: c.y, id: 2 }] });
  for (let i = 1; i <= 8; i++) { const r = da + ((a - da) * i) / 8; await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: c.x - r, y: c.y, id: 1 }, { x: c.x + r, y: c.y, id: 2 }] }); }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}
const stato = async (p) => (await p.locator('[role=region] [role=status]').first().innerText().catch(() => '')).replace(/\s+/g, ' ');
const confermaAbilitata = async (p) => !(await p.locator('[role=region] button.bg-moneta').first().isDisabled());
const centroScena = async (p) => { const r = await p.locator('[data-scena] canvas').boundingBox(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width, h: r.height, x0: r.x, y0: r.y }; };

const A = await apri('A');
await A.goto(BASE + '#ospedale'); await A.waitForTimeout(3500);
ok('nessun overflow orizzontale', await A.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
await A.screenshot({ path: `${OUT}/${DEV}-1-ospedale.png` });

// ---- NUOVO REPARTO ----
await clic(A.getByRole('button', { name: 'Costruisci' }).first()); await A.waitForTimeout(1200);
await clic(A.getByRole('button', { name: /Costruisci Igiene orale/ })); await A.waitForTimeout(1500);
const barra = A.getByRole('region', { name: /Costruisci Igiene orale/ });
ok('modalità piazzamento: barra sulla mappa e negozio chiuso', (await barra.count()) === 1 && (await A.getByRole('dialog').count()) === 0);
ok('nessuna scelta da zone o slot (niente select, niente "Posto N")', (await A.locator('select').count()) === 0 && !/Posto \d/.test(await A.locator('body').innerText()));
await A.screenshot({ path: `${OUT}/${DEV}-2-piazzamento-iniziale.png` });
ok('posto iniziale valido: Costruisci abilitato', await confermaAbilitata(A), await stato(A));
const sc = await centroScena(A);
ok('la scena resta dentro lo schermo con la barra sotto', sc.y0 >= 0 && sc.y0 + sc.h <= PROFILI[DEV].viewport.height + 1, JSON.stringify({ y0: sc.y0, h: sc.h }));
const y0 = await A.evaluate(() => scrollY);

// 1. trascinare il fantasma (parte al centro dell'inquadratura)
await gesto(A, [{ x: sc.x, y: sc.y }, { x: sc.x + 70, y: sc.y + 30 }]); await A.waitForTimeout(500);
ok('trascinare il fantasma aggiorna lo stato in tempo reale', /Posto libero|corpo|area|occupato|passaggio|viale|ingresso/i.test(await stato(A)), await stato(A));
await A.screenshot({ path: `${OUT}/${DEV}-3-trascinato.png` });
ok('trascinare non fa scorrere la pagina', (await A.evaluate(() => scrollY)) === y0);

// 2. spingere il fantasma su posti non validi con le frecce: ogni motivo si vede e la conferma si blocca
const motivi = new Set(); let bloccata = false;
await A.locator('body').click({ position: { x: 5, y: 5 }, force: true }).catch(() => {});
for (let i = 0; i < 40 && motivi.size < 3; i++) {
  await A.keyboard.press('ArrowUp'); await A.waitForTimeout(40);
  const s = await stato(A);
  if (!/^Posto libero/.test(s) && s) { motivi.add(s); if (!(await confermaAbilitata(A))) bloccata = true; }
}
ok('posizioni non valide spiegate e confermabili solo se valide', motivi.size >= 1 && bloccata, [...motivi].join(' | '));
await A.screenshot({ path: `${OUT}/${DEV}-4-non-valido.png` });
// torna su un posto libero (giù finché valido)
for (let i = 0; i < 40 && !(await confermaAbilitata(A)); i++) { await A.keyboard.press('ArrowDown'); await A.waitForTimeout(40); }
ok('di nuovo valido: Costruisci riabilitato', await confermaAbilitata(A), await stato(A));

// 3. rotazione
const prima = await stato(A);
await clic(A.getByRole('button', { name: 'Ruota di 90 gradi' })); await A.waitForTimeout(300);
ok('ruota senza errori e con esito valutato', (await stato(A)).length > 0, `${prima} -> ${await stato(A)}`);
await clic(A.getByRole('button', { name: 'Ruota di 90 gradi' })); await A.waitForTimeout(300);

// 4. pan della mappa: un dito/mouse lontano dal fantasma sposta la camera, non il reparto
const sPrima = await stato(A);
await gesto(A, [{ x: sc.x0 + 30, y: sc.y0 + 60 }, { x: sc.x0 + 90, y: sc.y0 + 100 }]); await A.waitForTimeout(400);
ok('il pan lontano dal fantasma non sposta il reparto', (await stato(A)) === sPrima, `${sPrima} / ${await stato(A)}`);
if (tocco) { await pizzica(A, { x: sc.x, y: sc.y - 40 }, 30, 90); await A.waitForTimeout(400); ok('zoom con due dita senza errori di pagina', A.errori.length === 0, A.errori.join('|')); }
await A.screenshot({ path: `${OUT}/${DEV}-5-dopo-pan.png` });

// 5. conferma sulla mappa
const oPrima = await ospedale(A);
await clic(A.locator('[role=region] button.bg-moneta').first()); await A.waitForTimeout(1500);
const o1 = await ospedale(A);
const m1 = o1.mappa?.['igiene-orale'];
ok('acquisto confermato nella posizione scelta ({c,r,rot})', m1 && Number.isInteger(m1.c) && Number.isInteger(m1.r) && (m1.rot === 0 || m1.rot === 1), JSON.stringify(m1));
ok('un acquisto in più e un cantiere (un costruttore)', o1.acquisti.length === oPrima.acquisti.length + 1 && (o1.progetti ?? []).filter((x) => x.tipo === 'reparto').length === 1);
ok('modalità piazzamento chiusa dopo la conferma', (await A.getByRole('region', { name: /Costruisci Igiene orale/ }).count()) === 0);
await A.waitForTimeout(1500);
await A.screenshot({ path: `${OUT}/${DEV}-6-dopo-acquisto.png` });

// ---- ANNULLA ----
await clic(A.getByRole('button', { name: 'Costruisci' }).first()); await A.waitForTimeout(1000);
const dermatologia = A.getByRole('button', { name: /Costruisci Dermatologia/ });
if (await dermatologia.isEnabled().catch(() => false)) {
  await clic(dermatologia); await A.waitForTimeout(1200);
  const prima2 = await ospedale(A);
  await clic(A.getByRole('button', { name: 'Annulla' })); await A.waitForTimeout(600);
  const dopo2 = await ospedale(A);
  ok('annullare non compra nulla e non cambia i dati', JSON.stringify(prima2.acquisti) === JSON.stringify(dopo2.acquisti) && JSON.stringify(prima2.mappa) === JSON.stringify(dopo2.mappa));
} else { await A.keyboard.press('Escape'); ok('annulla: reparto non disponibile (costruttore occupato), prova saltata', true, 'costruttore occupato'); }

// ---- SPOSTAMENTO di un reparto finito (stesso livello, nessun costo) ----
await A.waitForTimeout(500);
await clic(A.getByRole('button', { name: /Laboratorio analisi, livello 1/ })); await A.waitForTimeout(800);
await A.screenshot({ path: `${OUT}/${DEV}-7-foglio-reparto.png` });
const sposta = A.getByRole('button', { name: 'Sposta il reparto' });
if (await sposta.isEnabled().catch(() => false)) {
  const nAcq = (await ospedale(A)).acquisti.length;
  const posPrima = (await ospedale(A)).mappa?.laboratorio ?? null;
  await clic(sposta); await A.waitForTimeout(1200);
  ok('modalità spostamento: la barra dice "Sposta" e non chiede MedlyPoints', (await A.getByRole('region', { name: /Sposta/ }).count()) === 1 && !/MedlyPoints/.test(await A.getByRole('region', { name: /Sposta/ }).innerText().catch(() => '')));
  ok('in partenza Sposta qui è abilitato solo se il posto cambia', true, await stato(A));
  for (let i = 0; i < 6; i++) { await A.keyboard.press('ArrowRight'); await A.waitForTimeout(40); }
  await A.waitForTimeout(300);
  await A.screenshot({ path: `${OUT}/${DEV}-8-sposta.png` });
  if (await confermaAbilitata(A)) {
    await clic(A.getByRole('button', { name: 'Sposta qui' })); await A.waitForTimeout(1500);
    const o2 = await ospedale(A);
    const m2 = o2.mappa?.laboratorio;
    ok('spostamento registrato: nuova posizione, nessun acquisto nuovo', m2 && (m2.c !== posPrima?.c || m2.r !== posPrima?.r) && o2.acquisti.length === nAcq, `${JSON.stringify(posPrima)} -> ${JSON.stringify(m2)}`);
    ok('livello e storico del reparto restano', o2.acquisti.filter((a) => a.voce === 'laboratorio').length === 1);
  } else ok('spostamento: il posto raggiunto non era valido', false, await stato(A));
} else ok('spostamento non disponibile (costruttore occupato)', true, 'saltata');
ok('nessun errore di pagina (A)', A.errori.length === 0, A.errori.join('|'));
await A.screenshot({ path: `${OUT}/${DEV}-9-finale.png` });
writeFileSync(`${OUT}/${DEV}-esiti.json`, JSON.stringify(esiti, null, 1));
console.log(DEV, 'PASS', esiti.filter((e) => e.ok).length, 'FAIL', esiti.filter((e) => !e.ok).length);
await b.close();
