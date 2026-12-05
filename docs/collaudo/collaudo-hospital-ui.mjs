// Collaudo UI dell'ospedale: pressione lunga che solleva e sposta, annullamento, collisione, sinergie, riduci movimento (Chromium con Supabase FINTO).
// Uso: node collaudo-hospital-ui.mjs <desktop|ipad|iphone>. Non è Safari: i dispositivi sono emulati.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';
const DEV = process.argv[2] ?? 'desktop';
const BASE = process.env.URL ?? 'http://localhost:4180/';
const OUT = '/tmp/claude-0/-home-user-MedlyMate/4d83d188-8f6a-5ea8-8be3-2ca1be2e9f98/scratchpad/collaudo-hospital-ui'; mkdirSync(OUT, { recursive: true });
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
async function apri(nome, ridotto = false) {
  const ctx = await b.newContext({ ...PROFILI[DEV], reducedMotion: ridotto ? "reduce" : "no-preference" });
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
const bozza = (p) => p.evaluate(() => localStorage.getItem('medlymate.piazzamento'));
const barra = async (p) => (await p.locator('[role=region][aria-label]').filter({ hasText: /Annulla/ }).first().innerText().catch(() => '')).replace(/\s+/g, ' ');
const inModifica = async (p) => (await p.getByRole('button', { name: 'Annulla' }).count()) > 0;
const canvas = async (p) => { const r = await p.locator('[data-scena] canvas').boundingBox(); return r; };

// pressione lunga con mouse (desktop) o dito CDP (tocco), poi trascinamento senza rialzare
async function pressioneLunga(p, x, y, ms, poi = []) {
  if (!tocco) {
    await p.mouse.move(x, y); await p.mouse.down(); await p.waitForTimeout(ms);
    for (const q of poi) await p.mouse.move(q.x, q.y, { steps: 6 });
    return { su: () => p.mouse.up() };
  }
  const cdp = p.cdp ??= await p.context().newCDPSession(p);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }); await p.waitForTimeout(ms);
  for (const q of poi) for (let i = 1; i <= 6; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + ((q.x - x) * i) / 6, y: y + ((q.y - y) * i) / 6 }] });
  return { su: () => cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }) };
}
// cerca un reparto: prova la pressione lunga su una griglia di punti della scena finché si apre la barra "Sposta"
async function trovaReparto(p, ms = 560) {
  const r = await canvas(p);
  for (const fy of [0.45, 0.55, 0.38, 0.62, 0.3, 0.7]) for (const fx of [0.5, 0.42, 0.58, 0.34, 0.66, 0.26, 0.74]) {
    const x = r.x + r.width * fx, y = r.y + r.height * fy;
    const dito = await pressioneLunga(p, x, y, ms);
    await p.waitForTimeout(300);
    if (await inModifica(p)) return { x, y, dito };
    await dito.su(); await p.waitForTimeout(150);
    if (await p.getByRole('dialog').count()) await p.keyboard.press('Escape');
  }
  return null;
}

