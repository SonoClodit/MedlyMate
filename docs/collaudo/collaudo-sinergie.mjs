// Collaudo VISIVO di sinergie e cantieri dell'ospedale 3D (Chromium + SwiftShader, Supabase FINTO). Non è Safari: i dispositivi sono emulati.
// Uso: node collaudo-sinergie.mjs <desktop|ipad|iphone> [sinergie|cantieri|tutti]   (URL=http://localhost:4180/ per cambiare server)
// Gli screenshot vanno in OUT: vanno GUARDATI, il copione scrive solo controlli oggettivi (coppie del motore, errori di pagina, altezza dei cantieri).
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';
const RADICE = new URL('../../', import.meta.url).pathname;
const { REPARTI } = await import(RADICE + 'src/core/ospedale.js');
const T = await import(RADICE + 'src/core/terreno.js');
const { coppieSinergia } = await import(RADICE + 'src/core/economia.js');
const { SINERGIE } = await import(RADICE + 'src/core/progressione.js');
const { progressoCantiere } = await import(RADICE + 'src/core/scenaLogica.js');

const DEV = process.argv[2] ?? 'desktop';
const COSA = process.argv[3] ?? 'tutti';
const BASE = process.env.URL ?? 'http://localhost:4180/';
const OUT = process.env.OUT ?? '/tmp/claude-0/-home-user-MedlyMate/4d83d188-8f6a-5ea8-8be3-2ca1be2e9f98/scratchpad/collaudo-sinergie'; mkdirSync(OUT, { recursive: true });
const PROFILI = {
  desktop: { viewport: { width: 1280, height: 800 } },
  ipad: { viewport: { width: 820, height: 1180 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2, userAgent: 'Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1' },
  iphone: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1' },
};
const tocco = DEV !== 'desktop';
const IO = '11111111-1111-1111-1111-111111111111';
const json = (r, b, s = 200) => r.fulfill({ status: s, contentType: 'application/json', body: JSON.stringify(b) });
const TT = '2026-11-30T23:00:00Z';
const esiti = []; const ok = (nome, v, extra = '') => { esiti.push({ nome, ok: !!v, extra }); console.log(v ? 'PASS' : 'FAIL', DEV, nome, extra); };

// ---- dataset ----
const ses = (id, g, h1, h2) => ({ id, data: g, inizio: Date.parse(`${g}T${h1}:00+01:00`), fine: Date.parse(`${g}T${h2}:00+01:00`), studioMin: (Date.parse(`${g}T${h2}:00+01:00`) - Date.parse(`${g}T${h1}:00+01:00`)) / 60000 });
const sessioni = [ses('a', '2026-12-01', '09:00', '12:00'), ses('b', '2026-12-01', '13:00', '16:00'), ses('c', '2026-12-02', '09:00', '12:00')];
const acq = (v) => ({ id: `reparto:${v}`, tipo: 'reparto', voce: v, costo: 100, quando: '2026-12-01T10:00:00Z', focus: true });
// Dispone i reparti in fila: ogni reparto accanto al partner di sinergia già messo (a 1 cella di distanza libera, entro la soglia 2).
function disponi(ids, partenza, mappa = {}, occupati = []) {
  const altri = [...occupati];
  const adj = (id) => SINERGIE.filter((p) => p.includes(id)).map((p) => (p[0] === id ? p[1] : p[0]));
  for (const id of ids) {
    const partner = adj(id).find((x) => mappa[x]);
    const voglio = partner ? { c: mappa[partner].c + 4, r: mappa[partner].r, rot: 0 } : partenza;
    const p = T.trovaPosto(id, voglio, altri, { accesso: true, distanza: true });
    mappa[id] = { ...p, quando: 1 };
    altri.push({ id, ...T.rettangolo(id, p) });
  }
  return mappa;
}
const RETI = ['laboratorio', 'medicina-generale', 'laboratorio-microbiologia', 'farmacia-ospedaliera', 'radiologia', 'sala-operatoria', 'medicina-nucleare', 'radioterapia', 'oncologia', 'terapia-intensiva', 'cardiologia', 'pneumologia', 'rianimazione-anestesia', 'pediatria', 'ginecologia', 'odontoiatria', 'ortodonzia', 'endodonzia', 'protesi-dentaria'];
// più neurologia (con il suo partner oculistica lontano: lo spostiamo accanto per far nascere una sinergia nuova)
export function datasetSinergie() {
  const mappa = disponi([...RETI, 'neurologia'], { c: 4, r: 8, rot: 0 });
  mappa.oculistica = { c: 2, r: 21, rot: 0, quando: 1 };
  return { acquisti: ['giardino', ...RETI, 'neurologia', 'oculistica'].map(acq), mappa };
}
// dove va oculistica per toccare neurologia (posto valido dal motore, con la distanza di sicurezza)
export function postoVicino(ospedale, id, partner) {
  const altri = Object.entries(ospedale.mappa).filter(([k]) => k !== id).map(([k, p]) => ({ id: k, ...T.rettangolo(k, p) }));
  const q = ospedale.mappa[partner];
  return T.trovaPosto(id, { c: q.c + 4, r: q.r, rot: 0 }, altri, { accesso: true, distanza: true });
}
// Cantieri: due reparti in costruzione (neurochirurgia all'80%, oncologia al 20%) accanto ai loro partner di sinergia: quando finiscono nasce la sinergia.
const GIORNO = 86400000;
export function datasetCantieri(adesso) {
  const finiti = ['laboratorio', 'medicina-generale', 'radioterapia', 'medicina-nucleare', 'ginecologia', 'neurologia', 'sala-operatoria', 'radiologia'];
  const mappa = disponi(finiti, { c: 4, r: 8, rot: 0 });
  const occ = Object.entries(mappa).map(([id, p]) => ({ id, ...T.rettangolo(id, p) }));
  const prog = [{ id: 'neurochirurgia', quota: 0.8, giorni: 1 }, { id: 'oncologia', quota: 0.2, giorni: 2 }];
  disponi(prog.map((p) => p.id), { c: 18, r: 3, rot: 0 }, mappa, occ);
  const progetti = prog.map((p) => ({ id: `cantiere:${p.id}:1`, tipo: 'reparto', reparto: p.id, stadio: 3, inizio: Math.round(adesso - p.quota * p.giorni * GIORNO), fine: Math.round(adesso + (1 - p.quota) * p.giorni * GIORNO), stato: 'incorso' }));
  return { acquisti: ['giardino', ...finiti, ...prog.map((p) => p.id)].map(acq), mappa, progetti, prog };
}
const stato = (ospedale) => ({ impostazioni: { configurato: true, corso: 'medicina', anno: 2, gamification: true }, sessioni, fatti: {}, appelli: {}, ospedale: { nome: 'Ospedale San Giusto', facciata: 'acciaio', ...ospedale } });
const mio = (ospedale) => ({ user_id: IO, nome_utente: 'giulia.r', nome_ospedale: 'Ospedale San Giusto', facciata: 'acciaio', stadio: 'clinica', reparti: ospedale.acquisti.map((a) => a.voce), punti: 3000, punti_storici: 900, punti_focus: 2100, livello: 15, in_classifica: false });

const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
// Un "server" finto condiviso da più contesti (due dispositivi): il documento dello stato utente.
async function apriContesto(server, { ridotto = false, ospedale } = {}) {
  const ctx = await b.newContext({ ...PROFILI[DEV], reducedMotion: ridotto ? 'reduce' : 'no-preference' });
  const d = stato(ospedale);
  // orologio spostabile: window.__off (ms) si somma a Date.now(), così si fa passare il tempo dei cantieri senza aspettare
  await ctx.addInitScript(() => { const rn = Date.now.bind(Date); window.__off = Number(sessionStorage.getItem('__off') ?? 0); Date.now = () => rn() + window.__off; });
  await ctx.addInitScript(([io, dd]) => {
    if (sessionStorage.getItem('pronto')) return; sessionStorage.setItem('pronto', '1');
    localStorage.setItem('medlymate.sessione', JSON.stringify({ access_token: 'x', refresh_token: 'y', expires_at: Math.floor(Date.now() / 1000) + 36000, utente: { id: io, email: 'prova@example.com' } }));
    localStorage.setItem('medlymate.utente', JSON.stringify(io)); localStorage.setItem('medlymate.installa', JSON.stringify({ basta: true })); localStorage.setItem('medlymate.tema', 'light');
    for (const [k, v] of Object.entries(dd)) localStorage.setItem(`medlymate.${k}`, JSON.stringify(v));
  }, [IO, d]);
  const p = await ctx.newPage(); p.errori = [];
  p.on('pageerror', (e) => p.errori.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error' && !/503|WebSocket|Failed to load resource|ERR_/i.test(m.text())) p.errori.push(m.text()); });
  await p.route('**/api/**', (r) => r.fulfill({ status: 503, body: '' }));
  await p.route('https://rrvpprlqzjbsazarjtpz.supabase.co/**', (r) => {
    const u = new URL(r.request().url()); const m = r.request().method();
    if (u.pathname.endsWith('attivazione_punti_focus')) return json(r, TT);
    if (u.pathname.includes('stato_utente')) {
      if (m === 'GET') return json(r, [{ dati: server.stato ?? d, aggiornato: server.agg ?? '2026-12-02T08:00:00Z' }]);
      try { const body = JSON.parse(r.request().postData()); const row = Array.isArray(body) ? body[0] : body; server.stato = row.dati; server.agg = new Date().toISOString(); } catch { /* corpo non JSON */ }
      return json(r, []);
    }
    if (u.pathname.endsWith('/giocatori')) return json(r, [mio(ospedale)]);
    return /rpc|rest/.test(u.pathname) ? json(r, []) : json(r, {});
  });
  return p;
}

const ospedaleSalvato = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('medlymate.ospedale')));
const scena = () => '[data-scena]';
// fa passare `ms` di tempo (si somma all'orologio dell'app) e la fa accorgere subito
const avanza = (p, ms) => p.evaluate((ms) => { window.__off = ms; sessionStorage.setItem('__off', String(ms)); document.dispatchEvent(new Event('visibilitychange')); }, ms);
const schermo = (p, x, y, z) => p.evaluate(([x, y, z]) => { const { camera, renderer } = window.__scena.diagnostica; const v = camera.position.clone().set(x, y, z).project(camera); const r = renderer.domElement.getBoundingClientRect(); return { x: r.left + ((v.x + 1) / 2) * r.width, y: r.top + ((1 - v.y) / 2) * r.height }; }, [x, y, z]);
// porta la camera su un punto della scena (coordinate x,z) a una distanza: per ingrandire. Usa la scena diagnostica (solo in prova)
const inquadra = (p, x, z, dist = 16) => p.evaluate(([x, z, dist]) => {
  const { camera, controlli } = window.__scena.diagnostica; controlli.autoRotate = false;
  controlli.minDistance = 5; controlli.maxDistance = 120;
  const dir = camera.position.clone().sub(controlli.target).normalize(); dir.y = Math.max(dir.y, 0.7); dir.normalize();
  controlli.target.set(x, 0.5, z); camera.position.copy(controlli.target).addScaledVector(dir, dist); controlli.update();
}, [x, z, dist]);
const centroGruppo = (mappa, ids) => { let x = 0, z = 0; for (const id of ids) { const c = T.centro(id, mappa[id]); x += c.x; z += c.z; } return { x: x / ids.length, z: z / ids.length }; };
const foto = async (p, nome, attesa = 450) => { await p.waitForTimeout(attesa); await p.locator(scena()).screenshot({ path: `${OUT}/${DEV}-${nome}.png` }); console.log('   foto', `${DEV}-${nome}.png`); };
const pagina = async (p, nome) => { await p.screenshot({ path: `${OUT}/${DEV}-${nome}.png` }); console.log('   foto', `${DEV}-${nome}.png`); };
const toastTesto = async (p) => (await p.locator('p[role=status]').allInnerTexts()).join(' | ');
async function apriOspedale(server, ospedale, opz = {}) {
  const A = await apriContesto(server, { ospedale, ...opz });
  await A.goto(BASE + '?prova=hospital#ospedale'); await A.waitForSelector('[data-scena] canvas', { timeout: 30000 }); await A.waitForTimeout(opz.attesa ?? 5500);
  return A;
}
// dito/mouse: pressione lunga con trascinamento senza rialzare (come collaudo-hospital-ui)
async function pressioneLunga(p, x, y, ms, poi = []) {
  if (!tocco) {
    await p.mouse.move(x, y); await p.mouse.down(); await p.waitForTimeout(ms);
    for (const q of poi) await p.mouse.move(q.x, q.y, { steps: 10 });
    return { su: () => p.mouse.up() };
  }
  const cdp = p.cdp ??= await p.context().newCDPSession(p);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }); await p.waitForTimeout(ms);
  let cx = x, cy = y;
  for (const q of poi) { for (let i = 1; i <= 10; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: cx + ((q.x - cx) * i) / 10, y: cy + ((q.y - cy) * i) / 10 }] }); cx = q.x; cy = q.y; }
  return { su: () => cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }) };
}
const inModifica = async (p) => (await p.getByRole('button', { name: 'Annulla' }).count()) > 0;

