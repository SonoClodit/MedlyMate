// Collegamento del nuovo sistema all'ospedale (Fase C, 03/12/2026).
// T = istante di attivazione dei punti da Focus (null finché non si attiva). Con T nullo, o non ancora raggiunto, ogni funzione
// dà esattamente lo stesso risultato delle regole di sempre (`ospedale.js`, `traguardi.js`): nulla cambia per lo studente.
// Dopo T:
// - i punti storici (guadagnati prima) contano per livello e classifica ma NON si spendono; si spendono solo i punti da Focus;
// - i reparti già costruiti restano e non costano nulla; lo stadio non scende mai per chi lo aveva;
// - ogni reparto nuovo parte come progetto a tempo (serve un costruttore libero), il costo si addebita all'avvio;
// - si sale di stadio con il livello e tutti i principali degli stadi prima; i secondari non bloccano mai nulla.
import { STADI, REPARTI, SPECIALI, OSPEDALE_INIZIALE, statoOspedale, saldo, costruisciSpeciale } from './ospedale.js';
import { stadioRaggiunto, prerequisitoSoddisfatto, SINERGIE } from './progressione.js';
import { riduzioneDurata } from './mappa.js';
import { FISSI, PIANO_BASE, collocaTutti, rettangolo, centro, normalizza, chiavePos, posizioneValidaTipo, liberoDuro, validaPosizione, validaNuovaPosizione, trovaPosto, vicinanza, ingombroDi } from './terreno.js';
import { COSTRUTTORI, progettiInCorso, avviaProgetto, puoPotenziare, requisitoPotenziamentoMin, LIVELLO_MASSIMO } from './costruzione.js';
import { puntiFocus as calcolaFocus } from './puntifocus.js';
import { PUNTI_PER_LIVELLO, punti as puntiVecchi } from './traguardi.js';

const ms = (t) => (t == null ? null : typeof t === 'number' ? t : Date.parse(t));
export const attivo = (T, adesso) => { const t = ms(T); return t != null && Number.isFinite(t) && adesso >= t; };

const reparto = (id) => REPARTI.find((r) => r.id === id);
const indiceStadio = (id) => STADI.findIndex((s) => s.id === id);
const repartiAcquistati = (o) => (o?.acquisti ?? []).filter((a) => a.tipo === 'reparto');

// Reparti finiti: acquistati e senza un progetto di costruzione ancora in corso. Chi non ha progetti (ospedale di oggi) li ha tutti.
export function costruitiFocus(o, adesso) {
  const incorso = new Set(progettiInCorso(o?.progetti, adesso).filter((p) => p.tipo === 'reparto').map((p) => p.reparto));
  return repartiAcquistati(o).map((a) => a.voce).filter((id) => !incorso.has(id));
}


export function contoOspedale({ attivazione, adesso, ospedale, puntiLegacy = 0, livelloLegacy = 1, storici = 0, puntiFocus = 0, corso = 'medicina' }) {
  const o = ospedale ?? OSPEDALE_INIZIALE;
  if (!attivo(attivazione, adesso)) {
    const s = statoOspedale(o, livelloLegacy);
    return { modo: 'storico', livello: livelloLegacy, punti: puntiLegacy, guadagnati: puntiLegacy, spesi: s.spesi, saldo: saldo(puntiLegacy, o), stadio: s.indiceStadio,
      costruttoriLiberi: Infinity, costruiti: s.reparti };
  }
  const punti = storici + puntiFocus;
  const livello = 1 + Math.floor(punti / PUNTI_PER_LIVELLO);
  const costruiti = costruitiFocus(o, adesso);
  const vecchi = { ...o, acquisti: (o.acquisti ?? []).filter((a) => !a.focus) };                       // acquistati prima di T
  const ereditato = statoOspedale(vecchi, 1 + Math.floor(storici / PUNTI_PER_LIVELLO)).indiceStadio;     // la regola di prima: mai indietro
  const stadio = Math.max(ereditato, stadioRaggiunto(costruiti, livello, corso));
  const spesi = repartiAcquistati(o).filter((a) => a.focus).reduce((t, a) => t + (a.costo ?? 0), 0);
  const inCorso = progettiInCorso(o.progetti, adesso).length;
  const liberi = Math.max(0, COSTRUTTORI[stadio] - inCorso);
  // due dispositivi possono spendere insieme più di quanto c'è, o usare insieme l'ultimo costruttore: non si cancella nulla, si dichiara (debito e costruttori oltre il limite)
  return { modo: 'focus', livello, punti, guadagnati: puntiFocus, spesi, saldo: Math.max(0, puntiFocus - spesi), debito: Math.max(0, spesi - puntiFocus), stadio, costruttoriLiberi: liberi, costruttoriOltre: Math.max(0, inCorso - COSTRUTTORI[stadio]), costruiti };
}