async function prova(ridotto) {
  const etichetta = ridotto ? 'ridotto' : 'normale';
  const A = await apri('A' + etichetta, ridotto);
  await A.goto(BASE + '?prova=hospital#ospedale'); await A.waitForTimeout(5000);
  ok(`[${etichetta}] la scena c'è`, (await A.locator('[data-scena] canvas').count()) === 1);
  const prima = JSON.stringify((await ospedale(A))?.mappa ?? null);
  await A.screenshot({ path: `${OUT}/${DEV}-${etichetta}-1-riposo.png` });
  // un tocco breve non deve avviare lo spostamento
  const r = await canvas(A);
  // pressione lunga
  const t0 = Date.now();
  const trovato = await trovaReparto(A);
  ok(`[${etichetta}] la pressione lunga solleva un reparto e apre lo spostamento`, trovato, `${Date.now() - t0} ms`);
  if (!trovato) { ok(`[${etichetta}] nessun errore di pagina`, A.errori.length === 0, A.errori.join('|')); return; }
  const testoBarra = await barra(A);
  ok(`[${etichetta}] la barra dice "Sposta"`, /Sposta/.test(testoBarra), testoBarra.slice(0, 80));
  ok(`[${etichetta}] la barra del motivo è role=status`, (await A.locator('[role=region] [role=status]').count()) >= 1);
  await A.screenshot({ path: `${OUT}/${DEV}-${etichetta}-2-sollevato.png` });
  // il trascinamento continua con lo stesso dito: lo si porta sopra un altro punto e si controlla che il messaggio cambi
  const { x, y, dito } = trovato;
  const msg0 = await A.locator('[role=region] [role=status]').first().innerText();
  const verso = [{ x: x + 70, y: y + 30 }, { x: x + 120, y: y - 40 }];
  if (!tocco) { for (const q of verso) await A.mouse.move(q.x, q.y, { steps: 6 }); }
  else { const cdp = A.cdp; for (const q of verso) for (let i = 1; i <= 6; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + ((q.x - x) * i) / 6, y: y + ((q.y - y) * i) / 6 }] }); }
  await A.waitForTimeout(700);
  const msg1 = (await A.locator('[role=region] [role=status]').first().innerText()).replace(/\s+/g, ' ');
  ok(`[${etichetta}] il trascinamento continua senza rialzare il dito (il messaggio cambia)`, msg1 !== msg0.replace(/\s+/g, ' '), `${msg0.replace(/\s+/g, ' ')} -> ${msg1}`);
  await A.screenshot({ path: `${OUT}/${DEV}-${etichetta}-3-trascinato.png` });
  await dito.su(); await A.waitForTimeout(800);
  await A.screenshot({ path: `${OUT}/${DEV}-${etichetta}-4-rilasciato.png` });
  ok(`[${etichetta}] dopo il rilascio si è ancora in modifica (si conferma o si annulla)`, await inModifica(A));
  // collisione: porta il fantasma sul corpo dell'ospedale (centro scena) e leggi il motivo
  const c = { x: r.x + r.width / 2, y: r.y + r.height * 0.42 };
  // un tocco su un punto libero porta lì il fantasma: si provano punti attorno al centro finché il posto non è valido (corpo, viale, vicino a un reparto)
  let m2 = '';
  for (const [fx, fy] of [[0.45, 0.53], [0.5, 0.5], [0.4, 0.5], [0.5, 0.58], [0.45, 0.45], [0.55, 0.55]]) {
    const px = r.x + r.width * fx, py = r.y + r.height * fy;
    if (!tocco) await A.mouse.click(px, py); else await A.touchscreen.tap(px, py);
    await A.waitForTimeout(500);
    m2 = (await A.locator('[role=region] [role=status]').first().innerText()).replace(/\s+/g, ' ');
    if (!/^Posto libero|^Trascina/.test(m2)) break;
  }
  await A.waitForTimeout(300);
  await A.screenshot({ path: `${OUT}/${DEV}-${etichetta}-5-collisione.png` });
  console.log('   messaggio dopo il trascinamento sul corpo:', m2);
  ok(`[${etichetta}] la collisione mostra un motivo testuale e la conferma è bloccata`, /corpo|viale|occupato|vicino|Fuori|passaggio/i.test(m2) && (await A.locator('[role=region] button.bg-moneta').first().isDisabled()), m2);
  // annulla: nulla cambia
  await A.getByRole('button', { name: 'Annulla' }).first().click();
  await A.waitForTimeout(800);
  ok(`[${etichetta}] annulla chiude la modifica`, !(await inModifica(A)));
  ok(`[${etichetta}] annulla non cambia i dati dell'ospedale`, JSON.stringify((await ospedale(A))?.mappa ?? null) === prima);
  ok(`[${etichetta}] annulla toglie la bozza`, (await bozza(A)) === null || (await bozza(A)) === 'null');
  await A.screenshot({ path: `${OUT}/${DEV}-${etichetta}-6-annullato.png` });
  // un tocco breve non solleva
  await A.mouse.move(trovato.x, trovato.y).catch(() => {});
  if (!tocco) { await A.mouse.down(); await A.waitForTimeout(120); await A.mouse.up(); } else { await A.touchscreen.tap(trovato.x, trovato.y); }
  await A.waitForTimeout(800);
  ok(`[${etichetta}] un tocco breve non avvia lo spostamento`, !(await inModifica(A)));
  ok(`[${etichetta}] nessun errore di pagina`, A.errori.length === 0, A.errori.join('|'));
}
// ---- Annullare uno spostamento: il reparto torna al suo posto con un'animazione di ripristino (niente caduta dall'alto, lampo o anello di costruzione).
// Registra i fotogrammi con lo screencast di Chrome e interroga la scena (window.__scena.diagnostica, solo in modalità prova). Non serve su ?COSA=scroll.
async function annullaAnimato(ridotto) {
  const et = ridotto ? 'ridotto' : 'normale';
  const A = await apri('N' + et, ridotto);
  await A.goto(BASE + '?prova=hospital#ospedale'); await A.waitForTimeout(5000);
  const prima = JSON.stringify((await ospedale(A))?.mappa ?? null);
  const trovato = await trovaReparto(A);
  ok(`[annulla ${et}] la pressione lunga solleva un reparto`, trovato);
  if (!trovato) return;
  const { x, y, dito } = trovato;
  const verso = [{ x: x + 150, y: y + 60 }];
  if (!tocco) { for (const q of verso) await A.mouse.move(q.x, q.y, { steps: 8 }); }
  else { for (const q of verso) for (let i = 1; i <= 8; i++) await A.cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + ((q.x - x) * i) / 8, y: y + ((q.y - y) * i) / 8 }] }); }
  await A.waitForTimeout(500);
  await dito.su(); await A.waitForTimeout(700);
  await A.screenshot({ path: `${OUT}/${DEV}-annulla-${et}-0-fantasma-lontano.png` });
  const st0 = await A.evaluate(() => window.__scena.diagnostica.stato());
  ok(`[annulla ${et}] l'originale è nascosto sotto il fantasma`, st0.nascosti === 1, JSON.stringify(st0));
  const cdp = await A.context().newCDPSession(A); const frames = [];
  cdp.on('Page.screencastFrame', async (f) => { frames.push({ t: f.metadata.timestamp, d: f.data }); try { await cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }); } catch { /* chiusa */ } });
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 88, everyNthFrame: 1 });
  await A.evaluate(() => { window.__log = []; const t0 = performance.now(); window.__iv = setInterval(() => window.__log.push({ t: Math.round(performance.now() - t0), ...window.__scena.diagnostica.stato() }), 16); });
  await A.getByRole('button', { name: 'Annulla' }).first().click();
  await A.waitForTimeout(1400);
  const log = await A.evaluate(() => { clearInterval(window.__iv); return window.__log; });
  await cdp.send('Page.stopScreencast');
  frames.forEach((f, i) => writeFileSync(`${OUT}/${DEV}-annulla-${et}-frame-${String(i).padStart(2, '0')}.jpg`, Buffer.from(f.d, 'base64')));
  const max = (k) => Math.max(...log.map((l) => Number(l[k])));
  console.log(`   annulla ${et}: ${frames.length} fotogrammi, rientranti max ${max('rientranti')}, anelli max ${max('anelli')}, lampo ${log.some((l) => l.lampo)}, arrivi max ${max('arrivi')}`);
  ok(`[annulla ${et}] niente lampo né anello di costruzione né caduta dall'alto`, !log.some((l) => l.lampo) && max('anelli') === 0 && max('arrivi') === 0, `lampo/anelli/arrivi`);
  ok(`[annulla ${et}] ${ridotto ? 'con riduci movimento nessuna animazione' : "il reparto rientra con l'animazione di ripristino"}`, ridotto ? max('rientranti') === 0 : max('rientranti') === 1, `rientranti max ${max('rientranti')}`);
  const fine = log.at(-1);
  ok(`[annulla ${et}] a fine corsa l'originale è di nuovo visibile al suo posto`, fine.nascosti === 0 && fine.rientranti === 0 && JSON.stringify((await ospedale(A))?.mappa ?? null) === prima);
  ok(`[annulla ${et}] nessun errore di pagina`, A.errori.length === 0, A.errori.join('|'));
}
// ---- Su telefono la pressione lunga non deve far scorrere la pagina né cambiare l'altezza della scena
async function scorrimento() {
  if (!tocco) return;
  const A = await apri('S', false);
  await A.goto(BASE + '?prova=hospital#ospedale'); await A.waitForTimeout(5000);
  const leggi = () => A.evaluate(() => { const r = document.querySelector('[data-scena]').getBoundingClientRect(); return { y: window.scrollY, top: Math.round(r.top * 10) / 10, h: Math.round(r.height * 10) / 10 }; });
  const prima = await leggi();
  const trovato = await trovaReparto(A);
  ok('[scroll] la pressione lunga solleva un reparto', trovato);
  if (!trovato) return;
  const { x, y, dito } = trovato;
  const campioni = [await leggi()];
  for (let i = 1; i <= 10; i++) { await A.cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + i * 9, y: y + i * 11 }] }); await A.waitForTimeout(60); campioni.push(await leggi()); }
  await A.waitForTimeout(500); campioni.push(await leggi());
  await A.screenshot({ path: `${OUT}/${DEV}-scroll-durante.png` });
  await dito.su(); await A.waitForTimeout(900); campioni.push(await leggi());
  const dy = Math.max(...campioni.map((c) => Math.abs(c.y - prima.y))), dt = Math.max(...campioni.map((c) => Math.abs(c.top - prima.top))), dh = Math.max(...campioni.map((c) => Math.abs(c.h - prima.h)));
  console.log('   scroll: prima', JSON.stringify(prima), 'scarti max: scrollY', dy, 'top scena', dt, 'altezza scena', dh);
  ok('[scroll] la pagina non scorre durante la pressione lunga e il trascinamento', dy <= 1 && dt <= 1, `scrollY ±${dy}px, top scena ±${dt}px`);
  ok('[scroll] la scena non cambia altezza (la mappa non scorre sotto il dito)', dh <= 1, `altezza ±${dh}px`);
  await A.getByRole('button', { name: 'Annulla' }).first().click().catch(() => {}); await A.waitForTimeout(500);
}
if (process.env.COSA === 'scroll') { await scorrimento(); }
else if (process.env.COSA === 'annulla') { await annullaAnimato(false); await annullaAnimato(true); }
else {
await prova(false);
await prova(true);
await annullaAnimato(false);
await annullaAnimato(true);
await scorrimento();
}
writeFileSync(`${OUT}/${DEV}-esiti.json`, JSON.stringify(esiti, null, 1));
console.log(esiti.filter((e) => e.ok).length + '/' + esiti.length + ' ok');
await b.close();
