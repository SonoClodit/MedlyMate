// Terreno dell'ospedale con posizionamento libero su griglia (sostituisce le 9 zone con slot numerati, 03/12/2026).
// Il terreno è una griglia di CELLE x CELLE; ogni reparto ha un ingombro (larghezza × profondità in celle, ruotabile di 90°) e sta dove
// lo studente lo mette, purché la posizione sia valida: dentro l'area edificabile, fuori dal corpo dell'ospedale e dal viale d'ingresso,
// senza sovrapposizioni e senza chiudere l'accesso a nessun edificio. Dati puri: la scena 3D e il server leggono le stesse regole.
// Posizione = { c, r, rot }: c, r = colonna e riga (intere) dell'angolo in alto a sinistra dell'ingombro, rot = 0 | 1 (1 = ruotato di 90°).
import { REPARTI, SPECIALI, STADI } from './ospedale.js';
import { ZONE, zonaDi } from './progressione.js';

export const CELLE = 32;                       // il terreno è CELLE × CELLE; una cella = 1 unità della scena 3D
export const META = CELLE / 2;                 // coordinate della scena: x = c − META, z = r − META (il centro del terreno è l'origine)
export const AREA = { c0: 1, r0: 1, c1: CELLE - 1, r1: CELLE - 1 };           // area edificabile (c1, r1 esclusi): resta una cornice di giardino
export const CORPO = { c0: META - 7, r0: META - 5, c1: META + 7, r1: META + 6 };                         // il corpo dell'ospedale con ali, torre e piazzale: non edificabile
export const INGRESSO = { c0: META - 2, r0: META + 6, c1: META + 2, r1: CELLE };                 // il viale d'ingresso davanti al corpo: percorribile, non edificabile
export const FISSI = ['giardino', 'eliporto'];                                 // il giardino fa da cornice al terreno e l'eliporto sta sulla torre: non occupano celle

const PER_STADIO = [{ w: 2, h: 2 }, { w: 2, h: 2 }, { w: 3, h: 2 }, { w: 3, h: 2 }, { w: 3, h: 3 }, { w: 3, h: 3 }];
const SPECIALE = { 'aula-studio-gruppo': { w: 3, h: 2 }, caffetteria: { w: 2, h: 2 }, 'sala-congressi': { w: 4, h: 3 } };

const indiceStadio = (id) => STADI.findIndex((s) => s.id === id);
// Ingombro di un reparto: più grande per gli stadi alti (più importanti); null per giardino ed eliporto.
export function ingombroDi(id) {
  if (FISSI.includes(id)) return null;
  if (SPECIALE[id]) return SPECIALE[id];
  const r = REPARTI.find((x) => x.id === id);
  return r ? PER_STADIO[Math.max(0, indiceStadio(r.stadio))] : null;
}
export const dimensioni = (id, rot = 0) => { const g = ingombroDi(id); return !g ? null : rot ? { w: g.h, h: g.w } : g; };
export const rettangolo = (id, p) => { const d = dimensioni(id, p.rot ?? 0); return { c0: p.c, r0: p.r, c1: p.c + d.w, r1: p.r + d.h }; };
export const centro = (id, p) => { const q = rettangolo(id, p); return { x: (q.c0 + q.c1) / 2 - META, z: (q.r0 + q.r1) / 2 - META }; };
export const posizioneValidaTipo = (p) => Boolean(p) && Number.isInteger(p.c) && Number.isInteger(p.r) && (p.rot === 0 || p.rot === 1 || p.rot === undefined);
export const normalizza = (p) => ({ c: p.c, r: p.r, rot: p.rot ? 1 : 0 });
export const chiavePos = (p) => `${p.c},${p.r},${p.rot ? 1 : 0}`;

const incrocia = (a, b) => a.c0 < b.c1 && b.c0 < a.c1 && a.r0 < b.r1 && b.r0 < a.r1;
const dentro = (q, a) => q.c0 >= a.c0 && q.r0 >= a.r0 && q.c1 <= a.c1 && q.r1 <= a.r1;
const ASSE = (a0, a1, b0, b1) => Math.max(0, b0 - a1, a0 - b1);
// distanza in celle tra due ingombri (0 = si toccano)
export const distanzaRett = (a, b) => Math.max(ASSE(a.c0, a.c1, b.c0, b.c1), ASSE(a.r0, a.r1, b.r0, b.r1));

