// Prestazioni dell'ospedale 3D con 42 edifici (41 reparti + 1 speciale), in Chromium con GL SOFTWARE (SwiftShader, tutto sulla CPU): i numeri sono
// RELATIVI (prima/dopo, piccolo/pieno), NON le prestazioni di un telefono vero. Supabase FINTO. Non usare le porte 4173/4174.
// Uso: node collaudo-42-prestazioni.mjs <desktop|ipad|iphone> [pieno|piccolo]   (URL=http://localhost:4180/  RIPETI=3  per più passate)
// Misura: tempo al primo disegno e al caricamento completo, ms per fotogramma (rAF) e fps in rotazione automatica / trascinamento della camera /
// trascinamento di un reparto sollevato, chiamate di disegno e triangoli per fotogramma (contatori GL, valgono anche per build vecchie),
// memoria JS e latenza dei puntatori (Event Timing) mentre si trascina il fantasma.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';
const RADICE = new URL('../../', import.meta.url).pathname;
const { REPARTI } = await import(RADICE + 'src/core/ospedale.js');
const DEV = process.argv[2] ?? 'desktop'; const PICCOLO = process.argv[3] === 'piccolo';
const BASE = process.env.URL ?? 'http://localhost:4180/';
const OUT = process.env.OUT ?? '/tmp/claude-0/-home-user-MedlyMate/4d83d188-8f6a-5ea8-8be3-2ca1be2e9f98/scratchpad/collaudo-42-prestazioni'; mkdirSync(OUT, { recursive: true });
const ETICHETTA = process.env.ETICHETTA ?? 'dopo';
const PROFILI = {
  desktop: { viewport: { width: 1280, height: 800 } },
  ipad: { viewport: { width: 820, height: 1180 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2, userAgent: 'Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1' },
  iphone: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1' },
};
const tocco = DEV !== 'desktop';
const IO = '11111111-1111-1111-1111-111111111111';
const json = (r, b, s = 200) => r.fulfill({ status: s, contentType: 'application/json', body: JSON.stringify(b) });
const TT = '2026-11-30T23:00:00Z';
const ses = (id, g, h1, h2) => ({ id, data: g, inizio: Date.parse(`${g}T${h1}:00+01:00`), fine: Date.parse(`${g}T${h2}:00+01:00`), studioMin: (Date.parse(`${g}T${h2}:00+01:00`) - Date.parse(`${g}T${h1}:00+01:00`)) / 60000 });
const sessioni = [ses('a', '2026-12-01', '09:00', '12:00')];
const ids = PICCOLO ? ['laboratorio', 'giardino', 'medicina-generale'] : REPARTI.map((r) => r.id);
const acquisti = ids.map((v) => ({ id: `reparto:${v}`, tipo: 'reparto', voce: v, costo: 100, quando: '2026-12-01T10:00:00Z', focus: true }));
if (!PICCOLO) acquisti.push({ id: 'speciale:aula-studio-gruppo', tipo: 'speciale', voce: 'aula-studio-gruppo', costo: 0, quando: '2026-12-01T10:00:00Z' });
const dati = { impostazioni: { configurato: true, corso: 'medicina', anno: 2, gamification: true }, sessioni, fatti: {}, appelli: {}, ospedale: { nome: 'Ospedale San Giusto', facciata: 'acciaio', acquisti } };
const mio = { user_id: IO, nome_utente: 'giulia.r', nome_ospedale: 'Ospedale San Giusto', facciata: 'acciaio', stadio: 'policlinico', reparti: ids, punti: 12000, punti_storici: 900, punti_focus: 5000, livello: 40, in_classifica: false };

const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-precise-memory-info'] });
const ctx = await b.newContext({ ...PROFILI[DEV] });
await ctx.addInitScript(([io, d]) => {
  if (sessionStorage.getItem('pronto')) return; sessionStorage.setItem('pronto', '1');
  localStorage.setItem('medlymate.sessione', JSON.stringify({ access_token: 'x', refresh_token: 'y', expires_at: Math.floor(Date.now() / 1000) + 36000, utente: { id: io, email: 'prova@example.com' } }));
  localStorage.setItem('medlymate.utente', JSON.stringify(io)); localStorage.setItem('medlymate.installa', JSON.stringify({ basta: true })); localStorage.setItem('medlymate.tema', 'light');
  for (const [k, v] of Object.entries(d)) localStorage.setItem(`medlymate.${k}`, JSON.stringify(v));
}, [IO, dati]);
// contatori GL (un fotogramma = una gl.clear) e Event Timing dei puntatori
await ctx.addInitScript(() => {
  window.__gl = { frames: 0, calls: 0, tris: 0, primo: 0, serie: [] };
  for (const C of [WebGLRenderingContext, WebGL2RenderingContext]) {
    const P = C.prototype;
    const conta = (nome, trisDi) => { const o = P[nome]; P[nome] = function (...a) { const g = window.__gl; g.calls++; const t = trisDi(a); g.tris += t; if (!g.primo && g.tris > 20000) g.primo = performance.now(); return o.apply(this, a); }; };
    conta('drawElements', (a) => (a[0] === 4 ? a[1] / 3 : 0)); conta('drawArrays', (a) => (a[0] === 4 ? a[2] / 3 : 0));
    if (P.drawElementsInstanced) conta('drawElementsInstanced', (a) => (a[0] === 4 ? (a[1] / 3) * a[4] : 0));
    const c = P.clear; P.clear = function (...a) { const g = window.__gl; g.serie.push({ tris: g.tris - (g.ultimoT ?? 0), calls: g.calls - (g.ultimoC ?? 0) }); g.ultimoT = g.tris; g.ultimoC = g.calls; g.frames++; return c.apply(this, a); };
  }
  window.__ev = [];
  try { new PerformanceObserver((l) => { for (const e of l.getEntries()) if (/pointer(move|down|up)|touchmove/.test(e.name)) window.__ev.push({ n: e.name, d: e.duration, ritardo: e.processingStart - e.startTime }); }).observe({ type: 'event', durationThreshold: 16, buffered: true }); } catch { /* non supportato */ }
});
const p = await ctx.newPage(); const errori = [];
p.on('pageerror', (e) => errori.push(e.message));
p.on('console', (m) => { if (m.type() === 'error' && !/503|WebSocket|Failed to load resource|ERR_/i.test(m.text())) errori.push(m.text()); });
await p.route('**/api/**', (r) => r.fulfill({ status: 503, body: '' }));
await p.route('https://rrvpprlqzjbsazarjtpz.supabase.co/**', (r) => {
  const u = new URL(r.request().url()); const m = r.request().method();
  if (u.pathname.endsWith('attivazione_punti_focus')) return json(r, TT);
  if (u.pathname.includes('stato_utente')) return m === 'GET' ? json(r, [{ dati, aggiornato: '2026-12-02T08:00:00Z' }]) : json(r, []);
  if (u.pathname.endsWith('/giocatori')) return json(r, [mio]);
  return /rpc|rest/.test(u.pathname) ? json(r, []) : json(r, {});
});
let ultimoModello = 0; const t0 = Date.now();
p.on('requestfinished', (rq) => { if (/\/modelli\//.test(rq.url())) ultimoModello = Date.now() - t0; });
const R = { dispositivo: DEV, ospedale: PICCOLO ? 'piccolo (3 reparti)' : '42 edifici', build: ETICHETTA };

await p.goto(BASE + '?prova=hospital#ospedale');
await p.waitForSelector('[data-scena] canvas', { timeout: 60000 });
R.canvasMs = Date.now() - t0;
await p.waitForFunction(() => window.__gl.primo > 0, null, { timeout: 60000 });
R.primoDisegnoMs = Math.round(await p.evaluate(() => window.__gl.primo)); // da navigationStart
await p.waitForLoadState('networkidle').catch(() => {});
await p.waitForTimeout(4000);
R.caricamentoCompletoMs = ultimoModello || R.canvasMs;
const mem = () => p.evaluate(() => { const m = performance.memory; return m ? Math.round(m.usedJSHeapSize / 1048576 * 10) / 10 : null; });
R.memoriaJsMB = await mem();
await p.screenshot({ path: `${OUT}/${DEV}-${ETICHETTA}-${PICCOLO ? 'piccolo' : 'pieno'}.png` });
const box = await p.locator('[data-scena] canvas').boundingBox();
const cx = box.x + box.width / 2, cy = box.y + box.height / 2;

const media = (v) => (v.length ? v.reduce((a, c) => a + c, 0) / v.length : 0);
const q = (v, f) => { const s = [...v].sort((a, c) => a - c); return s[Math.min(s.length - 1, Math.floor(s.length * f))] ?? 0; };
async function misura(nome, ms, gesto) {
  await p.evaluate(() => { const g = window.__gl; g.frames = 0; g.calls = 0; g.tris = 0; g.serie = []; g.ultimoT = 0; g.ultimoC = 0; window.__dt = []; window.__ev.length = 0; let u = performance.now(); const f = (t) => { window.__dt.push(t - u); u = t; if (window.__vivo) requestAnimationFrame(f); }; window.__vivo = true; requestAnimationFrame(f); });
  await gesto(ms);
  const r = await p.evaluate(() => { window.__vivo = false; return { dt: window.__dt.slice(2), serie: window.__gl.serie, frames: window.__gl.frames, ev: window.__ev.filter((e) => e.n === 'pointermove' || e.n === 'touchmove').map((e) => e.d) }; });
  const fps = r.dt.length ? 1000 / media(r.dt) : 0;
  const o = { rAF: r.dt.length, msMediana: +q(r.dt, 0.5).toFixed(1), msP95: +q(r.dt, 0.95).toFixed(1), fps: +fps.toFixed(1), fotogrammiGL: r.frames, chiamateAFotogramma: Math.round(media(r.serie.filter((x) => x.calls > 5).map((x) => x.calls))), triangoliAFotogramma: Math.round(media(r.serie.filter((x) => x.tris > 0).map((x) => x.tris))), eventiPuntatore: r.ev.length, latenzaPuntatoreMsP95: r.ev.length ? +q(r.ev, 0.95).toFixed(0) : null };
  R[nome] = o; console.log(DEV, ETICHETTA, nome, JSON.stringify(o)); return o;
}
const idle = (ms) => p.waitForTimeout(ms);
async function orbita(ms) {
  const fine = Date.now() + ms; let i = 0;
  if (tocco) {
    const cdp = p.cdp ??= await ctx.newCDPSession(p);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: cx - 60, y: cy + 140 }] });
    while (Date.now() < fine) { i++; await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: cx - 60 + Math.sin(i / 6) * 80, y: cy + 140 + Math.cos(i / 6) * 40 }] }); await p.waitForTimeout(16); }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  } else {
    await p.mouse.move(cx, cy + 100); await p.mouse.down();
    while (Date.now() < fine) { i++; await p.mouse.move(cx + Math.sin(i / 6) * 120, cy + 100 + Math.cos(i / 6) * 50); await p.waitForTimeout(16); }
    await p.mouse.up();
  }
}
await misura('rotazioneAutomatica', 4000, idle);
await orbita(300); await p.waitForTimeout(300);
await misura('trascinamentoCamera', 3500, orbita);
await p.waitForTimeout(500);
R.drawCallRiposo = null;
// il fantasma: pressione lunga su un reparto (griglia di punti finché si apre la barra "Sposta"), poi trascinamento senza rialzare il dito
async function sollevaReparto() {
  for (const fy of [0.5, 0.42, 0.58, 0.35, 0.65, 0.3, 0.7]) for (const fx of [0.5, 0.42, 0.58, 0.34, 0.66, 0.26, 0.74]) {
    const x = box.x + box.width * fx, y = box.y + box.height * fy;
    if (!tocco) { await p.mouse.move(x, y); await p.mouse.down(); await p.waitForTimeout(560); }
    else { const cdp = p.cdp ??= await ctx.newCDPSession(p); await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }); await p.waitForTimeout(560); }
    await p.waitForTimeout(250);
    if ((await p.getByRole('button', { name: 'Annulla' }).count()) > 0) return { x, y };
    if (!tocco) await p.mouse.up(); else await p.cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await p.waitForTimeout(150);
  }
  return null;
}
if (!PICCOLO || true) {
  const s = await sollevaReparto();
  R.fantasmaTrovato = Boolean(s);
  if (s) {
    await p.waitForTimeout(600);
    await p.screenshot({ path: `${OUT}/${DEV}-${ETICHETTA}-${PICCOLO ? 'piccolo' : 'pieno'}-sollevato.png` });
    const trascina = async (ms) => {
      const fine = Date.now() + ms; let i = 0;
      while (Date.now() < fine) {
        i++; const x = s.x + Math.sin(i / 8) * 90, y = s.y + Math.cos(i / 8) * 40;
        if (!tocco) await p.mouse.move(x, y); else await p.cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y }] });
        await p.waitForTimeout(16);
      }
    };
    await misura('trascinamentoFantasma', 3500, trascina);
    if (!tocco) await p.mouse.up(); else await p.cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await p.waitForTimeout(500);
    await p.getByRole('button', { name: 'Annulla' }).first().click().catch(() => {});
    await p.waitForTimeout(1500);
  }
}
// con la diagnostica (build nuova): renderer.info e il costo delle sinergie accese/spente
const info = await p.evaluate(() => { const d = window.__scena?.diagnostica; if (!d) return null; const i = d.renderer.info; let tende = 0; d.scena.traverse((o) => { if (o.material?.isShaderMaterial) tende++; }); return { chiamateUltimoFotogramma: i.render.calls, triangoliUltimoFotogramma: i.render.triangles, geometrie: i.memory.geometries, texture: i.memory.textures, programmi: i.programs?.length ?? null, oggettiConShader: tende }; });
R.rendererInfo = info; if (info) console.log(DEV, ETICHETTA, 'renderer.info', JSON.stringify(info));
if (info) {
  const conSin = await misura('rotazione_con_sinergie', 3000, idle);
  await p.evaluate(() => window.__scena.diagnostica.scena.traverse((o) => { if (o.material?.isShaderMaterial) o.visible = false; }));
  const senza = await misura('rotazione_senza_sinergie', 3000, idle);
  R.costoSinergieMs = +(conSin.msMediana - senza.msMediana).toFixed(1);
  await p.evaluate(() => window.__scena.diagnostica.scena.traverse((o) => { if (o.material?.isShaderMaterial) o.visible = true; }));
}
// finestra piccola (il software GL regge più di 30 fps): qui si vede il ritmo ridotto delle scene pesanti ferme (fotogrammi GL ≈ metà dei rAF)
if (!PICCOLO) {
  await p.setViewportSize({ width: 220, height: 260 }); await p.waitForTimeout(1500);
  const az = () => p.evaluate(() => { const d = window.__scena?.diagnostica; if (!d) return null; d.controlli.autoRotate = true; return d.controlli.getAzimuthalAngle() * 180 / Math.PI; });
  const a0 = await az(); const tt0 = Date.now();
  const o = await misura('finestraPiccola_rotazione', 3000, idle);
  const a1 = await az(); R.velocitaRotazioneGradiAlSecondo = a0 == null ? null : +(((((a1 - a0) % 360) + 360) % 360) / ((Date.now() - tt0) / 1000)).toFixed(2);
  R.rapportoFotogrammiGLsuRAF = o.rAF ? +(o.fotogrammiGL / o.rAF).toFixed(2) : null;
  console.log(DEV, ETICHETTA, 'rapporto fotogrammi GL / rAF', R.rapportoFotogrammiGLsuRAF, '| rotazione °/s', R.velocitaRotazioneGradiAlSecondo);
  await p.setViewportSize(PROFILI[DEV].viewport);
}
R.memoriaJsFineMB = await mem();
R.erroriPagina = errori.length;
writeFileSync(`${OUT}/${DEV}-${ETICHETTA}-${PICCOLO ? 'piccolo' : 'pieno'}.json`, JSON.stringify(R, null, 1));
console.log('PRIMO DISEGNO ms', R.primoDisegnoMs, '| caricamento completo ms', R.caricamentoCompletoMs, '| memoria JS MB', R.memoriaJsMB, '->', R.memoriaJsFineMB, '| errori', errori.length);
await b.close();
