// Prototipo della nuova distribuzione. Minuti interi, funzione pura.
import { addDays, daysBetween } from '../../src/core/dates.js';
import { giorniRipasso, ripassoPrevistoMin } from '../../src/core/ripasso.js';
export const MIN = 90, DUE = 180;
const PRIO = { leggero: 0.8, normale: 1, pesante: 1.25 };
// Ripasso pieno (1 h/CFU) se non costa ore di studio a nessuno, altrimenti il minimo (30 min/CFU).
export function nuovoPiano(a) {
  const minimo = calcola({ ...a, parte: 0.5 }), pieno = calcola({ ...a, parte: 1 });
  const tot = p => p.rischi.reduce((t, r) => t + r[1], 0) + p.ripassoCorto.length;
  return tot(pieno) <= tot(minimo) ? pieno : minimo;
}
function calcola({ esami, oggi, giorni, parte }) {
  const E = esami.filter(e => e.data > oggi).sort((a, b) => a.data < b.data ? -1 : a.data > b.data ? 1 : a.id < b.id ? -1 : 1);
  const cap = new Map(giorni), date = [...cap.keys()], out = [], rischi = [], ripassoCorto = [];
  // 1. ripasso minimo, dall'ultimo giorno all'indietro
  for (const e of E) {
    let r = e.ripMin = Math.max(60, Math.round(ripassoPrevistoMin(e.cfu, e.cfuPratici) * parte));
    const dal = addDays(e.data, -giorniRipasso(e.cfu, e.cfuPratici));
    for (const d of date.filter(d => d >= dal && d < e.data).reverse()) {
      if (r <= 0) break;
      const m = Math.min(r, cap.get(d)); if (m < Math.min(60, r)) continue;
      out.push({ id: e.id, d, m, t: 'ripasso' }); cap.set(d, cap.get(d) - m); r -= m;
    }
    if (r > 0) ripassoCorto.push([e.id, r]);
  }
  // 2. quello che entra, dal primo appello
  const res = new Map(), capPrima = F => date.reduce((t, d) => t + (d < F ? cap.get(d) : 0), 0);
  let presi = 0;
  for (const e of E) { const c = Math.max(0, Math.min(e.residuo, capPrima(e.data) - presi)); res.set(e.id, c); presi += c; }
  // margine: quanti minuti posso dare a e nel giorno d senza far saltare appelli precedenti
  const margine = (e, d) => { let min = Infinity, acc = 0;
    for (const x of E) { if (x.data <= d) continue; if (x.data >= e.data) break; acc += res.get(x.id);
      min = Math.min(min, date.reduce((t, g) => t + (g >= d && g < x.data ? cap.get(g) : 0), 0) - acc); } return Math.max(0, min); };
  const media = E.reduce((t, e) => t + e.cfu, 0) / (E.length || 1), ultimo = new Map();
  const peso = e => Math.min(1.25, Math.max(0.8, Math.sqrt(e.cfu / media))) * PRIO[e.diff ?? 'normale'];
  const metti = (e, d, m) => { if (m <= 0) return; const q = out.find(b => b.id === e.id && b.d === d && b.t === 'studio'); if (q) q.m += m; else out.push({ id: e.id, d, m, t: 'studio' });
    cap.set(d, cap.get(d) - m); res.set(e.id, res.get(e.id) - m); ultimo.set(e.id, d); };
  for (const d of date) {
    const c = cap.get(d); if (c < 30) continue;
    const punti = e => res.get(e.id) / daysBetween(d, e.data) * peso(e);
    const ap = E.filter(e => e.data > d && res.get(e.id) > 0 && margine(e, d) >= Math.min(MIN, res.get(e.id), c)).sort((a, b) => punti(b) - punti(a));
    if (!ap.length) continue;
    const attesa = e => daysBetween(ultimo.get(e.id) ?? addDays(oggi, -1), d);
    let p = ap[0]; const altri = ap.slice(1).sort((a, b) => punti(b) * attesa(b) - punti(a) * attesa(a)); let s = altri[0];
    if (c < DUE) { if (s && attesa(s) >= 3) p = s; s = null; }
    let ms = 0;
    if (s) { ms = Math.max(MIN, Math.round(c / 3 / 30) * 30); ms = Math.min(ms, margine(s, d), res.get(s.id)); if (res.get(s.id) - ms < MIN && res.get(s.id) <= c - MIN) ms = Math.min(res.get(s.id), margine(s, d)); if (ms < MIN && ms < res.get(s.id)) ms = 0; }
    let mp = Math.min(c - ms, res.get(p.id), margine(p, d));
    if (res.get(p.id) - mp > 0 && res.get(p.id) - mp < MIN && mp - MIN >= MIN) mp -= MIN - (res.get(p.id) - mp);
    metti(p, d, mp); if (s) metti(s, d, Math.min(ms, margine(s, d)));
    // resto della giornata: prima chi è già in giornata, poi un'altra materia se ci stanno 90 minuti
    for (const e of [p, s, ...ap].filter(Boolean)) { const l = cap.get(d); const gia = out.some(b => b.id === e.id && b.d === d && b.t === 'studio');
      const k = Math.min(l, res.get(e.id), margine(e, d)); if (k > 0 && (gia || k >= MIN || k === res.get(e.id))) metti(e, d, k); }
  }
  // 3. avanzi: dovunque ci sia posto prima dell'appello
  for (const e of E) for (const d of date.filter(d => d < e.data)) { const k = Math.min(cap.get(d), res.get(e.id)); if (k > 0) metti(e, d, k); }
  for (const e of E) { const f = out.filter(b => b.id === e.id && b.t === 'studio').reduce((t, b) => t + b.m, 0); if (f < e.residuo) rischi.push([e.id, e.residuo - f]); }
  // 4. ripasso in più dopo l'ultimo studio, fino a 2 h per CFU
  for (const e of E) { if (rischi.some(r => r[0] === e.id)) continue;
    let r = 2 * ripassoPrevistoMin(e.cfu, e.cfuPratici) - e.ripMin; const fine = out.filter(b => b.id === e.id && b.t === 'studio').map(b => b.d).sort().at(-1) ?? '';
    const dal = addDays(e.data, -giorniRipasso(e.cfu, e.cfuPratici));
    for (const d of date.filter(d => d >= dal && d > fine && d < e.data).reverse()) { const m = Math.min(r, cap.get(d)); if (m < 30) continue;
      const q = out.find(b => b.id === e.id && b.d === d && b.t === 'ripasso'); if (q) q.m += m; else if (m >= 60) out.push({ id: e.id, d, m, t: 'ripasso' }); else continue; cap.set(d, cap.get(d) - m); r -= m; } }
  return { out, rischi, ripassoCorto };
}
