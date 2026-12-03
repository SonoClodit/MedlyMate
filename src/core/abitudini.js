// (Versione precedente, non più usata dall'app: proposta dopo 3 pranzi in 7 giorni, sostituita dal modello a 14 registrazioni qui sotto.)
// Abitudini dai giorni passati: pranzo e cena che lo studente segna spesso diventano una proposta per oggi
// ("Di solito pranzi dalle 13:00 alle 13:45: lo aggiungo a oggi?"). È solo una statistica: niente entra nel piano
// finché lo studente non tocca "Aggiungi", e "Non oggi" la toglie per quel giorno.
// perGiorno = { 'AAAA-MM-GG': { eventi: [{ tipo: 'pasto', daMin, aMin }], pastiNo: ['pranzo' | 'cena'] } }
import { addDays } from './dates.js';

// Fasce in cui inizia il pasto (minuti dalla mezzanotte, estremi compresi).
export const FASCE_PASTI = { pranzo: [11 * 60, 15 * 60], cena: [18 * 60, 22 * 60 + 30] };
const GIORNI_STORICO = 14;   // le modifiche dei giorni restano 14 giorni (modificaGiorno)
const GIORNI_FREQUENZA = 7;
const VOLTE_MINIME = 3;

const inFascia = (fascia, e) => e?.tipo === 'pasto' && e.daMin >= FASCE_PASTI[fascia][0] && e.daMin <= FASCE_PASTI[fascia][1];
const cinque = (min) => Math.round(min / 5) * 5;
function mediana(valori) {
  const v = [...valori].sort((a, b) => a - b);
  const m = Math.floor(v.length / 2);
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
}

// oraMin: l'ora di adesso; un pasto già finito non si propone più.
export function pastiAbituali(perGiorno = {}, oggi, oraMin = 0) {
  const delGiorno = perGiorno[oggi] ?? {};
  const out = [];
  for (const fascia of Object.keys(FASCE_PASTI)) {
    if ((delGiorno.pastiNo ?? []).includes(fascia)) continue;
    if ((delGiorno.eventi ?? []).some((e) => inFascia(fascia, e))) continue;
    const visti = [];
    let recenti = 0;
    for (let n = 1; n <= GIORNI_STORICO; n++) {
      const e = (perGiorno[addDays(oggi, -n)]?.eventi ?? []).find((x) => inFascia(fascia, x));
      if (!e) continue;
      visti.push(e);
      if (n <= GIORNI_FREQUENZA) recenti += 1;
    }
    if (recenti < VOLTE_MINIME) continue;
    const daMin = cinque(mediana(visti.map((e) => e.daMin)));
    const aMin = daMin + Math.max(5, cinque(mediana(visti.map((e) => e.aMin - e.daMin))));
    if (oraMin >= aMin) continue;
    out.push({ pasto: fascia, daMin, aMin, giorni: recenti });
  }
  return out;
}


// ---------------------------------------------------------------------------------------------------------------
// Rifacimento (02/12/2026): MedlyMate impara gli orari di pranzo e cena dopo 14 registrazioni e poi li prevede nel
// piano di ogni giorno. Registrazione = un pasto che lo studente segna come "di solito". Le eccezioni di un giorno
// (`occasionale`) non contano mai: non entrano nel modello. Dati: imp.pastiStorico = { pranzo: [{ daMin, aMin }], cena: [...] }.
// ---------------------------------------------------------------------------------------------------------------
export const REGISTRAZIONI_MINIME = 14; // dopo queste, il modello esiste (e usa le ultime 14)
const CONSERVATE = 30;

export function fasciaDi(daMin) {
  return Object.keys(FASCE_PASTI).find((f) => daMin >= FASCE_PASTI[f][0] && daMin <= FASCE_PASTI[f][1]) ?? null;
}

