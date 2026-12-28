// Focus: il tempo si ricalcola dai timestamp (anche dopo un ricaricamento), la pausa non conta come studio, la sessione finisce con riepilogo, entra nello storico e nei fatti e parte verso l'account (Chromium emulato, nessun orologio finto: i timestamp della sessione vengono riscritti nel localStorage).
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

const P = await apri('focus');
await P.goto(BASE + '#focus'); await P.waitForTimeout(3000);
const leggi = (k) => P.evaluate((k) => JSON.parse(localStorage.getItem(`medlymate.${k}`) ?? 'null'), k);
await clic(P.getByRole('button', { name: 'Scegli cosa studiare' })); await P.waitForTimeout(900);
await clic(P.getByRole('button', { name: /^Immunologia/ })); await P.waitForTimeout(700);
await clic(P.getByRole('button', { name: 'Inizia', exact: true })); await P.waitForTimeout(1200);
const s0 = await leggi('focus');
ok('sessione avviata e salvata sul dispositivo', s0?.stato === 'attiva' && s0.segmenti?.length === 1);
// 35 minuti fa: 10 di studio, 20 di pausa (decisa dallo studente), poi studio fino ad adesso (5)
await P.evaluate(() => {
  const k = 'medlymate.focus'; const s = JSON.parse(localStorage.getItem(k)); const ora = Date.now(); const m = 60e3;
  const base = { esameId: s.segmenti[0].esameId, argomento: s.segmenti[0].argomento, bloccoId: null };
  s.inizio = ora - 35 * m; s.ultimoSegno = ora; s.stato = 'attiva';
  s.segmenti = [{ ...base, tipo: 'studio', da: ora - 35 * m, a: ora - 25 * m }, { tipo: 'pausa', da: ora - 25 * m, a: ora - 5 * m }, { ...base, tipo: 'studio', da: ora - 5 * m, a: null }];
  localStorage.setItem(k, JSON.stringify(s));
});
await P.reload(); await P.waitForTimeout(3500);
ok('dopo il ricaricamento la sessione è ancora attiva (non persa)', (await leggi('focus'))?.stato === 'attiva');
await clic(P.getByRole('button', { name: 'Termina la sessione' })); await P.waitForTimeout(1000);
// da solo basta il secondo tocco entro 3 secondi: niente finestra
await clic(P.getByRole('button', { name: 'Confermi? Termina la sessione' })); await P.waitForTimeout(1800);
const frase = (await P.locator('body').innerText()).replace(/\s+/g, ' ');
ok('il riepilogo dice 15 min (la pausa di 20 min non è studio)', /15 min/.test(frase) && !/35 min/.test(frase), frase.slice(0, 160));
ok('riepilogo di fine sessione', (await P.getByRole('button', { name: 'Salva la sessione' }).count()) === 1);
await clic(P.getByRole('button', { name: 'Salva la sessione' })); await P.waitForTimeout(2500);
const sess = (await leggi('sessioni')) ?? [];
const s = sess.at(-1);
ok('la sessione è nello storico con 15 minuti di studio', Boolean(s) && Math.round(s.studioMin) === 15, JSON.stringify(s)?.slice(0, 160));
const fatti = (await leggi('fatti')) ?? {};
const minFatti = Object.values(fatti).filter((v) => /IMMUNOLOGIA/i.test(v?.esameId ?? '')).reduce((t, v) => t + (v.minuti ?? 0), 0);
ok('i minuti reali sono nei fatti: 15, senza la pausa', Math.round(minFatti) === 15, `minuti=${minFatti}`);
ok('nessuna sessione resta aperta', (await leggi('focus')) === null);
await P.waitForTimeout(3500);
ok('lo stato con la sessione è partito verso l’account', JSON.stringify(server.stato ?? {}).includes('IMMUNOLOGIA'));
ok('nessun errore di pagina', P.errori.length === 0, P.errori.join('|'));
await b.close();