async function sinergie() {
  const ospedale = datasetSinergie();
  const coppie = coppieSinergia({ ...ospedale, progetti: [] }, Date.now());
  ok('il dataset produce coppie di sinergia dal motore', coppie.length >= 10, `${coppie.length} coppie`);
  const server = {};
  const A = await apriOspedale(server, ospedale);
  const c = centroGruppo(ospedale.mappa, RETI);
  await foto(A, 'sin-1-riposo-intera');
  await inquadra(A, c.x, c.z, 26); await foto(A, 'sin-2-riposo-zoom');
  const zona = centroGruppo(ospedale.mappa, ['radiologia', 'sala-operatoria', 'terapia-intensiva', 'cardiologia', 'pneumologia']);
  await inquadra(A, zona.x, zona.z, 15); await foto(A, 'sin-3-riposo-zoom-vicino');
  ok('nessun errore di pagina (riposo)', A.errori.length === 0, A.errori.join('|'));

  // ---- spostamento: oculistica (lontana) accanto a neurologia → sinergia nuova
  const verso = postoVicino(ospedale, 'oculistica', 'neurologia');
  const dopo = { ...ospedale, mappa: { ...ospedale.mappa, oculistica: { ...verso, quando: 2 } } };
  const nuove = coppieSinergia({ ...dopo, progetti: [] }, Date.now()).length - coppieSinergia({ ...ospedale, progetti: [] }, Date.now()).length;
  ok('spostando oculistica accanto a neurologia il motore trova una sinergia in più', nuove === 1, `posto ${JSON.stringify(verso)}`);
  const a0 = T.centro('oculistica', ospedale.mappa.oculistica), a1 = T.centro('oculistica', verso), n0 = T.centro('neurologia', ospedale.mappa.neurologia);
  const mezzo = { x: (a0.x + n0.x) / 2, z: (a0.z + n0.z) / 2 };
  await inquadra(A, mezzo.x, mezzo.z, 30);
  await foto(A, 'sin-4-prima-spostamento');
  const da = await schermo(A, a0.x, 0.9, a0.z), a = await schermo(A, a1.x, 0.9, a1.z);
  const dito = await pressioneLunga(A, da.x, da.y, 600, [a]);
  await A.waitForTimeout(500);
  ok('la pressione lunga solleva oculistica', await inModifica(A));
  await foto(A, 'sin-5-fantasma-sulle-sinergie');
  await dito.su(); await A.waitForTimeout(400);
  const msg = (await A.locator('[role=region] [role=status]').first().innerText().catch(() => '')).replace(/\s+/g, ' ');
  ok('la barra annuncia la sinergia che nascerebbe', /1 sinergia/.test(msg), msg);
  await pagina(A, 'sin-5b-pagina-barra');
  await A.getByRole('button', { name: /Sposta qui/ }).click();
  await A.waitForTimeout(120); await inquadra(A, (a1.x + n0.x) / 2, (a1.z + n0.z) / 2, 17);
  await pagina(A, 'sin-6-pagina-subito-dopo-conferma'); const t = await toastTesto(A);
  ok('compare l’avviso "Sinergia attivata"', /Sinergia attivata: Neurologia e Oculistica/.test(t), t);
  for (const ms of [150, 350, 600, 900]) await foto(A, `sin-7-attivazione-${ms}ms`, ms === 150 ? 100 : 250);
  let o = await ospedaleSalvato(A);
  ok('lo spostamento è salvato', o.mappa.oculistica.c === verso.c && o.mappa.oculistica.r === verso.r, JSON.stringify(o.mappa.oculistica));
  const prog = (o.progetti ?? []).find((p) => p.tipo === 'spostamento');
  console.log('   spostamento in corso:', prog ? `${Math.round((prog.fine - prog.inizio) / 60000)} min` : 'immediato');
  if (prog && prog.fine > Date.now()) { await avanza(A, prog.fine - Date.now() + 120000); await A.waitForTimeout(600); }
  await A.waitForTimeout(3000); await foto(A, 'sin-8-dopo-spostamento-a-riposo');
  await inquadra(A, mezzo.x, mezzo.z, 22); await foto(A, 'sin-9-dopo-spostamento-zoom');
  const n1 = await A.evaluate(() => window.__scena.diagnostica.renderer.info.render.calls);
  ok('nessun errore di pagina (spostamento)', A.errori.length === 0, A.errori.join('|'));
  await A.context().close();
}