// Perché un reparto si può o non si può avviare: 'pronto' | 'fatto' | 'incorso' | 'stadio' | 'prerequisito' | 'monete' | 'costruttori'
function verificaFocus(o, id, conto, adesso) {
  const r = reparto(id);
  if (!r) return { stato: 'sconosciuto', errore: 'Reparto sconosciuto' };
  if (repartiAcquistati(o).some((a) => a.voce === id)) {
    const incorso = progettiInCorso(o?.progetti, adesso).some((p) => p.tipo === 'reparto' && p.reparto === id);
    return incorso ? { stato: 'incorso', errore: 'Si sta già costruendo', voce: r } : { stato: 'fatto', errore: 'Questo reparto c’è già', voce: r };
  }
  if (indiceStadio(r.stadio) > conto.stadio) return { stato: 'stadio', errore: `Serve prima ${STADI[indiceStadio(r.stadio)].conArticolo}`, voce: r };
  if (!prerequisitoSoddisfatto(id, conto.costruiti)) return { stato: 'prerequisito', errore: 'Serve prima il reparto da cui dipende', voce: r };
  if (conto.saldo < r.costo) return { stato: 'monete', errore: `Ti mancano ${r.costo - conto.saldo} MedlyPoints`, voce: r };
  if (conto.costruttoriLiberi < 1) return { stato: 'costruttori', errore: 'Tutti i costruttori sono al lavoro', voce: r };
  return { stato: 'pronto', errore: null, voce: r };
}

export const negozioFocus = ({ ospedale, conto, adesso }) => REPARTI.map((r) => {
  const v = verificaFocus(ospedale, r.id, conto, adesso);
  return { tipo: 'reparto', ...r, stato: v.stato, motivo: v.errore };
});

export function acquistaFocus(o, id, conto, adesso, idProgetto, posto) {
  const v = verificaFocus(o, id, conto, adesso);
  if (v.errore) return { ospedale: o, errore: v.errore };
  const base = o ?? OSPEDALE_INIZIALE;
  const altri = ingombri(base, adesso);
  let dove;
  if (FISSI.includes(id)) dove = null;                                     // giardino ed eliporto non occupano celle
  else if (posto) {
    if (!posizioneValidaTipo(posto)) return { ospedale: o, errore: 'Posizione non valida' };
    dove = normalizza(posto);
    const ok = validaNuovaPosizione(id, dove, altri);
    if (!ok.ok) return { ospedale: o, errore: ok.motivo };
  } else {
    dove = trovaPosto(id, PIANO_BASE[id], altri, { accesso: true, distanza: true });
    if (!dove) return { ospedale: o, errore: 'Non c’è più spazio sul terreno' };
  }
  const sinergie = dove ? contaSinergie(base, id, dove, adesso) : 0;
  const { progetti, errore } = avviaProgetto(base.progetti ?? [], { id: idProgetto, tipo: 'reparto', reparto: id, stadio: indiceStadio(v.voce.stadio), sinergie }, adesso, conto.stadio);
  if (errore) return { ospedale: o, errore };
  const acquisto = { id: `reparto:${id}`, tipo: 'reparto', voce: id, costo: v.voce.costo, quando: new Date(adesso).toISOString(), focus: true };
  const mappa = dove ? { ...(base.mappa ?? {}), [id]: { ...dove, quando: adesso } } : base.mappa;
  return { ospedale: { ...base, acquisti: [...(base.acquisti ?? []), acquisto], progetti, ...(mappa ? { mappa } : {}) }, errore: null };
}

