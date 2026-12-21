// Abitudini dai giorni passati: MedlyMate impara gli orari di pranzo e cena e li prevede nel piano di ogni giorno.
// È solo una statistica: lo studente può sempre correggere, togliere ("Non oggi") o dire "Solo oggi".
import { addDays } from './dates.js';

// Fasce in cui inizia il pasto (minuti dalla mezzanotte, estremi compresi).
export const FASCE_PASTI = { pranzo: [11 * 60, 15 * 60], cena: [18 * 60, 22 * 60 + 30] };
// Orari di partenza (imp.pastiAbituali li sostituisce): pranzo 13:00–13:45, cena 20:00–20:45. Valgono anche senza configurazione.
export const BASE_PASTI = { pranzo: { daMin: 780, aMin: 825 }, cena: { daMin: 1200, aMin: 1245 } };

const inFascia = (fascia, e) => e?.tipo === 'pasto' && e.daMin >= FASCE_PASTI[fascia][0] && e.daMin <= FASCE_PASTI[fascia][1];
const cinque = (min) => Math.round(min / 5) * 5;
function mediana(valori) {
  const v = [...valori].sort((a, b) => a - b);
  const m = Math.floor(v.length / 2);
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
}

// ---------------------------------------------------------------------------------------------------------------
// Rifacimento (02/12/2026): MedlyMate parte da una base (imp.pastiAbituali) e la corregge con le ultime 7 registrazioni.
// Registrazione = un pasto che lo studente segna come "di solito". Le eccezioni di un giorno
// (`occasionale`) non contano mai: non entrano nel modello. Dati: imp.pastiStorico = { pranzo: [{ daMin, aMin }], cena: [...] }.
// ---------------------------------------------------------------------------------------------------------------
export const REGISTRAZIONI_MINIME = 7; // il modello usa al massimo le ultime 7; con meno, la base riempie i posti mancanti
const GIORNI_AFFIDABILE = 14;
const GIORNI_VALIDITA = 28; // una registrazione più vecchia di 4 settimane non descrive più l'abitudine: torna la base
const SCARTO_AFFIDABILE_MIN = 15;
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

// Modello: per ogni fascia, i valori sono le ultime 7 registrazioni più la base ripetuta (7 − n) volte; l'orario è la
// mediana, arrotondata ai 5 minuti. Una registrazione fuori orario non sposta nulla finché la maggioranza è altrove.
// Senza base e con meno di 7 registrazioni la fascia non ha modello. `affidabile`: almeno 7 registrazioni nei 14 giorni
// fino a `oggi` (senza `oggi`, fino all'ultima registrazione) con scarto mediano assoluto dalla mediana ≤ 15 minuti.
export function modelloPasti(storico = {}, base = null, oggi = null) {
  const out = {};
  for (const f of Object.keys(FASCE_PASTI)) {
    const b = base?.[f];
    // senza orari impostati le registrazioni non scadono (il modello non sparisce in silenzio)
    const r = [...(storico[f] ?? [])].filter((x) => !b || !oggi || !x.data || x.data > addDays(oggi, -GIORNI_VALIDITA)).sort(perData);
    if (r.length < REGISTRAZIONI_MINIME && !b) continue;
    const ultime = r.slice(-REGISTRAZIONI_MINIME);
    const mancanti = REGISTRAZIONI_MINIME - ultime.length;
    const starts = [...ultime.map((x) => x.daMin), ...Array(mancanti).fill(b?.daMin)];
    const durate = [...ultime.map((x) => x.aMin - x.daMin), ...Array(mancanti).fill(b ? b.aMin - b.daMin : 0)];
    const daMin = cinque(mediana(starts));
    const scarto = mediana(ultime.map((x) => Math.abs(x.daMin - mediana(ultime.map((y) => y.daMin)))));
    const rif = oggi ?? r.at(-1)?.data;
    const recenti = rif ? r.filter((x) => x.data && x.data <= rif && x.data > addDays(rif, -GIORNI_AFFIDABILE)).length : 0;
    out[f] = {
      daMin, aMin: daMin + Math.max(5, cinque(mediana(durate))), n: ultime.length,
      affidabile: recenti >= REGISTRAZIONI_MINIME && ultime.length >= REGISTRAZIONI_MINIME && scarto <= SCARTO_AFFIDABILE_MIN,
    };
  }
  return out;
}

// Quanto manca a imparare, per fascia: { n, mancano } (mancano = 0 quando il modello esiste).
export function apprendimento(storico = {}) {
  return Object.fromEntries(Object.keys(FASCE_PASTI).map((f) => { const n = (storico[f] ?? []).length; return [f, { n, mancano: Math.max(0, REGISTRAZIONI_MINIME - n) }]; }));
}

