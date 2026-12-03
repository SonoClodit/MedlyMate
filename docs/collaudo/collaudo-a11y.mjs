// Accessibilità (axe-core, WCAG 2.2 A/AA) e overflow orizzontale sulle viste principali, a 3 larghezze, sulla build attuale. Chromium emulato.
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
async function apri(nome, dd = dati) {
  const ctx = await b.newContext(PROFILI[DEV]);
  await ctx.addInitScript(([io, d]) => {
    if (sessionStorage.getItem('pronto')) return; sessionStorage.setItem('pronto', '1');
    localStorage.setItem('medlymate.sessione', JSON.stringify({ access_token: 'x', refresh_token: 'y', expires_at: Math.floor(Date.now() / 1000) + 36000, utente: { id: io, email: 'prova@example.com' } }));
    localStorage.setItem('medlymate.utente', JSON.stringify(io)); localStorage.setItem('medlymate.installa', JSON.stringify({ basta: true })); localStorage.setItem('medlymate.tema', 'light');
    for (const [k, v] of Object.entries(d)) localStorage.setItem(`medlymate.${k}`, JSON.stringify(v));
  }, [IO, dd]);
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

const AXE = (await import('node:fs')).readFileSync('/tmp/claude-0/-home-user-MedlyMate/4d83d188-8f6a-5ea8-8be3-2ca1be2e9f98/scratchpad/axe/node_modules/axe-core/axe.min.js', 'utf8');
const VISTE = ['#ospedale', '#oggi', '#planner', '#planner-esami', '#planner-andamento', '#focus', '#profilo', '#amici'];
const P = await apri('axe');
const totale = {};
for (const v of VISTE) {
  await P.goto(BASE + v); await P.waitForTimeout(2800);
  await P.evaluate(() => { for (const d of document.querySelectorAll('details')) d.open = true; });
  await P.addScriptTag({ content: AXE });
  const r = await P.evaluate(async () => { const x = await axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] } }); return x.violations.map((q) => ({ id: q.id, impact: q.impact, n: q.nodes.length, es: q.nodes[0].target.join(' ').slice(0, 90) })); });
  const over = await P.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  ok(`${v}: nessuna violazione axe`, r.length === 0, r.map((q) => `${q.id}(${q.impact}) x${q.n} ${q.es}`).join(' ; '));
  ok(`${v}: nessun scorrimento orizzontale`, over <= 0, `scarto ${over}px`);
  for (const q of r) totale[q.id] = (totale[q.id] ?? 0) + 1;
}
ok('nessun errore di pagina', P.errori.length === 0, P.errori.join('|'));
console.log('RIEPILOGO violazioni per regola:', JSON.stringify(totale));
await b.close();
