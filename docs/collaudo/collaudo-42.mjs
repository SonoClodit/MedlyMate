// Prestazioni e leggibilità con l'ospedale pieno (41 reparti costruiti + uno da piazzare). Chromium con GPU software (SwiftShader): i numeri sono
// RELATIVI (confronto con l'ospedale piccolo), non le prestazioni di un telefono vero. Uso: node collaudo-42.mjs <desktop|ipad|iphone> [piccolo]
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { mkdirSync } from 'node:fs';
const DEV = process.argv[2] ?? 'desktop'; const PICCOLO = process.argv[3] === 'piccolo';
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
const sessioni = [];
for (let g = 1; g <= 28; g++) for (const [a, b] of [['09:00', '12:00'], ['13:00', '16:00'], ['17:00', '20:00']]) sessioni.push(ses(`s${g}${a}`, `2026-11-${String(g).padStart(2, '0')}`, a, b));
const TUTTI = ['laboratorio', 'giardino', 'medicina-generale', 'dermatologia', 'oculistica', 'igiene-orale', 'radiologia', 'odontoiatria', 'cardiologia', 'pronto-soccorso', 'pediatria', 'ortopedia', 'oncologia', 'sala-operatoria', 'terapia-intensiva', 'neurochirurgia', 'eliporto'];
const { REPARTI } = await import('/tmp/claude-0/-home-user-MedlyMate/4d83d188-8f6a-5ea8-8be3-2ca1be2e9f98/scratchpad/fase1/src/core/ospedale.js');
const ids = PICCOLO ? ['laboratorio', 'giardino', 'medicina-generale'] : REPARTI.map((r) => r.id).filter((id) => id !== 'igiene-orale');
const rep = (v) => ({ id: `reparto:${v}`, tipo: 'reparto', voce: v, costo: 250, quando: '2026-11-20T10:00:00Z', focus: false });
const dati = { impostazioni: { configurato: true, corso: 'medicina', anno: 2, gamification: true }, sessioni, fatti: {}, appelli: {}, ospedale: { nome: 'Ospedale San Giusto', facciata: 'acciaio', acquisti: ids.map(rep) } };
const mio = { user_id: IO, nome_utente: 'giulia.r', nome_ospedale: 'Ospedale San Giusto', facciata: 'acciaio', stadio: 'policlinico', reparti: ids, punti: 12000, punti_storici: 900, punti_focus: 5000, livello: 40, in_classifica: false };
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ ...PROFILI[DEV], ...(process.env.RIDOTTO ? { reducedMotion: 'reduce' } : {}) });
await ctx.addInitScript(([io, d]) => {
  if (sessionStorage.getItem('pronto')) return; sessionStorage.setItem('pronto', '1');
  localStorage.setItem('medlymate.sessione', JSON.stringify({ access_token: 'x', refresh_token: 'y', expires_at: Math.floor(Date.now() / 1000) + 36000, utente: { id: io, email: 'prova@example.com' } }));
  localStorage.setItem('medlymate.utente', JSON.stringify(io)); localStorage.setItem('medlymate.installa', JSON.stringify({ basta: true })); localStorage.setItem('medlymate.tema', 'light');
  for (const [k, v] of Object.entries(d)) localStorage.setItem(`medlymate.${k}`, JSON.stringify(v));
}, [IO, dati]);
// contatori WebGL: chiamate di disegno e triangoli per fotogramma (un fotogramma = una gl.clear)
await ctx.addInitScript(() => {
  window.__gl = { frames: 0, calls: 0, tris: 0 };
  for (const C of [WebGLRenderingContext, WebGL2RenderingContext]) {
    const P = C.prototype;
    const conta = (nome, trisDi) => { const o = P[nome]; P[nome] = function (...a) { window.__gl.calls++; window.__gl.tris += trisDi(a); return o.apply(this, a); }; };
    conta('drawElements', (a) => (a[0] === 4 ? a[1] / 3 : 0)); conta('drawArrays', (a) => (a[0] === 4 ? a[2] / 3 : 0));
    if (P.drawElementsInstanced) conta('drawElementsInstanced', (a) => (a[0] === 4 ? (a[1] / 3) * a[4] : 0));
    const c = P.clear; P.clear = function (...a) { const g = window.__gl; (g.serie ??= []).push(g.tris - (g.ultimo ?? 0)); g.ultimo = g.tris; g.frames++; return c.apply(this, a); };
  }
});
const p = await ctx.newPage(); p.errori = [];
p.on('pageerror', (e) => p.errori.push(e.message));
p.on('console', (m) => { if (m.type() === 'error' && !/503|WebSocket|Failed to load resource|ERR_/i.test(m.text())) p.errori.push(m.text()); });
await p.route('**/api/**', (r) => r.fulfill({ status: 503, body: '' }));
await p.route('https://rrvpprlqzjbsazarjtpz.supabase.co/**', (r) => {
  const u = new URL(r.request().url()); const m = r.request().method();
  if (u.pathname.endsWith('attivazione_punti_focus')) return json(r, T);
  if (u.pathname.includes('stato_utente')) return m === 'GET' ? json(r, [{ dati, aggiornato: '2026-12-02T08:00:00Z' }]) : json(r, []);
  if (u.pathname.endsWith('/giocatori')) return json(r, [mio]);
  return /rpc|rest/.test(u.pathname) ? json(r, []) : json(r, {});
});
const ok = (nome, v, extra = '') => console.log(v ? 'PASS' : 'FAIL', DEV, nome, extra);
const clic = async (loc) => (tocco ? loc.tap() : loc.click());
const t0 = Date.now();
await p.goto(BASE + '#ospedale'); await p.waitForSelector('[data-scena] canvas', { timeout: 30000 });
const primo = Date.now() - t0;
await p.waitForTimeout(7000);
await p.screenshot({ path: `${OUT}/${DEV}-42-${PICCOLO ? 'piccolo' : 'pieno'}-1.png` });
// un fotogramma (con il disegno forzato da un piccolo movimento) e la fluidità durante un gesto lungo
const box = await p.locator('[data-scena] canvas').boundingBox();
const cx = box.x + box.width / 2, cy = box.y + box.height / 2;
async function gestoLungo(ms) {
  await p.evaluate(() => { window.__gl.frames = 0; window.__gl.calls = 0; window.__gl.tris = 0; window.__dt = []; let u = performance.now(); const f = (t) => { window.__dt.push(t - u); u = t; if (window.__vivo) requestAnimationFrame(f); }; window.__vivo = true; requestAnimationFrame(f); });
  const fine = Date.now() + ms; let i = 0;
  if (tocco) {
    const cdp = await ctx.newCDPSession(p);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: cx - 60, y: cy + 140 }] });
    while (Date.now() < fine) { i++; const a = Math.sin(i / 6) * 80; await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: cx - 60 + a, y: cy + 140 + Math.cos(i / 6) * 40 }] }); await p.waitForTimeout(16); }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  } else {
    await p.mouse.move(cx, cy + 100); await p.mouse.down();
    while (Date.now() < fine) { i++; await p.mouse.move(cx + Math.sin(i / 6) * 120, cy + 100 + Math.cos(i / 6) * 50); await p.waitForTimeout(16); }
    await p.mouse.up();
  }
  return p.evaluate(() => { window.__vivo = false; const d = window.__dt.slice(2).sort((a, b) => a - b); const g = window.__gl; return { rAF: d.length, medianaMs: d[Math.floor(d.length / 2)] ?? 0, p95Ms: d[Math.floor(d.length * 0.95)] ?? 0, fotogrammi: g.frames, chiamateAFotogramma: g.frames ? Math.round(g.calls / g.frames) : 0, triangoliAFotogramma: g.frames ? Math.round(g.tris / g.frames) : 0 }; });
}
const r1 = await gestoLungo(3000);
console.log(DEV, PICCOLO ? 'piccolo' : 'pieno', 'primo disegno (ms):', primo, JSON.stringify(r1));
console.log('triangoli per passata (ultime 12):', JSON.stringify(await p.evaluate(() => window.__gl.serie.slice(-12).map((x) => Math.round(x / 1000) + 'k'))));
// modalità piazzamento con l'ospedale pieno
if (!PICCOLO) {
  await clic(p.getByRole('button', { name: 'Costruisci' }).first()); await p.waitForTimeout(1200);
  await clic(p.getByRole('button', { name: /Costruisci Igiene orale/ })); await p.waitForTimeout(2500);
  await p.screenshot({ path: `${OUT}/${DEV}-42-piazzamento.png` });
  const sc = await p.locator('[data-scena] canvas').boundingBox();
  const r2 = await gestoLungo(3000);
  console.log(DEV, 'in piazzamento', JSON.stringify(r2));
  const stato = (await p.locator('[role=region] [role=status]').first().innerText().catch(() => '')).replace(/\s+/g, ' ');
  ok('barra di piazzamento leggibile con 41 reparti', stato.length > 0, stato);
  // la maniglia del fantasma: dimensione sullo schermo e bersaglio di tocco
  const barra = await p.getByRole('region', { name: /Costruisci Igiene orale/ }).boundingBox();
  ok('barra dentro lo schermo', barra && barra.y + barra.height <= PROFILI[DEV].viewport.height + 1, JSON.stringify(barra));
  await p.keyboard.press('Escape');
}
ok('nessun errore di pagina', p.errori.length === 0, p.errori.join('|'));
await b.close();
