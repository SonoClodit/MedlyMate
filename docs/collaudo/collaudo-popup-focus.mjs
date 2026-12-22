// Collaudo dei popup di Focus: obiettivo raggiunto (e i due passi dopo), fine studio e fine pausa nei cicli,
// domanda "Stavi studiando?" dopo un'assenza. Le sessioni sono scritte nel localStorage con timestamp nel passato,
// così la tappa è già scattata al caricamento (Chromium emulato: non è Safari, niente audio su iOS).
// Uso: node collaudo-popup-focus.mjs. Richiede la build servita su URL (default http://localhost:4173/).
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { mkdirSync } from 'node:fs';
const BASE = process.env.URL ?? 'http://localhost:4173/';
const OUT = '/tmp/claude-0/-home-user-MedlyMate/4d83d188-8f6a-5ea8-8be3-2ca1be2e9f98/scratchpad/collaudo-popup-focus';
mkdirSync(OUT, { recursive: true });
const IO = '11111111-1111-1111-1111-111111111111';
const MIN = 60_000;
const ora = Date.now();
const att = { esameId: 'IMMUNOLOGIA', argomento: 'Risposta adattativa', bloccoId: null };
const json = (r, b, s = 200) => r.fulfill({ status: s, contentType: 'application/json', body: JSON.stringify(b) });
const esiti = [];
const ok = (nome, v, extra = '') => { esiti.push({ nome, ok: !!v }); console.log(v ? 'PASS' : 'FAIL', nome, extra); };
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });

async function apri(nome, focus, extra = {}) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  await ctx.addInitScript(([io, sess, extra]) => {
    if (sessionStorage.getItem('pronto')) return; sessionStorage.setItem('pronto', '1');
    localStorage.setItem('medlymate.sessione', JSON.stringify({ access_token: 'x', refresh_token: 'y', expires_at: Math.floor(Date.now() / 1000) + 36000, utente: { id: io, email: 'prova@example.com' } }));
    localStorage.setItem('medlymate.utente', JSON.stringify(io)); localStorage.setItem('medlymate.installa', JSON.stringify({ basta: true })); localStorage.setItem('medlymate.tema', 'light');
    localStorage.setItem('medlymate.impostazioni', JSON.stringify({ configurato: true, corso: 'medicina', anno: 2, gamification: true }));
    localStorage.setItem('medlymate.focus', JSON.stringify(sess));
    for (const [k, v] of Object.entries(extra)) localStorage.setItem(`medlymate.${k}`, JSON.stringify(v));
  }, [IO, focus, extra]);
  const p = await ctx.newPage();
  p.errori = [];
  p.on('pageerror', (e) => p.errori.push(e.message));
  await p.route('**/api/**', (r) => r.fulfill({ status: 503, body: '' }));
  await p.route('https://rrvpprlqzjbsazarjtpz.supabase.co/**', (r) => json(r, []));
  await p.goto(`${BASE}#focus`, { waitUntil: 'networkidle' }).catch(() => {});
  await p.waitForTimeout(1500);
  return { p, ctx, nome };
}
const visibile = (p, testo) => p.getByText(testo, { exact: false }).first().isVisible().catch(() => false);
async function scatta(p, nome) { await p.screenshot({ path: `${OUT}/${nome}.png` }); }

// 1. Obiettivo raggiunto: 50 minuti di studio, obiettivo 50
{
  const inizio = ora - 51 * MIN;
  const { p, ctx } = await apri('obiettivo', { id: 'o1', modo: 'programmato', obiettivoMin: 50, ciclo: null, stato: 'attiva', inizio, fine: null, ultimoSegno: ora, cambi: 0, avvisate: [], segmenti: [{ tipo: 'studio', da: inizio, a: null, ...att }] });
  ok('obiettivo: popup "Obiettivo raggiunto" con Termina e Continua comunque', await visibile(p, 'Obiettivo raggiunto') && await visibile(p, 'Continua comunque'));
  await scatta(p, '1-obiettivo');
  await p.getByRole('button', { name: 'Continua comunque' }).click().catch(() => {});
  await p.waitForTimeout(400);
  ok('obiettivo: "Continua comunque" porta a "Continua con…" o "Cambia materia"', await visibile(p, 'Continui a studiare?') && (await visibile(p, 'Cambia materia')));
  await scatta(p, '1b-obiettivo-continua');
  p.errori.length && console.log('  errori in pagina:', p.errori.slice(0, 3));
  await ctx.close();
}

// 2. Cicli: 25 minuti di studio, poi la pausa è dovuta
{
  const inizio = ora - 26 * MIN;
  const { p, ctx } = await apri('cicli-studio', { id: 'c1', modo: 'cicli', obiettivoMin: null, ciclo: { studioMin: 25, pausaMin: 5 }, stato: 'attiva', inizio, fine: null, ultimoSegno: ora, cambi: 0, avvisate: [], segmenti: [{ tipo: 'studio', da: inizio, a: null, ...att }] });
  ok('cicli: a fine studio "È iniziata la pausa", la pausa la metti tu', await visibile(p, 'È iniziata la pausa'));
  await scatta(p, '2-cicli-inizio-pausa');
  await ctx.close();
}