// Le regole "dure": mai due edifici sulla stessa cella, mai fuori area né sul corpo o sul viale. Valgono sempre, anche per i dati letti da altri dispositivi.
export function liberoDuro(id, p, altri) {
  if (!ingombroDi(id)) return { ok: false, codice: 'tipo', motivo: 'Questo reparto non si sposta' };
  if (!posizioneValidaTipo(p)) return { ok: false, codice: 'tipo', motivo: 'Posizione non valida' };
  const q = rettangolo(id, p);
  if (!dentro(q, AREA)) return { ok: false, codice: 'fuori', motivo: 'Fuori dall’area edificabile' };
  if (incrocia(q, CORPO)) return { ok: false, codice: 'ostacolo', motivo: 'Qui c’è il corpo dell’ospedale' };
  if (incrocia(q, INGRESSO)) return { ok: false, codice: 'ostacolo', motivo: 'Qui passa il viale d’ingresso' };
  const altro = altri.find((x) => x.id !== id && incrocia(q, x));
  if (altro) return { ok: false, codice: 'occupato', motivo: 'Posto già occupato', con: altro.id };
  return { ok: true, codice: 'ok', motivo: '' };
}

// Percorsi: ogni edificio deve avere almeno una cella libera accanto, raggiungibile dal viale d'ingresso camminando sulle celle libere.
function celleLibere(rett) {
  const occ = new Set();
  const segna = (q) => { for (let r = q.r0; r < q.r1; r++) for (let c = q.c0; c < q.c1; c++) occ.add(r * CELLE + c); };
  segna(CORPO); rett.forEach(segna);
  return occ;
}
export function accessoGarantito(rett) {
  const occ = celleLibere(rett);
  const visto = new Set();
  const coda = [];
  for (let r = INGRESSO.r0; r < INGRESSO.r1; r++) for (let c = INGRESSO.c0; c < INGRESSO.c1; c++) { visto.add(r * CELLE + c); coda.push([c, r]); }
  while (coda.length) {
    const [c, r] = coda.pop();
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = c + dc, y = r + dr;
      if (x < 0 || y < 0 || x >= CELLE || y >= CELLE) continue;
      const k = y * CELLE + x;
      if (visto.has(k) || occ.has(k)) continue;
      visto.add(k); coda.push([x, y]);
    }
  }
  const raggiungibile = (c, r) => c >= 0 && r >= 0 && c < CELLE && r < CELLE && visto.has(r * CELLE + c);
  return rett.every((q) => {
    for (let c = q.c0; c < q.c1; c++) if (raggiungibile(c, q.r0 - 1) || raggiungibile(c, q.r1)) return true;
    for (let r = q.r0; r < q.r1; r++) if (raggiungibile(q.c0 - 1, r) || raggiungibile(q.c1, r)) return true;
    return false;
  });
}

// I sentieri: per ogni edificio il cammino più breve dal viale d'ingresso a una cella libera accanto a lui (a parità: riga, poi colonna), tutti insieme
// formano la rete di collegamenti che la scena disegna. Dipende solo dalle posizioni, quindi è uguale su ogni dispositivo. Un edificio senza
// accesso resta in `isolati` (non si nasconde). `rett` = [{ id, c0, r0, c1, r1 }].
const VICINI = [[0, -1], [1, 0], [0, 1], [-1, 0]];
export function percorsi(rett) {
  const occ = celleLibere(rett);
  const dist = new Map(); const padre = new Map(); const coda = [];
  const k = (c, r) => r * CELLE + c;
  for (let r = INGRESSO.r0; r < INGRESSO.r1; r++) for (let c = INGRESSO.c0; c < INGRESSO.c1; c++) { dist.set(k(c, r), 0); coda.push([c, r]); }
  for (let i = 0; i < coda.length; i++) {
    const [c, r] = coda[i];
    for (const [dc, dr] of VICINI) {
      const x = c + dc, y = r + dr;
      if (x < 0 || y < 0 || x >= CELLE || y >= CELLE || dist.has(k(x, y)) || occ.has(k(x, y))) continue;
      dist.set(k(x, y), dist.get(k(c, r)) + 1); padre.set(k(x, y), k(c, r)); coda.push([x, y]);
    }
  }
  const celle = new Set(); const isolati = [];
  for (const q of [...rett].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))) {
    let meglio = null;
    const prova = (c, r) => { const d = dist.get(k(c, r)); if (c < 0 || r < 0 || c >= CELLE || r >= CELLE || d === undefined) return; if (!meglio || d < meglio.d || (d === meglio.d && (r < meglio.r || (r === meglio.r && c < meglio.c)))) meglio = { c, r, d }; };
    for (let c = q.c0; c < q.c1; c++) { prova(c, q.r0 - 1); prova(c, q.r1); }
    for (let r = q.r0; r < q.r1; r++) { prova(q.c0 - 1, r); prova(q.c1, r); }
    if (!meglio) { isolati.push(q.id); continue; }
    for (let v = k(meglio.c, meglio.r); v !== undefined && dist.get(v) > 0; v = padre.get(v)) celle.add(v);
  }
  return { celle: [...celle].sort((a, b) => a - b).map((v) => ({ c: v % CELLE, r: Math.floor(v / CELLE) })), isolati };
}