async function cantieri() {
  const t0 = Date.now(); const ospedale = datasetCantieri(t0); const { prog, ...dati } = ospedale;
  const server = {};
  const A = await apriOspedale(server, dati);
  const stadi = () => A.evaluate(() => window.__scena.diagnostica.stato());
  const pannello = async () => (await A.locator('section[aria-labelledby=cantieri]').innerText().catch(() => '')).replace(/\s+/g, ' ');
  const cT = centroGruppo(dati.mappa, ['neurochirurgia', 'neurologia']);
  await foto(A, 'cant-1-intera');
  await inquadra(A, cT.x, cT.z, 24); await foto(A, 'cant-2-zoom-al-via');
  let st = await stadi();
  const alt = (s_, id) => s_.cantieri.find((c) => c.id === id)?.alto ?? 0;
  ok('compaiono i due cantieri', st.cantieri.length === 2, JSON.stringify(st.cantieri));
  ok('il cantiere più avanti (80%) è più alto di quello al 20%', alt(st, 'neurochirurgia') > alt(st, 'oncologia') && alt(st, 'oncologia') > 0.25, `${alt(st, 'neurochirurgia').toFixed(2)} vs ${alt(st, 'oncologia').toFixed(2)}`);
  console.log('   pannello cantieri:', await pannello());
  await pagina(A, 'cant-2b-pagina');
  const prima = alt(st, 'oncologia');
  // il tempo passa: +3 ore (neurochirurgia quasi finita, oncologia un po' più su)
  await avanza(A, 3 * 3600000); await A.waitForTimeout(900);
  st = await stadi();
  ok('dopo 3 ore il cantiere di oncologia è salito e quello di neurochirurgia è ancora aperto', alt(st, 'oncologia') > prima && st.cantieri.length === 2, `${prima.toFixed(2)} → ${alt(st, 'oncologia').toFixed(2)}`);
  await foto(A, 'cant-3-dopo-3-ore');
  await pagina(A, 'cant-3b-pagina');
  // fine dei lavori di neurochirurgia (0,2 giorni = 4,8 ore dall'inizio simulato): l'edificio cresce sul posto e nasce la sinergia con neurologia
  await avanza(A, 5 * 3600000);
  let t = ''; for (let i = 0; i < 20 && !/Sinergia attivata/.test(t); i++) { await A.waitForTimeout(100); t = await toastTesto(A); }
  await pagina(A, 'cant-4-pagina-sinergia');
  ok('la sinergia Neurologia–Neurochirurgia si accende alla fine dei lavori', /Sinergia attivata: Neuro(chirurgia e Neurologia|logia e Neurochirurgia)/.test(t), t);
  const sc = await stadi(); console.log('   animazioni al completamento:', JSON.stringify({ completamenti: sc.completamenti, lampo: sc.lampo, anelli: sc.anelli }));
  for (const ms of [100, 350, 700, 1300]) await foto(A, `cant-4-finito-${ms}ms`, ms === 100 ? 0 : 300);
  st = await stadi();
  ok('a lavori finiti il cantiere di neurochirurgia è sparito e c’è l’edificio vero', !st.cantieri.some((c) => c.id === 'neurochirurgia') && st.cantieri.some((c) => c.id === 'oncologia'), JSON.stringify(st.cantieri));
  await A.waitForTimeout(2000);
  await foto(A, 'cant-5-edificio-definitivo');
  console.log('   pannello cantieri dopo:', await pannello());
  // dopo un ricaricamento il tempo simulato e i lavori restano com'erano
  await A.reload(); await A.waitForSelector('[data-scena] canvas', { timeout: 30000 }); await A.waitForTimeout(5000);
  st = await stadi();
  ok('dopo il ricaricamento: un solo cantiere (oncologia), neurochirurgia è finita', st.cantieri.length === 1 && st.cantieri[0].id === 'oncologia', JSON.stringify(st.cantieri));
  await foto(A, 'cant-6-dopo-reload');
  const alto6 = alt(st, 'oncologia');
  // fine dei lavori anche di oncologia (+2 giorni)
  await avanza(A, 2.5 * GIORNO); await A.waitForTimeout(2500);
  st = await stadi();
  ok('a tutti i lavori finiti non ci sono più cantieri', st.cantieri.length === 0, JSON.stringify(st.cantieri));
  console.log('   pannello cantieri a fine lavori:', await pannello());
  await foto(A, 'cant-7-tutto-finito');
  ok('nessun errore di pagina (cantieri)', A.errori.length === 0, A.errori.join('|'));
  // secondo dispositivo: stessi dati, stesso avanzamento dai timestamp
  const B = await apriOspedale(server, dati, { attesa: 5500 });
  const stB = await B.evaluate(() => window.__scena.diagnostica.stato());
  ok('secondo dispositivo: stessi cantieri e stessa altezza (avanzamento dai timestamp, non dal dispositivo)', stB.cantieri.length === 2 && Math.abs(alt(stB, 'oncologia') - prima) < 0.1, JSON.stringify(stB.cantieri));
  await foto(B, 'cant-8-secondo-dispositivo');
  await A.context().close(); await B.context().close();
}
if (COSA === 'sinergie' || COSA === 'tutti') await sinergie();
if (COSA === 'cantieri' || COSA === 'tutti') await cantieri();
writeFileSync(`${OUT}/${DEV}-esiti.json`, JSON.stringify(esiti, null, 1));
console.log(esiti.filter((e) => e.ok).length + '/' + esiti.length + ' ok');
await b.close();