export const livelloReparto = (o, id, adesso) => 1 + (o?.progetti ?? []).filter((p) => p.tipo === 'potenziamento' && p.reparto === id && p.fine <= adesso).length;

export function potenziaFocus({ ospedale, id, focusMinDopo, adesso, stadioOspedale, idProgetto }) {
  const o = ospedale ?? OSPEDALE_INIZIALE;
  const r = reparto(id);
  if (!r || !costruitiFocus(o, adesso).includes(id)) return { ospedale: o, errore: 'Il reparto non è ancora costruito' };
  if ((o.progetti ?? []).some((p) => p.reparto === id && p.fine > adesso)) return { ospedale: o, errore: 'Il reparto è già in lavori' };
  const attuale = livelloReparto(o, id, adesso);
  const stadio = indiceStadio(r.stadio);
  const p = puoPotenziare({ stadio, livello: attuale, focusMinDopo });
  if (!p.ok) return { ospedale: o, errore: p.motivo === 'livello-massimo' ? `Livello massimo (${LIVELLO_MASSIMO})` : `Mancano ${p.mancanoMin} minuti di Focus dopo la costruzione` };
  const { progetti, errore } = avviaProgetto(o.progetti ?? [], { id: idProgetto, tipo: 'potenziamento', reparto: id, stadio, livello: attuale + 1, sinergie: contaSinergie(o, id, posizioni(o, adesso)[id], adesso) }, adesso, stadioOspedale);
  return errore ? { ospedale: o, errore } : { ospedale: { ...o, progetti }, errore: null };
}

// Chi non ha un profilo di gioco quando T scatta non ha una riga nel database: i suoi "punti storici" sono quelli che le vecchie regole
// dànno allo studio fatto PRIMA del giorno T (come farà il database quando creerà il profilo: niente premi dichiarati, niente bonus).
// Quello che viene dopo T non entra mai negli storici, e i punti storici non si spendono.
const giornoRoma = (ms) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Rome' }).format(new Date(ms));
export function storiciSenzaProfilo({ fatti = {}, sessioni = [], T }) {
  const dataT = giornoRoma(ms(T));
  const prima = (d) => typeof d === 'string' && d < dataT;
  const f = Object.fromEntries(Object.entries(fatti ?? {}).filter(([, v]) => prima(v?.data)));
  const s = (sessioni ?? []).filter((x) => x && prima(x.data));
  const t = puntiVecchi({ fatti: f, sessioni: s, esami: [], bonusInsieme: 0 }).totale;
  return Number.isFinite(t) && t > 0 ? t : 0;
}

// Stato del potenziamento di un reparto per l'interfaccia. Il Focus utile è quello fatto dopo la fine dei lavori di costruzione
// (per i reparti ereditati: dopo T, mai prima). Stati: 'in-costruzione' | 'incorso' | 'massimo' | 'focus' | 'possibile'.
export function statoPotenziamento({ ospedale, id, sessioni = [], T, adesso }) {
  const o = ospedale ?? OSPEDALE_INIZIALE;
  const r = reparto(id);
  const stadio = indiceStadio(r.stadio);
  const livello = livelloReparto(o, id, adesso);
  const costruzione = (o.progetti ?? []).find((p) => p.tipo === 'reparto' && p.reparto === id);
  const da = Math.max(ms(T) ?? 0, costruzione?.fine ?? 0);
  const haiMin = Math.floor(calcolaFocus(sessioni, { da }).minuti);
  const lavoro = progettiInCorso(o.progetti, adesso).find((p) => p.reparto === id);
  const base = { livello, stadio, haiMin, da };
  if (!costruitiFocus(o, adesso).includes(id)) return { ...base, stato: 'in-costruzione', restaMs: Math.max(0, (lavoro?.fine ?? adesso) - adesso) };
  if (lavoro) return { ...base, stato: 'incorso', restaMs: lavoro.fine - adesso, livelloNuovo: lavoro.livello };
  if (livello >= LIVELLO_MASSIMO) return { ...base, stato: 'massimo' };
  const serveMin = requisitoPotenziamentoMin(stadio, livello + 1);
  const mancanoMin = Math.max(0, serveMin - haiMin);
  return { ...base, serveMin, mancanoMin, livelloNuovo: livello + 1, stato: mancanoMin ? 'focus' : 'possibile' };
}

