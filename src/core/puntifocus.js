// MedlyPoints solo dal tempo effettivo in Focus (Fase 2, 03/12/2026): motore puro, non ancora collegato né all'app né al database.
//
// Formula: 1 punto ogni 3 minuti di studio effettivo in Focus (20 punti all'ora), per sessione, arrotondato per difetto.
// Proporzionale ai minuti: nessun bonus (materia, difficoltà, accessi, serie, timbri, sigilli, sessioni lunghe), nessun punto
// per pause, studio autonomo, ore inserite a mano o sessioni del piano spuntate.
// Scelta della velocità: simulata su cinque profili con le regole vere dell'ospedale (taratura/economia.mjs, taratura/ECONOMIA.md).
//
// Protezioni (non premi):
// - una sessione si identifica per id: lo stesso id arrivato due volte (due dispositivi, ricarica) conta una volta;
// - i minuti non possono superare la durata della sessione dai suoi timestamp;
// - i minuti sovrapposti nel tempo a sessioni già contate (altro dispositivo) contano una volta;
// - al massimo 180 minuti per sessione e 480 minuti effettivi al giorno;
// - sotto 10 minuti di studio non si guadagna nulla (aprire e chiudere Focus non paga);
// - da = istante di attivazione T: solo le sessioni iniziate a partire da T danno punti (niente retroattività).
// Il risultato è un ricalcolo sull'insieme delle sessioni, non un contatore da incrementare.

export const MINUTI_PER_PUNTO = 3;
export const FOCUS_MINIMO_MIN = 10;
export const TETTO_SESSIONE_MIN = 180;
export const TETTO_GIORNO_MIN = 480;

const MIN = 60000;
const due = (n) => String(n).padStart(2, '0');
const giornoDi = (ms) => { const d = new Date(ms); return `${d.getFullYear()}-${due(d.getMonth() + 1)}-${due(d.getDate())}`; };

// minuti di [a, b] non coperti dagli intervalli già contati (ordinati e senza sovrapposizioni)
function scoperti(a, b, coperti) {
  let libero = b - a;
  for (const [x, y] of coperti) { const o = Math.min(b, y) - Math.max(a, x); if (o > 0) libero -= o; }
  return libero;
}

export function puntiFocus(sessioni = [], { da = 0 } = {}) {
  const perId = new Map();
  for (const x of sessioni ?? []) {
    if (!x || !x.id || !Number.isFinite(x.inizio) || !Number.isFinite(x.fine) || x.fine <= x.inizio) continue;
    if (!(x.studioMin > 0) || x.inizio < da) continue;
    if (!perId.has(x.id)) perId.set(x.id, x);
  }
  const ordine = [...perId.values()].sort((p, q) => p.inizio - q.inizio || (p.id < q.id ? -1 : 1));
  const coperti = []; const perGiorno = new Map(); const out = [];
  for (const x of ordine) {
    const durataMin = (x.fine - x.inizio) / MIN;
    const libero = scoperti(x.inizio / MIN, x.fine / MIN, coperti);
    let minuti = Math.min(x.studioMin, durataMin, libero, TETTO_SESSIONE_MIN);
    coperti.push([x.inizio / MIN, x.fine / MIN]);
    const giorno = x.data ?? giornoDi(x.inizio);
    const gia = perGiorno.get(giorno) ?? 0;
    minuti = Math.max(0, Math.min(minuti, TETTO_GIORNO_MIN - gia));
    minuti = Math.floor(minuti + 1e-9);
    if (minuti < FOCUS_MINIMO_MIN) continue;
    perGiorno.set(giorno, gia + minuti);
    out.push({ id: x.id, giorno, minuti, punti: Math.floor(minuti / MINUTI_PER_PUNTO) });
  }
  return { totale: out.reduce((t, x) => t + x.punti, 0), minuti: out.reduce((t, x) => t + x.minuti, 0), sessioni: out, perGiorno: Object.fromEntries(perGiorno) };
}