// 3. Cicli: 5 minuti di pausa, la pausa è finita
{
  const inizio = ora - 31 * MIN;
  const { p, ctx } = await apri('cicli-fine-pausa', { id: 'c2', modo: 'cicli', obiettivoMin: null, ciclo: { studioMin: 25, pausaMin: 5 }, stato: 'pausa', inizio, fine: null, ultimoSegno: ora - 6 * MIN, cambi: 0, avvisate: [], segmenti: [{ tipo: 'studio', da: inizio, a: ora - 26 * MIN, ...att }, { tipo: 'pausa', da: ora - 26 * MIN, a: null }] });
  ok('cicli: a fine pausa "È finita la pausa", senza domande', await visibile(p, 'È finita la pausa') && !(await visibile(p, 'Stavi studiando?')));
  await scatta(p, '3-cicli-fine-pausa');
  await ctx.close();
}

// 4. Assenza di 10 minuti in studio: domanda "Stavi studiando?"
{
  const inizio = ora - 30 * MIN;
  const { p, ctx } = await apri('assenza', { id: 'a1', modo: 'libero', obiettivoMin: null, ciclo: null, stato: 'attiva', inizio, fine: null, ultimoSegno: ora - 10 * MIN, cambi: 0, avvisate: [], segmenti: [{ tipo: 'studio', da: inizio, a: null, ...att }] });
  ok('assenza di 10 minuti: chiede "Stavi studiando?"', await visibile(p, 'Stavi studiando?'));
  await scatta(p, '4-assenza');
  await ctx.close();
}

// 5. Assenza di 3 minuti: non chiede nulla (sotto la soglia di 5)
{
  const inizio = ora - 30 * MIN;
  const { p, ctx } = await apri('assenza-breve', { id: 'a2', modo: 'libero', obiettivoMin: null, ciclo: null, stato: 'attiva', inizio, fine: null, ultimoSegno: ora - 3 * MIN, cambi: 0, avvisate: [], segmenti: [{ tipo: 'studio', da: inizio, a: null, ...att }] });
  ok('assenza di 3 minuti: non chiede nulla', !(await visibile(p, 'Stavi studiando?')));
  await ctx.close();
}

// 6. Studio libero: 5 ore sulla stessa materia, ore di oggi completate (nel piano la quota è finita)
{
  const inizio = ora - 300 * MIN;
  // un appello nel prossimo anno, così Immunologia ha una quota di oggi nel piano
  const appelli = { 'medicina|2': { IMMUNOLOGIA: { appelli: ['2026-12-30'], scelto: '2026-12-30' } } };
  const { p, ctx } = await apri('libero-ore-complete', { id: 'l1', modo: 'libero', obiettivoMin: null, ciclo: null, stato: 'attiva', inizio, fine: null, ultimoSegno: ora, cambi: 0, avvisate: [], segmenti: [{ tipo: 'studio', da: inizio, a: null, ...att }] }, { appelli });
  ok('libero: "Ore di oggi completate" con "Vuoi continuare?"', await visibile(p, 'Ore di oggi completate') && await visibile(p, 'Vuoi continuare'));
  await scatta(p, '6-libero-ore-complete');
  await ctx.close();
}

// 7. Pausa con una materia in attesa (cambio fatto in pausa): la scelta è visibile, si può annullare
{
  const inizio = ora - 30 * MIN;
  const altra = { esameId: 'MICROBIOLOGIA', argomento: '', bloccoId: null };
  const { p, ctx } = await apri('pausa-in-attesa', { id: 'p1', modo: 'libero', obiettivoMin: null, ciclo: null, stato: 'pausa', inizio, fine: null, ultimoSegno: ora - 4 * MIN, cambi: 0, prossima: altra, avvisate: [], segmenti: [{ tipo: 'studio', da: inizio, a: ora - 26 * MIN, ...att }, { tipo: 'pausa', da: ora - 26 * MIN, a: null }] });
  ok('pausa con materia in attesa: "Dopo la pausa" e "Riprendi con…"', await visibile(p, 'Dopo la pausa') && (await p.locator('[aria-label^="Riprendi con"]').count()) > 0);
  await scatta(p, '7-pausa-in-attesa');
  await p.getByRole('button', { name: 'Annulla il cambio' }).click().catch(() => {});
  await p.waitForTimeout(400);
  ok('pausa con materia in attesa: "Annulla il cambio" la toglie', !(await visibile(p, 'Dopo la pausa')));
  await ctx.close();
}

await b.close();
const passati = esiti.filter((e) => e.ok).length;
console.log(`\n${passati} su ${esiti.length} controlli passati`);
process.exit(passati === esiti.length ? 0 : 1);