// Registrazioni: quelle salvate; per chi ha già segnato dei pasti prima di questa versione, dai giorni passati
// (solo i pasti non occasionali, dal più vecchio al più recente).
export function storicoPasti(imp = {}) {
  if (imp.pastiStorico) return { pranzo: imp.pastiStorico.pranzo ?? [], cena: imp.pastiStorico.cena ?? [] };
  const out = { pranzo: [], cena: [] };
  for (const [data, g] of Object.entries(imp.perGiorno ?? {}).sort(([a], [b]) => a.localeCompare(b))) {
    for (const e of g?.eventi ?? []) {
      const f = e.tipo === 'pasto' && !e.occasionale ? fasciaDi(e.daMin) : null;
      if (f) out[f].push({ id: data, data, daMin: e.daMin, aMin: e.aMin });
    }
  }
  return { pranzo: out.pranzo.slice(-CONSERVATE), cena: out.cena.slice(-CONSERVATE) };
}

// Una registrazione in più: ritorna il nuovo imp.pastiStorico (mai più di 30 per fascia). Con `data` c'è al massimo
// una registrazione per fascia e per giorno (id = data): registrare di nuovo lo stesso giorno la corregge, non la somma.
// Senza `data` (vecchi dati) si accoda come prima.
export function registraPasto(imp, { daMin, aMin, data }) {
  const f = fasciaDi(daMin);
  const s = storicoPasti(imp);
  if (!f) return s;
  const resto = data ? s[f].filter((r) => r.data !== data) : s[f];
  const voce = data ? { id: data, data, daMin, aMin } : { daMin, aMin };
  return { ...s, [f]: [...resto, voce].sort(perData).slice(-CONSERVATE) };
}
const perData = (a, b) => (a.data ?? '').localeCompare(b.data ?? '');
const senzaRegistrazione = (s, fascia, data) => ({ ...s, [fascia]: s[fascia].filter((r) => r.data !== data) });

// Modello: per ogni fascia con almeno 14 registrazioni, la mediana delle ultime 14 (orario arrotondato ai 5 minuti).
export function modelloPasti(storico = {}) {
  const out = {};
  for (const f of Object.keys(FASCE_PASTI)) {
    const r = storico[f] ?? [];
    if (r.length < REGISTRAZIONI_MINIME) continue;
    const ultime = [...r].sort(perData).slice(-REGISTRAZIONI_MINIME);
    const daMin = cinque(mediana(ultime.map((x) => x.daMin)));
    out[f] = { daMin, aMin: daMin + Math.max(5, cinque(mediana(ultime.map((x) => x.aMin - x.daMin)))), n: r.length >= REGISTRAZIONI_MINIME ? Math.min(r.length, REGISTRAZIONI_MINIME) : r.length };
  }
  return out;
}

// Quanto manca a imparare, per fascia: { n, mancano } (mancano = 0 quando il modello esiste).
export function apprendimento(storico = {}) {
  return Object.fromEntries(Object.keys(FASCE_PASTI).map((f) => { const n = (storico[f] ?? []).length; return [f, { n, mancano: Math.max(0, REGISTRAZIONI_MINIME - n) }]; }));
}

// I pasti di un giorno: quelli segnati per quel giorno hanno la precedenza sulla previsione; "Non oggi" toglie la previsione.
export function pastiDelGiorno(imp = {}, data) {
  const g = imp.perGiorno?.[data] ?? {};
  const modello = modelloPasti(storicoPasti(imp));
  const out = [];
  for (const f of Object.keys(FASCE_PASTI)) {
    const e = (g.eventi ?? []).find((x) => inFascia(f, x));
    if (e) { out.push({ fascia: f, daMin: e.daMin, aMin: e.aMin, origine: 'del-giorno', id: e.id, occasionale: Boolean(e.occasionale), confermato: Boolean(e.confermato) }); continue; }
    if ((g.pastiNo ?? []).includes(f) || !modello[f]) continue;
    out.push({ fascia: f, daMin: modello[f].daMin, aMin: modello[f].aMin, origine: 'previsto' });
  }
  return out;
}