// ---- Terreno libero: posizioni, validazione, spostamenti, sinergie (regole in terreno.js) ----
// Posizione di un reparto = mappa[id] ({ c, r, rot, quando }, scritta all'acquisto o a uno spostamento) oppure, per chi non ne ha scelta una
// (ospedali di prima, reparti speciali), il posto del piano regolatore. Uno spostamento in corso tiene il reparto dov'era (`da`) e riserva il
// posto di arrivo fino alla fine (`fino`). Valgono sempre le regole dure: mai due edifici sulla stessa cella, mai fuori area o sul corpo.
// Se due dispositivi scelgono posti che si toccano, vince chi ha scelto prima (a parità, l'id) e l'altro passa al posto valido più vicino.
const idsSulTerreno = (o) => (o?.acquisti ?? []).filter((a) => (a.tipo === 'reparto' || a.tipo === 'speciale') && !FISSI.includes(a.voce)).map((a) => a.voce);
export function occupazione(o, adesso) {
  const ids = [...new Set(idsSulTerreno(o))];
  const esplicite = Object.entries(o?.mappa ?? {}).filter(([id, p]) => ids.includes(id) && posizioneValidaTipo(p))
    .sort(([i, p], [j, q]) => (p.quando ?? 0) - (q.quando ?? 0) || (i < j ? -1 : 1));
  const conMappa = new Set(esplicite.map(([id]) => id));
  // prima i reparti senza posizione scelta (piano regolatore, mai in conflitto tra loro), poi le scelte nell'ordine in cui sono state fatte
  const voci = ids.filter((x) => !conMappa.has(x)).map((id) => ({ id, voluto: PIANO_BASE[id], quando: 0 }));
  for (const [id, p] of esplicite) {
    const viaggio = p.fino && p.fino > adesso && posizioneValidaTipo(p.da);
    voci.push({ id, voluto: viaggio ? p.da : p, quando: p.quando ?? 0 });
    if (viaggio) voci.push({ id, voluto: p, riserva: true });                     // l'arrivo è riservato finché durano i lavori
  }
  return collocaTutti(voci);
}
export const posizioni = (o, adesso) => occupazione(o, adesso).posti;
export const ingombri = (o, adesso) => occupazione(o, adesso).lista;

// I dati salvati rimessi in accordo con ciò che si vede: dopo una sincronizzazione una posizione in conflitto passa al posto valido più vicino
// e viene scritta, così posizione mostrata e posizione salvata coincidono (e lo stesso risultato esce su ogni dispositivo).
// Nulla avviene in silenzio: ogni spostamento d'ufficio lascia un avviso (`o.avvisi`, id deterministico, unito per id tra i dispositivi) che l'app
// mostra finché lo studente non lo conferma; chi non trova più posto resta "senza posto" e non si sovrappone a nessuno.
export function riconcilia(o, adesso) {
  if (!o?.mappa) return o;
  const { posti, riservati, conflitti } = occupazione(o, adesso);
  let cambiato = false; const mappa = { ...o.mappa };
  for (const [id, p] of Object.entries(o.mappa)) {
    if (!posti[id]) continue;
    const viaggio = p.fino && p.fino > adesso && posizioneValidaTipo(p.da);
    const voluto = viaggio ? { ...p, da: posti[id], ...(riservati[id] ? { ...riservati[id] } : {}) } : { ...p, ...posti[id] };
    if (JSON.stringify(voluto) !== JSON.stringify(p)) { mappa[id] = voluto; cambiato = true; }
  }
  const avvisi = [...(o.avvisi ?? [])];
  for (const c of conflitti) {
    if (!o.mappa[c.id]) continue;                                                  // chi segue il piano regolatore non ha una scelta da correggere
    const quando = o.mappa[c.id].quando ?? 0;
    const id = c.assegnato ? `conflitto:${c.id}:${c.voluto ? chiavePos(c.voluto) : 'x'}:${quando}` : `senza-posto:${c.id}:${quando}`;
    if (avvisi.some((x) => x.id === id)) continue;
    avvisi.push({ id, tipo: c.assegnato ? 'spostato' : 'senza-posto', reparto: c.id, da: c.voluto, a: c.assegnato, con: c.con, quando, visto: false });
    cambiato = true;
  }
  if (!cambiato) return o;
  avvisi.sort((x, y) => (x.id < y.id ? -1 : x.id > y.id ? 1 : 0));
  return { ...o, mappa, ...(avvisi.length ? { avvisi } : {}) };
}

