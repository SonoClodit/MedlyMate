// Audit responsive: screenshot e misure (scroll orizzontale, centratura, sovrapposizioni, sporgenze, bersagli piccoli) su desktop, iPad e iPhone.
// Uso: node collaudo-responsive.mjs [desktop|ipad|iphone] (senza argomento li fa tutti). Serve la build su BASE (default http://localhost:4195/).
// Chromium emulato con viewport, tocco e user agent: non è Safari. Il server Supabase è simulato con page.route, come in collaudo-pasti.mjs.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';
const DEVS = process.argv[2] ? [process.argv[2]] : ['desktop', 'ipad', 'iphone'];
const BASE = process.env.URL ?? 'http://localhost:4195/';
const OUT = '/tmp/claude-0/-home-user-MedlyMate/4d83d188-8f6a-5ea8-8be3-2ca1be2e9f98/scratchpad/collaudo-oggi';
mkdirSync(OUT, { recursive: true });
const PROFILI = {
  desktop: { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 },
  ipad: { viewport: { width: 820, height: 1180 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2, userAgent: 'Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1' },
  iphone: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1' },
};
const IO = '11111111-1111-1111-1111-111111111111';
const NOME_LUNGO = 'Ospedale Universitario Santa Maria della Misericordia di Pordenone Sud-Ovest Ovest';
const json = (r, b, s = 200) => r.fulfill({ status: s, contentType: 'application/json', body: JSON.stringify(b) });
const ses = (id, g, h1, h2) => ({ id, data: g, inizio: Date.parse(`${g}T${h1}:00+01:00`), fine: Date.parse(`${g}T${h2}:00+01:00`), studioMin: (Date.parse(`${g}T${h2}:00+01:00`) - Date.parse(`${g}T${h1}:00+01:00`)) / 60000 });
const rep = (v) => ({ id: `reparto:${v}`, tipo: 'reparto', voce: v, costo: 250, quando: '2026-11-20T10:00:00Z' });
const base = {
  impostazioni: { configurato: true, corso: 'medicina', anno: 2, gamification: true, pastiAbituali: { pranzo: { daMin: 780, aMin: 825 }, cena: { daMin: 1200, aMin: 1245 } } },
  sessioni: [ses('a', '2026-12-01', '09:00', '12:00'), ses('b', '2026-12-01', '13:00', '16:00')],
  fatti: {},
  appelli: { 'medicina|2': { IMMUNOLOGIA: { appelli: ['2026-12-20'], scelto: '2026-12-20' }, 'FISIOLOGIA UMANA': { appelli: ['2026-12-18'], scelto: '2026-12-18' } } },
  ospedale: { nome: NOME_LUNGO, facciata: 'acciaio', acquisti: ['laboratorio', 'giardino', 'medicina-generale'].map(rep) },
};
const mio = { user_id: IO, nome_utente: 'giulia.r', nome_ospedale: NOME_LUNGO, facciata: 'acciaio', stadio: 'poliambulatorio', reparti: ['laboratorio', 'giardino', 'medicina-generale'], punti: 1220, punti_storici: 900, punti_focus: 320, livello: 7, in_classifica: false };

// Schermate: nome, hash (e query) e se il foglio va aperto con un passo in più
const SCHERMATE = [
  { nome: 'oggi', url: '?oggi=2026-12-03&ora=14:30#oggi' },
  { nome: 'piano-settimana', url: '?oggi=2026-12-03&ora=14:30#planner-settimana' },
  { nome: 'piano-esami', url: '?oggi=2026-12-03&ora=14:30#planner-esami' },
  { nome: 'piano-andamento', url: '?oggi=2026-12-03&ora=14:30#planner-andamento' },
  { nome: 'focus', url: '?oggi=2026-12-03&ora=14:30#focus' },
  { nome: 'ospedale', url: '?oggi=2026-12-03&ora=14:30#ospedale' },
  { nome: 'community', url: '?oggi=2026-12-03&ora=14:30#amici' },
  { nome: 'profilo', url: '?oggi=2026-12-03&ora=14:30#profilo' },
  { nome: 'foglio-costruisci', url: '?oggi=2026-12-03&ora=14:30#ospedale-costruisci' },
  { nome: 'foglio-checkin', url: '?oggi=2026-12-03&ora=14:30&azione=checkin#oggi' },
];

const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const risultati = [];

async function apri(dev) {
  const ctx = await b.newContext(PROFILI[dev]);
  const stato = JSON.parse(JSON.stringify(base));
  await ctx.addInitScript(([io, d]) => {
    if (sessionStorage.getItem('pronto')) return; sessionStorage.setItem('pronto', '1');
    try {
      localStorage.setItem('medlymate.sessione', JSON.stringify({ access_token: 'x', refresh_token: 'y', expires_at: Math.floor(Date.now() / 1000) + 36000, utente: { id: io, email: 'prova@example.com' } }));
      localStorage.setItem('medlymate.utente', JSON.stringify(io)); localStorage.setItem('medlymate.installa', JSON.stringify({ basta: true })); localStorage.setItem('medlymate.tema', 'light');
      // il check-in del mattino si propone una volta al giorno: già proposto oggi, così le pagine restano libere (la scheda «foglio-checkin» lo apre apposta)
      localStorage.setItem('medlymate.checkinProposto', '2026-12-03');
      for (const [k, v] of Object.entries(d)) localStorage.setItem(`medlymate.${k}`, JSON.stringify(v));
    } catch { /* storage non disponibile */ }
  }, [IO, stato]);
  const p = await ctx.newPage(); p.errori = [];
  p.on('pageerror', (e) => p.errori.push(e.message));
  const rumore = /503|WebSocket|Failed to load resource|ERR_/i;
  p.on('console', (m) => { if (m.type() === 'error' && !rumore.test(m.text())) p.errori.push(m.text()); });
  await p.route('**/api/**', (r) => r.fulfill({ status: 503, body: '' }));
  await p.route('https://rrvpprlqzjbsazarjtpz.supabase.co/**', (r) => {
    const u = new URL(r.request().url());
    if (u.pathname.endsWith('attivazione_punti_focus')) return json(r, null);
    if (u.pathname.includes('stato_utente')) return r.request().method() === 'GET' ? json(r, [{ dati: stato, aggiornato: '2026-12-02T08:00:00Z' }]) : json(r, []);
    if (u.pathname.endsWith('/giocatori')) return json(r, [mio]);
    return /rpc|rest/.test(u.pathname) ? json(r, []) : json(r, {});
  });
  return { ctx, p };
}

// Chiude i fogli di prima apertura («Attiva le notifiche», ecc.) con «Non ora» / «Chiudi»
async function chiudiFogli(p, dev) {
  for (let k = 0; k < 4; k++) {
    const bb = p.getByRole('dialog').getByRole('button', { name: /^(Non ora|Chiudi)$/ });
    if (!(await bb.count())) break;
    await bb.first().click({ force: true }).catch(() => {}); await p.waitForTimeout(500);
  }
}


// Oggi ridisegnata: foto a più formati e due temi, con il nuovo sistema punti (?prova=hospital) e con quello di sempre.
const FORMATI = [
  ['desktop', PROFILI.desktop], ['ipad-orizzontale', { ...PROFILI.ipad, viewport: { width: 1180, height: 820 } }],
  ['ipad', PROFILI.ipad], ['iphone', PROFILI.iphone],
];
let ok = 0, ko = 0; const prova = (c, m) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); c ? ok++ : ko++; };
for (const [nome, prof] of FORMATI) {
  for (const sistema of ['vecchio', 'nuovo']) {
    for (const tema of ['dark', 'light']) {
      if (sistema === 'vecchio' && tema === 'light') continue;
      PROFILI.__t = prof; const { ctx, p } = await apri('__t');
      await p.goto(`${BASE}?oggi=2026-12-03&ora=14:30${sistema === 'nuovo' ? '&prova=hospital' : '&prova=off'}#oggi`, { waitUntil: 'networkidle' });
      await chiudiFogli(p); await p.evaluate((t) => { document.documentElement.dataset.theme = t; }, tema); await p.waitForTimeout(500);
      const m = await p.evaluate(() => {
        const W = innerWidth; const q = (s) => [...document.querySelectorAll(s)];
        const punti = q('main span').filter((e) => /^\+\d+$/.test(e.textContent.trim())).map((e) => e.textContent.trim());
        const hero = document.querySelector('#prossima-titolo')?.closest('section')?.getBoundingClientRect();
        const perc = document.querySelector('#giornata-titolo')?.closest('section')?.getBoundingClientRect();
        const osp = q('a[href="#ospedale"]').find((e) => e.closest('main'))?.getBoundingClientRect();
        const play = q('button[aria-label^="Avvia Focus su"]')[0]?.getBoundingClientRect();
        const cambia = q('button[aria-label^="Cambia materia"]')[0]?.getBoundingClientRect();
        const bar = q('[role=progressbar]')[0]?.getBoundingClientRect();
        return { W, scrollX: document.documentElement.scrollWidth - W, punti, hero: hero && { l: hero.left, r: hero.right, b: hero.bottom }, perc: perc && { l: perc.left, t: perc.top, b: perc.bottom }, osp: osp && { l: osp.left, t: osp.top }, play: play && [play.width, play.height], cambia: cambia && [cambia.width, cambia.height], barra: bar && bar.width, viewH: innerHeight };
      });
      const sigla = `${nome}-${sistema}-${tema}`;
      await p.screenshot({ path: `${OUT}/${sigla}.png`, fullPage: false });
      await p.screenshot({ path: `${OUT}/${sigla}-intera.png`, fullPage: true });
      prova(m.scrollX <= 0, `${sigla}: nessuno scroll orizzontale`);
      prova(p.errori.length === 0, `${sigla}: nessun errore di pagina ${p.errori.join('|')}`);
      if (sistema === 'nuovo') prova(m.punti.length === 1, `${sigla}: col nuovo sistema i punti compaiono solo accanto a Inizia Focus, non sulle sessioni ${JSON.stringify(m.punti)}`);
      else prova(m.punti.includes('+15') && m.punti.includes('+10'), `${sigla}: vecchio sistema invariato +15 / +10 ${JSON.stringify(m.punti)}`);
      if (m.play) prova(m.play[0] >= 35 && m.play[1] >= 35, `${sigla}: play 36px ${m.play}`);
      if (m.cambia) prova(m.cambia[1] >= 43.5, `${sigla}: «Cambia» alto almeno 44 ${m.cambia}`);
      if (m.perc && m.hero && m.hero.r < m.perc.l) prova(m.perc.t < m.viewH - 200, `${sigla}: il percorso di oggi inizia sopra la piega (y=${Math.round(m.perc.t)} su ${m.viewH})`);
      console.log('  ', sigla, JSON.stringify({ hero: m.hero, perc: m.perc, osp: m.osp }));
      await ctx.close();
    }
  }
}
console.log(`${ok}/${ok + ko} ok`);
await b.close();