const TITOLO = { pranzo: 'Pranzo', cena: 'Cena' };
// Occupazioni dei pasti PREVISTI da `dal` ad `al` (quelli già segnati per un giorno sono già negli eventi del giorno).
export function occupazioniPasti(imp = {}, dal, al) {
  const modello = modelloPasti(storicoPasti(imp));
  if (!Object.keys(modello).length) return [];
  const out = [];
  for (let d = dal; d <= al; d = addDays(d, 1)) {
    for (const p of pastiDelGiorno(imp, d)) {
      if (p.origine !== 'previsto') continue;
      out.push({ data: d, daMin: p.daMin, aMin: p.aMin, tipo: 'pasto', titolo: TITOLO[p.fascia], margine: 0, viaggio: false, previsto: true });
    }
  }
  return out;
}

const senzaPastoIn = (giorno, f) => ({ ...giorno, eventi: (giorno.eventi ?? []).filter((e) => !inFascia(f, e)), pastiNo: (giorno.pastiNo ?? []).filter((x) => x !== f) });
const conPasto = (giorno, f, { daMin, aMin }, id, extra = {}) => {
  const b = senzaPastoIn(giorno, f);
  return { ...b, eventi: [...b.eventi, { id, tipo: 'pasto', daMin, aMin, ...extra }].sort((p, q) => p.daMin - q.daMin) };
};

// Modifica occasionale: solo quel giorno, segnata come eccezione (non conta per il modello).
export function modificaPastoOccasionale(giorno, fascia, orario, id) {
  return conPasto(giorno, fascia, orario, id, { occasionale: true });
}

// Modifica ricorrente: vale per il giorno e conta come una registrazione, quindi sposta il modello un po' alla volta.
export function modificaPastoRicorrente(imp, giorno, fascia, orario, id) {
  return { giorno: conPasto(giorno, fascia, orario, id), pastiStorico: registraPasto(imp, orario) };
}

// "Non oggi": quel pasto non viene più previsto per questo giorno (eccezione, non cambia le abitudini).
export function rifiutaPasto(giorno, fascia) {
  const no = giorno.pastiNo ?? [];
  return no.includes(fascia) ? giorno : { ...giorno, pastiNo: [...no, fascia] };
}

// ---- Azioni dello studente sui pasti di un giorno (Oggi › Pasti) ----
// "Di solito" = pasto confermato: vale per quel giorno e conta come una registrazione (una per fascia e per giorno).
// "Solo oggi" = eccezione: vale per quel giorno, non entra mai nel modello e toglie l'eventuale registrazione di quel giorno.
// Una data futura è sempre una modifica di quel giorno: una registrazione è un pasto davvero consumato.
// Ritorna { giorno, pastiStorico, errore }.
export function impostaPasto(imp, data, fascia, { daMin, aMin }, { soloOggi = false, id, oggi } = {}) {
  const giornoCorrente = imp.perGiorno?.[data] ?? { eventi: [] };
  const storico = storicoPasti(imp);
  const [da0, da1] = FASCE_PASTI[fascia];
  if (!(aMin > daMin)) return { giorno: giornoCorrente, pastiStorico: storico, errore: 'L’ora di fine deve venire dopo l’inizio' };
  if (daMin < da0 || daMin > da1) return { giorno: giornoCorrente, pastiStorico: storico, errore: 'Orario fuori dalla fascia del pasto' };
  const futuro = oggi && data > oggi;
  const occasionale = soloOggi || futuro;
  const giorno = conPasto(giornoCorrente, fascia, { daMin, aMin }, id, occasionale ? { occasionale: true } : { confermato: true });
  const pastiStorico = occasionale ? senzaRegistrazione(storico, fascia, data) : registraPasto({ pastiStorico: storico }, { daMin, aMin, data });
  return { giorno, pastiStorico, errore: null };
}

// "Togli": il pasto non c'è per quel giorno e la previsione non ricompare; l'abitudine resta. Se era stato confermato, la sua registrazione sparisce.
export function togliPasto(imp, data, fascia) {
  const giorno = senzaPastoIn(imp.perGiorno?.[data] ?? { eventi: [] }, fascia);
  return { giorno: { ...giorno, pastiNo: [...new Set([...(giorno.pastiNo ?? []), fascia])] }, pastiStorico: senzaRegistrazione(storicoPasti(imp), fascia, data) };
}
