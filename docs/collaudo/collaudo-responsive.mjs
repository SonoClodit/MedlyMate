// Audit responsive: screenshot e misure (scroll orizzontale, centratura, sovrapposizioni, sporgenze, bersagli piccoli) su desktop, iPad e iPhone.
// Uso: node collaudo-responsive.mjs [desktop|ipad|iphone] (senza argomento li fa tutti). Serve la build su BASE (default http://localhost:4190/).
// Chromium emulato con viewport, tocco e user agent: non è Safari. Il server Supabase è simulato con page.route, come in collaudo-pasti.mjs.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';
const DEVS = process.argv[2] ? [process.argv[2]] : ['desktop', 'ipad', 'iphone'];
const BASE = process.env.URL ?? 'http://localhost:4190/';
const OUT = '/tmp/claude-0/-home-user-MedlyMate/4d83d188-8f6a-5ea8-8be3-2ca1be2e9f98/scratchpad/collaudo-responsive';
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

// Misure in pagina: tutto eseguito dentro il browser
const MISURE = () => {
  const W = window.innerWidth;
  const rect = (el) => { const b = el.getBoundingClientRect(); return { x: +b.left.toFixed(1), y: +b.top.toFixed(1), r: +b.right.toFixed(1), b: +b.bottom.toFixed(1), w: +b.width.toFixed(1), h: +b.height.toFixed(1) }; };
  const visibile = (el) => { const cs = getComputedStyle(el); const b = el.getBoundingClientRect(); return cs.display !== 'none' && cs.visibility !== 'hidden' && b.width > 0 && b.height > 0; };
  const etichetta = (el) => (el.innerText || el.getAttribute('aria-label') || el.getAttribute('title') || el.tagName).replace(/\s+/g, ' ').trim().slice(0, 60);
  const main = document.querySelector('main') ?? document.querySelector('#root') ?? document.body;
  const figli = [...main.children].filter(visibile);
  const gutterL = figli.length ? Math.min(...figli.map((c) => c.getBoundingClientRect().left)) : null;
  const gutterR = figli.length ? W - Math.max(...figli.map((c) => c.getBoundingClientRect().right)) : null;
  // sporgenze a destra (esclusi i fissi di navigazione e i nodi decorativi nascosti)
  const sporge = [...document.body.querySelectorAll('*')].filter((el) => visibile(el) && !el.closest('[aria-hidden="true"]') && el.getBoundingClientRect().right > W + 1)
    .slice(0, 8).map((el) => ({ tag: el.tagName, cls: String(el.className).slice(0, 50), r: rect(el).r, testo: etichetta(el) }));
  // elementi con testo diretto che si sovrappongono (non antenati/discendenti tra loro)
  const conTesto = [...main.querySelectorAll('*')].filter((el) => visibile(el) && [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim().length > 0));
  const sovrapposti = [];
  for (let i = 0; i < conTesto.length && sovrapposti.length < 12; i++) {
    const a = conTesto[i]; const ra = a.getBoundingClientRect();
    for (let j = i + 1; j < conTesto.length && sovrapposti.length < 12; j++) {
      const c = conTesto[j];
      if (a.contains(c) || c.contains(a)) continue;
      const rc = c.getBoundingClientRect();
      const ix = Math.min(ra.right, rc.right) - Math.max(ra.left, rc.left);
      const iy = Math.min(ra.bottom, rc.bottom) - Math.max(ra.top, rc.top);
      if (ix > 4 && iy > 4) sovrapposti.push({ a: etichetta(a), b: etichetta(c), area: Math.round(ix * iy) });
    }
  }
  // testo tagliato: contenitori con overflow nascosto che contengono più testo di quanto mostrano
  const tagliati = [...main.querySelectorAll('*')].filter((el) => visibile(el) && el.scrollWidth > el.clientWidth + 2 && getComputedStyle(el).overflowX !== 'visible')
    .slice(0, 8).map((el) => ({ cls: String(el.className).slice(0, 50), testo: etichetta(el) }));
  // bersagli sotto 44 px (pulsanti, link, controlli)
  const bersagli = [...document.querySelectorAll('button, a[href], [role="button"], input, select, textarea')].filter(visibile)
    .map((el) => ({ w: el.getBoundingClientRect().width, h: el.getBoundingClientRect().height, testo: etichetta(el) }))
    .filter((x) => x.w < 43.5 || x.h < 43.5);
  // contenuto sotto il bordo del documento: se il documento non scorre fino in fondo, lo screenshot a pagina intera lo perde
  const contenutoBasso = Math.max(...[...document.body.querySelectorAll('*')].filter(visibile).map((el) => el.getBoundingClientRect().bottom + window.scrollY));
  const yPrima = window.scrollY; window.scrollTo(0, 1e6); const yMax = window.scrollY; window.scrollTo(0, yPrima);
  return {
    contenitoriVerticali: [...document.querySelectorAll('body, body *')].filter((e) => e.scrollHeight > e.clientHeight + 4 && getComputedStyle(e).overflowY !== 'visible').slice(0, 6).map((e) => ({ tag: e.tagName, cls: String(e.className).slice(0, 60), oy: getComputedStyle(e).overflowY, sh: e.scrollHeight, ch: e.clientHeight, ok: e.clientHeight > 0 })),
    dialoghi: [...document.querySelectorAll('[role="dialog"], dialog[open]')].map((d) => ({ visibile: visibile(d), testo: (d.innerText || '').replace(/\s+/g, ' ').slice(0, 160), bottoni: [...d.querySelectorAll('button')].map((x) => x.innerText.trim()).slice(0, 6) })),
    htmlOverflow: getComputedStyle(document.documentElement).overflow, bodyOverflow: getComputedStyle(document.body).overflow, bodyCls: String(document.body.className).slice(0, 60),
    W, H: window.innerHeight, contenutoBasso: Math.ceil(contenutoBasso), scrollMassimo: Math.round(yMax),
    scrollWidth: document.documentElement.scrollWidth, scrollHeight: document.documentElement.scrollHeight,
    scrollOrizzontale: document.documentElement.scrollWidth - W,
    main: rect(main), figli: figli.slice(0, 12).map((c) => ({ tag: c.tagName, cls: String(c.className).slice(0, 40), ...rect(c) })),
    margineSinistro: gutterL === null ? null : +gutterL.toFixed(1), margineDestro: gutterR === null ? null : +gutterR.toFixed(1),
    sporgeDestra: sporge, sovrapposti, tagliati, bersagliPiccoli: { n: bersagli.length, esempi: bersagli.slice(0, 10) },
  };
};

