// Simulazione dell'economia dell'ospedale con i MedlyPoints solo da Focus (03/12/2026).
// Usa il catalogo vero (src/core/ospedale.js), la regola degli stadi per principali (src/core/progressione.js) e la formula di
// src/core/puntifocus.js. Studenti simulati settimana per settimana, con assenze casuali (seme fisso: risultati ripetibili).
// Uso: node taratura/economia.mjs
import { REPARTI, STADI } from '../src/core/ospedale.js';
import { principali, stadioRaggiunto, completato, prerequisitoSoddisfatto } from '../src/core/progressione.js';
import { MINUTI_PER_PUNTO } from '../src/core/puntifocus.js';

export const PROFILI = {
  saltuario: { oreFocus: 3, assenze: 0.25 },
  leggero: { oreFocus: 5, assenze: 0.15 },
  'regolare discontinuo': { oreFocus: 9, assenze: 0.2 },
  'regolare costante': { oreFocus: 9, assenze: 0.02 },
  intenso: { oreFocus: 20, assenze: 0.05 },
};
const SETTIMANE_ANNO = 40; // l'anno accademico ha pause: le settimane con studio sono circa 40

const rng = (s) => () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
const oreSettimana = (p, r) => (r() < p.assenze ? p.oreFocus * 0.1 : Math.max(0, p.oreFocus * (0.7 + 0.6 * r())));
const si = (id) => STADI.findIndex((s) => s.id === id);

// Settimane per costruire i 22 principali e, dopo, tutto il catalogo. Si compra sempre il principale più economico disponibile.
export function simulaStudente(profilo, { minutiPerPunto = MINUTI_PER_PUNTO, passoLivello = 200, scalaPrezzi = 1, corso = 'medicina', seme = 1, massimo = 700 } = {}) {
  const r = rng(seme); const P = principali(corso);
  let guadagnati = 0, spesi = 0, settP = null, sett41 = null; const costruiti = [];
  for (let w = 1; w <= massimo; w++) {
    guadagnati += oreSettimana(profilo, r) * (60 / minutiPerPunto);
    const livello = 1 + Math.floor(guadagnati / passoLivello);
    for (;;) {
      const st = stadioRaggiunto(costruiti, livello, corso);
      const scelta = REPARTI.filter((x) => !costruiti.includes(x.id) && si(x.stadio) <= st && prerequisitoSoddisfatto(x.id, costruiti) && (P.includes(x.id) || settP !== null))
        .sort((a, b) => (P.includes(b.id) - P.includes(a.id)) || a.costo - b.costo)
        .find((x) => guadagnati - spesi >= x.costo * scalaPrezzi);
      if (!scelta) break;
      spesi += scelta.costo * scalaPrezzi; costruiti.push(scelta.id);
      if (settP === null && completato(costruiti, corso)) settP = w;
    }
    if (costruiti.length === REPARTI.length) { sett41 = w; break; }
  }
  return { settP, sett41 };
}

const percentile = (a, q) => { const b = a.filter(Number.isFinite).sort((x, y) => x - y); return b.length ? b[Math.min(b.length - 1, Math.floor(q * b.length))] : Infinity; };
export function simulaProfilo(profilo, opzioni = {}, N = 200, corso = 'medicina') {
  const a = [], b = [];
  for (let i = 1; i <= N; i++) { const x = simulaStudente(profilo, { ...opzioni, corso, seme: i }); a.push(x.settP ?? Infinity); b.push(x.sett41 ?? Infinity); }
  const anni = (w) => w / SETTIMANE_ANNO;
  return { principali50: anni(percentile(a, 0.5)), principali90: anni(percentile(a, 0.9)), tutti50: anni(percentile(b, 0.5)), tutti90: anni(percentile(b, 0.9)) };
}

if (process.argv[1]?.endsWith('economia.mjs')) {
  const f = (x) => (Number.isFinite(x) ? x.toFixed(1) : '>17');
  for (const m of [2, 3, 4, 5, 6]) {
    console.log(`\n1 punto ogni ${m} minuti (${60 / m} punti/ora), prezzi attuali, livello da 200 punti — anni di studio (40 settimane l'anno)`);
    console.log('profilo (ore Focus/sett.)'.padEnd(30), 'Policlinico p50', 'p90', '| tutti i 41 p50', 'p90');
    for (const [nome, p] of Object.entries(PROFILI)) {
      const x = simulaProfilo(p, { minutiPerPunto: m });
      console.log(`${nome} (${p.oreFocus} h)`.padEnd(30), f(x.principali50).padStart(14), f(x.principali90).padStart(4), '|', f(x.tutti50).padStart(14), f(x.tutti90).padStart(4));
    }
  }
}