// Base di partenza dei pasti dello studente (imp.pastiAbituali sopra i predefiniti) e modello che ne risulta.
// Orari da mostrare nei selettori (predefiniti finché non li imposta):
export const basePasti = (imp = {}) => ({ ...BASE_PASTI, ...(imp.pastiAbituali ?? {}) });
// Il modello usa solo gli orari che lo studente ha impostato davvero (configurazione o Profilo): senza, nessuna previsione.
// Il modello (mediana delle registrazioni) dà solo affidabilità e scarto; l'orario previsto è quello spostato
// giorno per giorno (imp.pastiMobili, vedi passoPasti), se c'è.
// Con un orario dichiarato la previsione parte da lì (o dall'ultimo passo) e non dalla mediana: così lo spostamento è graduale.
// Senza orario dichiarato (solo apprendimento) resta la mediana.
const modelloDi = (imp, oggi) => {
  const modello = modelloPasti(storicoPasti(imp), basePasti(imp), oggi);
  for (const f of Object.keys(modello)) {
    const sposta = imp.pastiMobili?.[f] ?? basePasti(imp)[f];
    if (sposta) modello[f] = { ...modello[f], daMin: sposta.daMin, aMin: sposta.aMin };
  }
  return modello;
};

// I pasti di un giorno: quelli segnati per quel giorno hanno la precedenza sulla previsione; "Non oggi" toglie la previsione.
// `rif` = il giorno rispetto a cui si valutano le registrazioni (oggi): per i giorni futuri è lo stesso di oggi.
export function pastiDelGiorno(imp = {}, data, rif = data) {
  const g = imp.perGiorno?.[data] ?? {};
  const modello = modelloDi(imp, rif);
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
  const out = [];
  for (let d = dal; d <= al; d = addDays(d, 1)) {
    for (const p of pastiDelGiorno(imp, d, dal)) {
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

// "Hai pranzato / cenato?": la domanda si fa solo a pasto trascorso (aMin ≤ ora), se oggi non c'è già un pasto o una
// registrazione per la fascia, se non è stata rifiutata ("Non oggi") né già chiesta oggi, e finché il modello non è
// affidabile. Ritorna { fascia, daMin, aMin } oppure null.
const FINESTRA_DOMANDA_MIN = 180; // oltre 3 ore dalla fine prevista non si chiede più
const GIORNI_SENZA_PASTO = 3;
const CHIAVE_SALTATI = 'pastiSaltati';
// Chi salta davvero un pasto: negli ultimi 3 giorni ha risposto «No» (non «Non ora») senza che ne risultasse una registrazione.
function serieSenzaPasto(imp, oggi, f, storico) {
  for (let i = 1; i <= GIORNI_SENZA_PASTO; i++) {
    const d = addDays(oggi, -i);
    if (!(imp.perGiorno?.[d]?.[CHIAVE_SALTATI] ?? []).includes(f) || storico[f].some((r) => r.data === d)) return false;
  }
  return true;
}
export function domandaPasto(imp = {}, oggi, oraMin) {
  const g = imp.perGiorno?.[oggi] ?? {};
  const modello = modelloDi(imp, oggi);
  const storico = storicoPasti(imp);
  for (const f of Object.keys(FASCE_PASTI)) {
    const m = modello[f];
    if (!m || m.aMin > oraMin || oraMin > m.aMin + FINESTRA_DOMANDA_MIN || m.affidabile) continue;
    if (serieSenzaPasto(imp, oggi, f, storico)) continue;
    if ((g.eventi ?? []).some((e) => inFascia(f, e)) || storico[f].some((r) => r.data === oggi)) continue;
    if ((g.pastiNo ?? []).includes(f) || (g.pastiChiesti ?? []).includes(f)) continue;
    return { fascia: f, daMin: m.daMin, aMin: m.aMin };
  }
  return null;
}

// La domanda è stata fatta oggi per questa fascia (qualunque risposta): non si ripete. Non crea registrazioni.
export function segnaPastoChiesto(giorno, fascia) {
  const c = giorno.pastiChiesti ?? [];
  return c.includes(fascia) ? giorno : { ...giorno, pastiChiesti: [...c, fascia] };
}

// Risposta «No» esplicita: vale anche come domanda già fatta oggi. «Non ora» (o chiudere il foglio) usa solo `segnaPastoChiesto`.
export function segnaPastoSaltato(giorno, fascia) {
  const s = giorno.pastiSaltati ?? [];
  if (s.includes(fascia)) return giorno;
  return segnaPastoChiesto({ ...giorno, pastiSaltati: [...s, fascia] }, fascia);
}

// Cambio dell'orario abituale dal Profilo: vale subito. Le registrazioni precedenti a oggi di quella fascia si tolgono
// (non descrivono più l'abitudine che lo studente ha appena dichiarato); quella di oggi, se c'è, resta.
// Il cambio è un'azione esplicita: riporta anche il pasto di oggi se era stato tolto o rifiutato («Non oggi»).
export function cambiaAbituale(imp = {}, fascia, orario, oggi) {
  const storico = storicoPasti(imp);
  const perGiorno = imp.perGiorno ?? {};
  const giorno = perGiorno[oggi] ?? {};
  return {
    pastiAbituali: { ...basePasti(imp), [fascia]: { daMin: orario.daMin, aMin: orario.aMin } },
    pastiStorico: { ...storico, [fascia]: storico[fascia].filter((r) => r.data === oggi) },
    pastiMobili: { ...(imp.pastiMobili ?? {}), [fascia]: { daMin: orario.daMin, aMin: orario.aMin, dal: oggi } },
    perGiorno: { ...perGiorno, [oggi]: { ...giorno, pastiNo: (giorno.pastiNo ?? []).filter((x) => x !== fascia) } },
  };
}

// ---- Spostamento graduale (09/12/2026, richiesta dello studente) ----
// L'orario dichiarato è il punto di partenza. Con registrazioni affidabili, l'orario previsto si sposta da solo di al
// massimo PASSO_PASTI_MIN al giorno verso quello reale (imp.pastiMobili = { fascia: { daMin, aMin, dal } }, `dal` è il
// giorno dell'ultimo passo: un giorno produce al massimo un passo). Uno scarto di CAMBIO_DRASTICO_MIN o più non si
// sposta da solo: diventa una domanda allo studente (cambioDrastico).
export const PASSO_PASTI_MIN = 15;
export const CAMBIO_DRASTICO_MIN = 60;

// Ritorna il nuovo imp.pastiMobili per `oggi`. Senza orario dichiarato il modello affidabile diventa subito l'orario.
export function passoPasti(imp = {}, oggi) {
  const mobili = { ...(imp.pastiMobili ?? {}) };
  const modello = modelloPasti(storicoPasti(imp), basePasti(imp), oggi);
  for (const f of Object.keys(FASCE_PASTI)) {
    const t = modello[f];
    if (!t?.affidabile) continue;
    const attuale = mobili[f] ?? basePasti(imp)[f];
    if (!attuale) { mobili[f] = { daMin: t.daMin, aMin: t.aMin, dal: oggi }; continue; }
    if (mobili[f]?.dal === oggi) continue;
    const scarto = t.daMin - attuale.daMin;
    if (Math.abs(scarto) < 5 || Math.abs(scarto) >= CAMBIO_DRASTICO_MIN) continue;
    const nuovo = cinque(attuale.daMin + Math.sign(scarto) * Math.min(PASSO_PASTI_MIN, Math.abs(scarto)));
    mobili[f] = { daMin: nuovo, aMin: nuovo + (attuale.aMin - attuale.daMin), dal: oggi };
  }
  return mobili;
}

// Cambi grandi: { fascia: { daMin, aMin, di } } con `di` = scarto in minuti rispetto all'orario previsto; null se nessuno.
// Non si ripropone un orario già rifiutato (imp.pastiRifiutati) finché quello reale non si sposta di almeno un passo.
export function cambioDrastico(imp = {}, oggi) {
  const modello = modelloPasti(storicoPasti(imp), basePasti(imp), oggi);
  const out = {};
  for (const f of Object.keys(FASCE_PASTI)) {
    const t = modello[f];
    const attuale = imp.pastiMobili?.[f] ?? basePasti(imp)[f];
    if (!t?.affidabile || !attuale) continue;
    const di = t.daMin - attuale.daMin;
    if (Math.abs(di) < CAMBIO_DRASTICO_MIN) continue;
    const rifiutato = imp.pastiRifiutati?.[f];
    if (rifiutato != null && Math.abs(t.daMin - rifiutato) < PASSO_PASTI_MIN) continue;
    out[f] = { daMin: t.daMin, aMin: t.aMin, di };
  }
  return Object.keys(out).length ? out : null;
}

// Lo studente accetta il cambio (o ne sceglie un altro orario): vale come una modifica dal Profilo.
export function accettaCambio(imp = {}, fascia, orario, oggi) {
  const rifiutati = { ...(imp.pastiRifiutati ?? {}) };
  delete rifiutati[fascia];
  return { ...cambiaAbituale(imp, fascia, orario, oggi), pastiRifiutati: rifiutati };
}

// Lo studente rifiuta: l'orario previsto resta, e la domanda non torna finché quello reale non si sposta.
export function rifiutaCambio(imp = {}, fascia, daMin) {
  return { pastiRifiutati: { ...(imp.pastiRifiutati ?? {}), [fascia]: daMin } };
}