for (const dev of DEVS) {
  const { ctx, p } = await apri(dev);
  // dismiss una volta sola: la prima pagina; le successive ereditano il localStorage del contesto
  for (const s of SCHERMATE) {
    await p.goto(BASE + s.url, { waitUntil: 'load' });
    await p.waitForTimeout(3000);
    await chiudiFogli(p, dev);
    await p.waitForTimeout(800);
    const file = `${OUT}/${dev}-${s.nome}.png`;
    const m = await p.evaluate(MISURE);
    // se il contenuto supera il documento, lo schermo si allarga all'altezza del contenuto solo per la foto (le misure restano quelle di prima)
    const ridimensionato = m.contenutoBasso > m.scrollHeight + 4;
    if (ridimensionato) { await p.setViewportSize({ width: PROFILI[dev].viewport.width, height: m.contenutoBasso }); await p.waitForTimeout(800); }
    await p.screenshot({ path: file, fullPage: true });
    if (ridimensionato) await p.setViewportSize(PROFILI[dev].viewport);
    risultati.push({ dev, schermata: s.nome, url: s.url, png: file, fotoAllargata: ridimensionato, errori: p.errori.slice(0, 5), ...m });
    console.log(dev, s.nome, `scrollX=${m.scrollOrizzontale}`, `margini=${m.margineSinistro}/${m.margineDestro}`, `h=${m.scrollHeight}`, `sporge=${m.sporgeDestra.length}`, `sovrap=${m.sovrapposti.length}`, `tagliati=${m.tagliati.length}`, `bersagli<44=${m.bersagliPiccoli.n}`, `errori=${p.errori.length}`, `contenutoBasso=${m.contenutoBasso}`, `scrollMax=${m.scrollMassimo}`, `allargata=${ridimensionato}`);
    p.errori = [];
  }
  await ctx.close();
}
await b.close();
writeFileSync(`${OUT}/misure.json`, JSON.stringify(risultati, null, 2));
console.log('scritto', `${OUT}/misure.json`);