// Validazione completa per una nuova posizione o uno spostamento: regole dure + accesso. `altri` = ingombri degli altri edifici ({ id, c0, r0, c1, r1 }).
export function validaPosizione(id, p, altri) {
  const d = liberoDuro(id, p, altri);
  if (!d.ok) return d;
  const q = { id, ...rettangolo(id, p) };
  if (!accessoGarantito([...altri.filter((x) => x.id !== id), q])) return { ok: false, codice: 'accesso', motivo: 'Chiuderebbe il passaggio a un reparto' };
  return { ok: true, codice: 'ok', motivo: '' };
}

// Distanza minima (in celle libere) tra un nuovo reparto e gli altri: vale solo per i NUOVI posizionamenti (acquisto, spostamento), mai per i dati già salvati.
export const DISTANZA_MINIMA = 1;
export function validaNuovaPosizione(id, p, altri) {
  const v = validaPosizione(id, p, altri);
  if (!v.ok) return v;
  const q = rettangolo(id, p);
  const vicino = altri.find((x) => x.id !== id && distanzaRett(q, x) < DISTANZA_MINIMA);
  if (vicino) return { ok: false, codice: 'distanza', motivo: 'Troppo vicino a un altro reparto: lascia una casella libera', con: vicino.id };
  return v;
}

// Il posto valido più vicino a quello desiderato (stessa rotazione), in ordine fisso: distanza, poi riga, poi colonna. Serve a risolvere i conflitti.
export function trovaPosto(id, desiderata, altri, { accesso = false, distanza = false } = {}) {
  const rot = desiderata?.rot ? 1 : 0;
  const d = dimensioni(id, rot);
  if (!d) return null;
  const dc = Number.isInteger(desiderata?.c) ? desiderata.c : CORPO.c0, dr = Number.isInteger(desiderata?.r) ? desiderata.r : CORPO.r1;
  const candidati = [];
  for (let r = AREA.r0; r + d.h <= AREA.r1; r++) for (let c = AREA.c0; c + d.w <= AREA.c1; c++) candidati.push({ c, r, rot, k: Math.max(Math.abs(c - dc), Math.abs(r - dr)) * 1000 + Math.hypot(c - dc, r - dr) });
  candidati.sort((a, b) => a.k - b.k || a.r - b.r || a.c - b.c);
  for (const x of candidati) {
    const p = { c: x.c, r: x.r, rot };
    if ((distanza ? validaNuovaPosizione(id, p, altri) : accesso ? validaPosizione(id, p, altri) : liberoDuro(id, p, altri)).ok) return p;
  }
  return null;
}

