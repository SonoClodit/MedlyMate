// MedlyPoints solo dal tempo effettivo in Focus (Fase 2, 03/12/2026): motore puro, non ancora collegato né all'app né al database.
//
// Formula: 1 punto ogni 3 minuti di studio effettivo in Focus (20 punti all'ora). I minuti delle sessioni valide si cumulano e si
// arrotonda per difetto una volta sola sul totale: nessun resto si perde sessione per sessione.
// Proporzionale ai minuti: nessun bonus (materia, difficoltà, accessi, serie, timbri, sigilli, sessioni lunghe), nessun punto
// per pause, studio autonomo, ore inserite a mano o sessioni del piano spuntate.
// Scelta della velocità: simulata su cinque profili con le regole vere dell'ospedale (taratura/economia.mjs, taratura/ECONOMIA.md).
//
// Protezioni (non premi):
// - una sessione si identifica per id: lo stesso id arrivato due volte (due dispositivi, ricarica) conta una volta;
// - i minuti non possono superare la durata della sessione dai suoi timestamp;
// - la parte di una sessione sovrapposta nel tempo a sessioni già contate (altro dispositivo) conta una volta (anche se la
//   sovrapposizione è parziale: si tiene la quota di studio proporzionale al tempo non coperto);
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

// minuti di [a, b] non coperti dagli intervalli già contati (si uniscono le sovrapposizioni tra loro: servono solo i minuti liberi)
function scoperti(a, b, coperti) {
  const dentro = coperti.map(([x, y]) => [Math.max(a, x), Math.min(b, y)]).filter(([x, y]) => y > x).sort((p, q) => p[0] - q[0]);
  let occupato = 0, fine = -Infinity;
  for (const [x, y] of dentro) { const da = Math.max(x, fine); if (y > da) occupato += y - da; fine = Math.max(fine, y); }
  return (b - a) - occupato;
}
const arrotonda = (x) => Math.round(x * 1000) / 1000;   // millesimi di minuto: stesso risultato in JavaScript e in SQL

export function puntiFocus(sessioni = [], { da = 0 } = {}) {
  const perId = new Map();
  for (const x of sessioni ?? []) {
    if (!x || !x.id || !Number.isFinite(x.inizio) || !Number.isFinite(x.fine) || x.fine <= x.inizio) continue;
    if (!(x.studioMin > 0) || x.inizio < da) continue;
    if (!perId.has(x.id)) perId.set(x.id, x);
  }
  const ordine = [...perId.values()].sort((p, q) => p.inizio - q.inizio || (p.id < q.id ? -1 : 1));
  const coperti = []; const perGiorno = new Map(); const out = [];
  let cumulati = 0;
  for (const x of ordine) {
    const durataMin = (x.fine - x.inizio) / MIN;
    // una sessione è valida se, da sola, ha almeno 10 minuti di studio (entro durata e tetto della sessione)
    const proprio = Math.min(x.studioMin, durataMin, TETTO_SESSIONE_MIN);
    const libero = scoperti(x.inizio / MIN, x.fine / MIN, coperti);
    coperti.push([x.inizio / MIN, x.fine / MIN]);
    if (proprio < FOCUS_MINIMO_MIN) continue;
    // sovrapposizione parziale con sessioni già contate (altro dispositivo): conta solo la parte di tempo non coperta, in proporzione
    let minuti = arrotonda(proprio * (libero / durataMin));
    const giorno = x.data ?? giornoDi(x.inizio);
    const gia = perGiorno.get(giorno) ?? 0;
    minuti = Math.max(0, Math.min(minuti, TETTO_GIORNO_MIN - gia));
    if (minuti <= 0) continue;
    perGiorno.set(giorno, arrotonda(gia + minuti));
    // i minuti si cumulano: l'arrotondamento per difetto si fa una volta sola sul totale, così nessun resto va perso
    const prima = Math.floor(cumulati / MINUTI_PER_PUNTO + 1e-9);
    cumulati = arrotonda(cumulati + minuti);
    const dopo = Math.floor(cumulati / MINUTI_PER_PUNTO + 1e-9);
    out.push({ id: x.id, giorno, minuti, punti: dopo - prima });
  }
  return { totale: Math.floor(cumulati / MINUTI_PER_PUNTO + 1e-9), minuti: cumulati, sessioni: out, perGiorno: Object.fromEntries(perGiorno) };
}

// Quanto vale una sessione per il saldo: la differenza del totale cumulativo con e senza di lei (stesso motore, stesse protezioni).
// Serve al riepilogo di Focus e al turno: mai minuti / 3 sessione per sessione. Una sessione con lo stesso id già archiviata non conta due volte.
export function puntiMarginali(sessioni = [], nuova, { da = 0 } = {}) {
  if (!nuova) return 0;
  const altre = (sessioni ?? []).filter((x) => x && x.id !== nuova.id);
  return puntiFocus([...altre, nuova], { da }).totale - puntiFocus(altre, { da }).totale;
}

// Quanto può valere lo studio che resta, se fatto tutto in Focus a partire da adesso.
export function puntiPrevisti(sessioni, minuti, adesso, opzioni) {
  if (!(minuti > 0)) return 0;
  return puntiMarginali(sessioni, { id: 'previsto', inizio: adesso, fine: adesso + minuti * 60000, studioMin: minuti }, opzioni);
}
