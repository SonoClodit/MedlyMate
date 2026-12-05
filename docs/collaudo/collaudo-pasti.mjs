// Modalità prova (?prova=hospital): su localhost simula T passato e punti abbondanti senza scrivere nulla verso l'account; senza il parametro non cambia nulla (Chromium emulato, server simulato).
// Uso: node collaudo-placement.mjs <desktop|ipad|iphone>. Non è Safari: i dispositivi sono emulati (viewport, tocco, user agent).
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';
const DEV = process.argv[2] ?? 'desktop';
const BASE = process.env.URL ?? 'http://localhost:4174/';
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
const scritture = []; const server = { stato: null, rete: true, agg: '2026-12-02T08:00:00Z' };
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
    if (u.pathname.endsWith('attivazione_punti_focus')) return json(r, null);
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
const dd = { ...dati, impostazioni: { configurato: true, corso: 'medicina', anno: 2, gamification: false, pastiAbituali: { pranzo: { daMin: 780, aMin: 825 }, cena: { daMin: 1200, aMin: 1245 } } }, sessioni: [], ospedale: undefined,
  appelli: { 'medicina|2': { IMMUNOLOGIA: { appelli: ['2026-12-20'], scelto: '2026-12-20' } } }, fatti: {} };
delete dd.ospedale;
server.stato = dd; const p = await apri('pasti', dd);
await p.goto(BASE + '?oggi=2026-12-03&ora=14:30#oggi'); await p.waitForTimeout(3500);
const vis = async () => (await p.locator('body').innerText()).replace(/\s+/g, ' ');
let t = await vis();
console.log(DEV, 'LS', await p.evaluate(() => JSON.stringify({a: localStorage.getItem('medlymate.appelli'), i: localStorage.getItem('medlymate.impostazioni')}))); console.log(DEV, 'TESTO', t.slice(0, 600));
ok('niente più «Oggi cambia qualcosa?»', !/Oggi cambia qualcosa|Uscita improvvisa|inizio a studiare/i.test(t));
await p.screenshot({ path: OUT + `/pasti-${DEV}-1.png`, fullPage: true });
const bt = await p.getByRole('button').allInnerTexts(); console.log(DEV, 'BOTTONI', JSON.stringify(bt.map((x) => x.replace(/\s+/g, ' ')).slice(0, 25)));
ok('con un appello compaiono sessioni da fare', /Inizia|Segna fatta/.test(t + bt.join(' ')));

for (let k=0;k<4;k++){ const bb=p.getByRole('dialog').getByRole('button',{name:/^(Non ora|Chiudi)$/}); if(!(await bb.count())) break; await clic(bb.first()); await p.waitForTimeout(500); }
await clic(p.getByRole('button', { name: 'Inizia Focus' }).first()); await p.waitForTimeout(1500);
t = await vis(); await p.screenshot({ path: OUT + `/pasti-${DEV}-2.png` });
ok('prima di avviare Focus compare «Hai pranzato?»', /Hai pranzato\?/.test(t));
const focusPrima = await p.evaluate(() => localStorage.getItem('medlymate.focus'));
ok('Focus non è ancora partito (si aspetta la risposta)', !focusPrima || focusPrima === 'null');
console.log(DEV, 'FOGLIO', t.slice(0, 300));
await clic(p.getByRole('button', { name: /^Sì/ }).first()); await p.waitForTimeout(1200);
t = await vis(); await p.screenshot({ path: OUT + `/pasti-${DEV}-3.png` });
console.log(DEV, 'DOPO SI', t.slice(0, 300));
const bt2 = await p.getByRole('button').allInnerTexts(); console.log(DEV, 'BOTTONI2', JSON.stringify(bt2.map((x) => x.replace(/\s+/g, ' ')).slice(0, 20)));

await clic(p.getByRole('button', { name: 'Salva', exact: true }).first()); await p.waitForTimeout(2500);
t = await vis(); await p.screenshot({ path: OUT + `/pasti-${DEV}-4.png` });
const foc = await p.evaluate(() => localStorage.getItem('medlymate.focus'));
ok('dopo la risposta Focus parte', !!foc && foc !== 'null');
const pg = await p.evaluate(() => localStorage.getItem('medlymate.pianoGiorno'));
const pasti = await p.evaluate(() => JSON.parse(localStorage.getItem('medlymate.impostazioni')||'{}').perGiorno);
console.log(DEV, 'PERGIORNO', JSON.stringify(pasti).slice(0, 400));
ok('nessuna domanda pasto mentre Focus è in corso', !/Hai (pranzato|cenato)\?/.test(t));
console.log(DEV, 'FOCUS', t.slice(0, 300));
await b.close();