// Dispone in ordine una lista di edifici ({ id, voluto, quando, riserva? }): chi viene prima resta dov'è, chi trova il posto occupato passa al posto valido più
// vicino (preferendo uno che non chiuda i passaggi) e il cambio viene registrato in `conflitti`. Se non c'è più posto l'edificio NON si sovrappone a nessuno e
// non sparisce: finisce in `senzaPosto`, da gestire in modo esplicito. Un posto "riservato" (arrivo di uno spostamento a tempo) non sposta mai nessuno.
export function collocaTutti(voci, { ostacoli = [] } = {}) {
  const lista = [...ostacoli]; const posti = {}; const riservati = {}; const conflitti = []; const senzaPosto = [];
  for (const { id, voluto, quando = 0, riserva = false } of voci) {
    const valido = posizioneValidaTipo(voluto);
    const d = valido ? liberoDuro(id, voluto, lista) : { ok: false, codice: 'tipo', con: null };
    if (riserva) { if (d.ok) { lista.push({ id, ...rettangolo(id, voluto), riserva: true }); riservati[id] = normalizza(voluto); } continue; }
    if (d.ok) { lista.push({ id, ...rettangolo(id, voluto), riserva: false }); posti[id] = normalizza(voluto); continue; }
    const dove = trovaPosto(id, voluto, lista, { accesso: true }) ?? trovaPosto(id, voluto, lista);
    conflitti.push({ id, voluto: valido ? normalizza(voluto) : null, quando, motivo: d.codice, con: d.con ?? null, assegnato: dove });
    if (dove) { lista.push({ id, ...rettangolo(id, dove), riserva: false }); posti[id] = dove; } else senzaPosto.push(id);
  }
  return { posti, lista, riservati, conflitti, senzaPosto };
}

// Il piano regolatore: dove sta all'inizio ogni reparto che non ha una posizione scelta (ospedali di prima, reparti speciali). Calcolato una volta,
// uguale per tutti: dal centro verso l'esterno, per stadio, con una cella di respiro tra gli edifici così i percorsi restano aperti.
function costruisciPiano() {
  const ids = [...REPARTI.filter((r) => !FISSI.includes(r.id)).map((r) => r.id), ...SPECIALI.map((s) => s.id)];
  ids.sort((a, b) => (SPECIALE[a] ? 9 : indiceStadio(REPARTI.find((r) => r.id === a)?.stadio)) - (SPECIALE[b] ? 9 : indiceStadio(REPARTI.find((r) => r.id === b)?.stadio)) || ids.indexOf(a) - ids.indexOf(b));
  const piano = {}; const messi = [];
  const gonfia = (q) => ({ ...q, c0: q.c0 - 1, r0: q.r0 - 1, c1: q.c1 + 1, r1: q.r1 + 1 });
  for (const id of ids) {
    const d = dimensioni(id, 0); const cand = [];
    for (let r = AREA.r0; r + d.h <= AREA.r1; r++) for (let c = AREA.c0; c + d.w <= AREA.c1; c++) {
      const cx = c + d.w / 2 - META, cz = r + d.h / 2 - META;
      cand.push({ c, r, k: Math.hypot(cx, cz * 0.8) });
    }
    cand.sort((a, b) => a.k - b.k || a.r - b.r || a.c - b.c);
    const scelto = cand.find((x) => { const q = rettangolo(id, { c: x.c, r: x.r, rot: 0 }); return liberoDuro(id, { c: x.c, r: x.r, rot: 0 }, []).ok && !messi.some((m) => incrocia(gonfia(q), m)); });
    piano[id] = { c: scelto.c, r: scelto.r, rot: 0 };
    messi.push({ id, ...rettangolo(id, piano[id]) });
  }
  return piano;
}
export const PIANO_BASE = costruisciPiano();

// ---- Sinergie sul terreno libero ----
// Una coppia di reparti è attiva se sono entrambi finiti e vicini: a non più di 2 celle l'uno dall'altro, o fino a 4 celle se appartengono
// alla stessa area tematica (le vecchie zone, ora solo un'etichetta). Dipende solo dalle posizioni: uguale su ogni dispositivo.
export const SOGLIA_VICINI = 2;
export const SOGLIA_STESSA_AREA = 4;
export function vicinanza(idA, qa, idB, qb) {
  const soglia = zonaDi(idA) && zonaDi(idA) === zonaDi(idB) ? SOGLIA_STESSA_AREA : SOGLIA_VICINI;
  return distanzaRett(qa, qb) <= soglia;
}
export const nomeArea = (id) => ZONE[zonaDi(id)]?.nome ?? null;
