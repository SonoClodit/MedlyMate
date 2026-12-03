// Due dispositivi (due contesti del browser, Chromium) con lo stesso account finto: un conflitto di posto tra i due diventa un avviso esplicito, nessun progresso si perde, la disposizione è uguale e si conserva dopo il ricaricamento. Il secondo dispositivo scrive lo stato locale a mano (simula un acquisto fatto offline).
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


const A = await apri('A');
await A.goto(BASE + '#ospedale'); await A.waitForTimeout(3500);
await clic(A.getByRole('button', { name: 'Costruisci' }).first()); await A.waitForTimeout(1200);
await clic(A.getByRole('button', { name: /Costruisci Igiene orale/ })); await A.waitForTimeout(1500);
await clic(A.getByRole('button', { name: /^Costruisci/ }).last()); await A.waitForTimeout(1500);
const oA = await ospedale(A);
const P = oA.mappa?.['igiene-orale'];
ok('A: igiene orale costruita con posizione', Boolean(P), JSON.stringify(P));
await A.waitForTimeout(3000); // sincronia verso l'account finto
ok('A: stato inviato all’account', Boolean(server.stato?.ospedale?.mappa?.['igiene-orale']));

// B: stesso account, aveva comprato "oculistica" offline sullo stesso posto (stessa cella +1), scelta più recente
const adesso = Date.now() + 5000;
const oB = { ...dati.ospedale, acquisti: [...dati.ospedale.acquisti, { id: 'reparto:oculistica', tipo: 'reparto', voce: 'oculistica', costo: 270, quando: new Date(adesso).toISOString(), focus: true }],
  progetti: [{ id: `cantiere:oculistica:${adesso}`, tipo: 'reparto', reparto: 'oculistica', stadio: 0, inizio: adesso, fine: adesso + 3600000, stato: 'incorso' }],
  mappa: { oculistica: { c: P.c + 1, r: P.r, rot: 0, quando: adesso } } };
const B = await apri('B', { ...dati, ospedale: oB });
await B.goto(BASE + '#ospedale'); await B.waitForTimeout(6000);
const dopo = await ospedale(B);
const pos = (o) => Object.fromEntries(Object.entries(o.mappa ?? {}).map(([k, v]) => [k, `${v.c},${v.r},${v.rot}`]));
const r = (id, p) => { const d = { 'igiene-orale': [2, 2], oculistica: [2, 2] }[id]; const [c, rr] = p.split(',').map(Number); return { c0: c, r0: rr, c1: c + d[0], r1: rr + d[1] }; };
const a = r('igiene-orale', pos(dopo)['igiene-orale']), b2 = r('oculistica', pos(dopo)['oculistica']);
ok('B: nessuna sovrapposizione dopo la sincronizzazione', !(a.c0 < b2.c1 && b2.c0 < a.c1 && a.r0 < b2.r1 && b2.r0 < a.r1), JSON.stringify(pos(dopo)));
ok('B: nessun reparto perso (acquisti e cantieri)', ['igiene-orale', 'oculistica'].every((v) => dopo.acquisti.some((x) => x.voce === v)) && dopo.progetti.length >= 2);
const avviso = B.getByRole('status').filter({ hasText: /è stato spostato/ });
ok('B: lo spostamento non è silenzioso (avviso visibile)', (await avviso.count()) >= 1, await avviso.first().innerText().catch(() => ''));
await B.screenshot({ path: `${OUT}/${DEV}-sync-avviso.png` });
ok('B: avviso salvato nei dati e uguale per tutti', (dopo.avvisi ?? []).length === 1 && dopo.avvisi[0].tipo === 'spostato');
// "Scegli tu dove": modalità risistema, gratis, senza costruttore
const prima = dopo.progetti.length;
await clic(B.getByRole('button', { name: 'Scegli tu dove' }).first()); await B.waitForTimeout(1500);
ok('B: modalità "Risistema" con "Metti qui"', (await B.getByRole('region', { name: /Risistema/ }).count()) === 1);
await B.screenshot({ path: `${OUT}/${DEV}-sync-risistema.png` });
for (let i = 0; i < 40 && !(await confermaAbilitata(B)); i++) { await B.keyboard.press(['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp'][Math.floor(i / 6) % 4]); await B.waitForTimeout(60); }
ok('B: posto valido per risistemare', await confermaAbilitata(B), await stato(B));
await clic(B.getByRole('button', { name: /Metti qui/ })); await B.waitForTimeout(1500);
const fin = await ospedale(B);
ok('B: risistemato senza nuovi lavori né costi', fin.progetti.length === prima && fin.acquisti.length === dopo.acquisti.length);
ok('B: avviso chiuso', (await B.getByRole('status').filter({ hasText: /è stato spostato/ }).count()) === 0 && fin.avvisi.every((v) => v.visto));
// dopo il ricaricamento la posizione mostrata è quella salvata
await B.reload(); await B.waitForTimeout(4500);
const ric = await ospedale(B);
ok('B: dopo il ricaricamento stessa disposizione e nessun avviso', JSON.stringify(pos(ric)) === JSON.stringify(pos(fin)) && (await B.getByRole('status').filter({ hasText: /è stato spostato/ }).count()) === 0, JSON.stringify(pos(ric)));
ok('nessun errore di pagina', A.errori.length === 0 && B.errori.length === 0, [...A.errori, ...B.errori].join('|'));
await b.close();