// Gli avvisi ancora da mostrare: non confermati, e ancora veri (un reparto rimesso a posto dallo studente non è più un avviso).
export function avvisiAperti(o, adesso) {
  const { senzaPosto } = occupazione(o, adesso);
  return (o?.avvisi ?? []).filter((v) => !v.visto && (o.mappa?.[v.reparto]?.quando ?? 0) <= v.quando && (v.tipo !== 'senza-posto' || senzaPosto.includes(v.reparto)));
}
export const vistoAvviso = (o, idAvviso) => ({ ...o, avvisi: (o?.avvisi ?? []).map((v) => (v.id === idAvviso ? { ...v, visto: true } : v)) });

// Chi è stato spostato d'ufficio (o non ha più posto) sceglie dove andare: gratis, subito, senza costruttore. Solo con un avviso aperto: non è uno spostamento in più.
export function ricolloca({ ospedale, id, a, adesso }) {
  const o = ospedale ?? OSPEDALE_INIZIALE;
  const aperti = avvisiAperti(o, adesso).filter((v) => v.reparto === id);
  if (!aperti.length) return { ospedale: o, errore: 'Questo reparto non ha bisogno di essere risistemato' };
  // Anche in cantiere: la posizione sta in `mappa`, il progresso nei progetti, e risistemare non usa costruttori.
  if (!posizioneValidaTipo(a)) return { ospedale: o, errore: 'Posizione non valida' };
  const nuova = normalizza(a);
  const { posti, lista } = occupazione(o, adesso);
  if (posti[id] && chiavePos(posti[id]) === chiavePos(nuova)) return { ospedale: o, errore: 'Il reparto è già lì' };
  const v = validaPosizione(id, nuova, lista.filter((x) => x.id !== id));
  if (!v.ok) return { ospedale: o, errore: v.motivo };
  const visti = new Set(aperti.map((x) => x.id));
  return { ospedale: { ...o, mappa: { ...(o.mappa ?? {}), [id]: { ...nuova, quando: adesso } }, avvisi: (o.avvisi ?? []).map((x) => (visti.has(x.id) ? { ...x, visto: true } : x)) }, errore: null };
}

// Sinergie: i partner attivi di un reparto (entrambi finiti e vicini) nella posizione attuale o in una ipotetica `pos`.
export function partnerSinergie(o, id, adesso, pos) {
  const finiti = new Set(costruitiFocus(o, adesso));
  const { posti } = occupazione(o, adesso);
  const mio = pos ?? posti[id];
  if (!mio || !ingombroDi(id)) return [];
  const qa = rettangolo(id, mio);
  const vicini = (altro) => finiti.has(altro) && posti[altro] && vicinanza(id, qa, altro, rettangolo(altro, posti[altro]));
  return SINERGIE.filter(([a, b]) => (a === id || b === id)).map(([a, b]) => (a === id ? b : a)).filter((altro) => altro !== id && vicini(altro));
}
// Coppie di sinergia attive ora ([a, b] con a < b, ordinate e uniche): sola lettura, nessun effetto su costi o durate.
export function coppieSinergia(o, adesso) {
  const out = new Map();
  for (const id of costruitiFocus(o, adesso)) for (const altro of partnerSinergie(o, id, adesso)) { const c = id < altro ? [id, altro] : [altro, id]; out.set(c.join('|'), c); }
  return [...out.values()].sort((p, q) => (p[0] < q[0] ? -1 : p[0] > q[0] ? 1 : p[1] < q[1] ? -1 : p[1] > q[1] ? 1 : 0));
}
export const sinergieDi = (o, id, adesso) => (costruitiFocus(o, adesso).includes(id) ? partnerSinergie(o, id, adesso) : []);
const contaSinergie = (o, id, pos, adesso) => partnerSinergie(o, id, adesso, pos).length;
export const sinergiePerPosizione = (o, id, pos, adesso) => partnerSinergie(o, id, adesso, pos);
export { centro };

// Sposta un reparto già costruito: stesse regole del terreno, nessun costo in MedlyPoints, un costruttore per la durata dello stadio.
// Livello, potenziamenti, storico e stato dei lavori restano dove sono (stanno nei progetti e negli acquisti, non nella posizione).
export function spostaReparto({ ospedale, id, a, conto, adesso, idProgetto }) {
  const o = ospedale ?? OSPEDALE_INIZIALE;
  if (SPECIALI.some((x) => x.id === id)) return spostaSpeciale(o, id, a, adesso);
  const r = reparto(id);
  if (!r) return { ospedale: o, errore: 'Reparto sconosciuto' };
  if (FISSI.includes(id)) return { ospedale: o, errore: 'Questo reparto non si sposta' };
  if (!costruitiFocus(o, adesso).includes(id)) return { ospedale: o, errore: 'Il reparto non è ancora costruito' };
  if ((o.progetti ?? []).some((p) => p.reparto === id && p.fine > adesso)) return { ospedale: o, errore: 'Il reparto è già in lavori' };
  if (!posizioneValidaTipo(a)) return { ospedale: o, errore: 'Posizione non valida' };
  const nuova = normalizza(a);
  const { posti, lista } = occupazione(o, adesso);
  if (chiavePos(posti[id]) === chiavePos(nuova)) return { ospedale: o, errore: 'Il reparto è già lì' };
  const v = validaNuovaPosizione(id, nuova, lista.filter((x) => x.id !== id));
  if (!v.ok) return { ospedale: o, errore: v.motivo };
  const sinergie = contaSinergie(o, id, nuova, adesso);
  const { progetti, errore } = avviaProgetto(o.progetti ?? [], { id: idProgetto, tipo: 'spostamento', reparto: id, stadio: indiceStadio(r.stadio), sinergie, a: nuova }, adesso, conto.stadio);
  if (errore) return { ospedale: o, errore };
  const p = progetti.at(-1);
  const voce = { ...nuova, quando: adesso, ...(p.fine > adesso ? { da: posti[id], fino: p.fine } : {}) };
  return { ospedale: { ...o, progetti, mappa: { ...(o.mappa ?? {}), [id]: voce } }, errore: null };
}

// Reparti speciali (aula, caffetteria, sala congressi): gratuiti e senza costruttore, quindi si scelgono e si spostano subito, con le stesse regole del terreno.
function spostaSpeciale(o, id, a, adesso) {
  if (!(o.acquisti ?? []).some((x) => x.tipo === 'speciale' && x.voce === id)) return { ospedale: o, errore: 'Il reparto non c’è ancora' };
  if (!posizioneValidaTipo(a)) return { ospedale: o, errore: 'Posizione non valida' };
  const nuova = normalizza(a);
  const { posti, lista } = occupazione(o, adesso);
  if (posti[id] && chiavePos(posti[id]) === chiavePos(nuova)) return { ospedale: o, errore: 'Il reparto è già lì' };
  const v = validaNuovaPosizione(id, nuova, lista.filter((x) => x.id !== id));
  if (!v.ok) return { ospedale: o, errore: v.motivo };
  return { ospedale: { ...o, mappa: { ...(o.mappa ?? {}), [id]: { ...nuova, quando: adesso } } }, errore: null };
}
export function costruisciSpecialeSuTerreno(o, id, insieme, quando, posto) {
  const r = costruisciSpeciale(o, id, insieme, quando);
  if (r.errore || !posto) return r;
  const adesso = Date.parse(quando) || Date.now();
  const v = spostaSpeciale({ ...r.ospedale, mappa: r.ospedale.mappa ?? {} }, id, posto, adesso);
  return v.errore ? { ospedale: o, errore: v.errore } : { ospedale: v.ospedale, errore: null };
}
