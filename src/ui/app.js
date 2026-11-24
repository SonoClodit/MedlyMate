// Avvio dell'app: navigazione tra le schermate, impostazioni e stato "fatto" (per ora solo nel browser).
import { addDays } from '../core/dates.js';
import { giornata, idBlocco } from '../core/oggi.js';
import { settimana } from '../core/settimana.js';
import { riepilogoEsami } from '../core/esami.js';
import { elencoInsegnamenti, filtraSeguite } from '../core/orari.js';
import { leggiElencoCorsi, annoAccademico, sceltaOrari, linkOrari } from '../core/corsiUnits.js';
import { validaTirocinio, minutiLiberi, espandiTirocinio } from '../core/occupazioni.js';
import { importaOrari, nomiNoti, serveAggiornare, seguitiValidi } from '../core/importazione.js';
import { costruisciStato, pianoPrecedente, daSalvare, validaModuli } from '../core/stato.js';
import { vistaOggi } from './oggi.js';
import { vistaSettimana } from './settimana.js';
import { vistaEsami } from './esami.js';
import { vistaProfilo } from './profilo.js';
import { temaSalvato, applicaTema } from './tema.js';

const due = (n) => String(n).padStart(2, '0');
const parametri = new URLSearchParams(location.search);

// ?oggi=AAAA-MM-GG e ?ora=HH:MM servono solo per provare le schermate su un giorno preciso
function oggiLocale() {
  const p = parametri.get('oggi');
  if (p && /^\d{4}-\d{2}-\d{2}$/.test(p)) return p;
  const d = new Date();
  return `${d.getFullYear()}-${due(d.getMonth() + 1)}-${due(d.getDate())}`;
}
function oraLocale() {
  const p = parametri.get('ora')?.match(/^(\d{1,2}):(\d{2})$/);
  if (p) return Number(p[1]) * 60 + Number(p[2]);
  const d = new Date();
  return d.getHours() * 60 + d.getMinutes();
}

// Salvataggio nel browser, sempre protetto: in navigazione privata resta solo in memoria.
function leggi(chiave, iniziale) {
  try { return JSON.parse(localStorage.getItem(chiave)) ?? iniziale; } catch { return iniziale; }
}
function scrivi(chiave, valore) {
  try { localStorage.setItem(chiave, JSON.stringify(valore)); } catch { /* resta in memoria */ }
}
const IMPOSTAZIONI_INIZIALI = {
  corso: 'medicina',
  anno: 2,
  oreStudio: { 0: 5, 1: 3, 2: 3, 3: 4, 4: 3, 5: 4, 6: 5 },
  seguiti: null, // null = tutti gli insegnamenti
  tirocini: [],
};
const CHIAVE_FATTI = 'medlymate.fatti'; // { id blocco: { esameId, minuti, data } }
const CHIAVE_IMP = 'medlymate.impostazioni';
const CHIAVE_ORARI = 'medlymate.orari';
const CHIAVE_APPELLI = 'medlymate.appelli'; // { 'corso|anno': { nome esame: { appelli, scelto } } }
const CHIAVE_MODULI = 'medlymate.moduli'; // { 'corso|anno': { nome esame: [{ nome, cfu }] } }
const CHIAVE_PIANO_GIORNO = 'medlymate.pianoGiorno'; // { data, blocchi }: per sapere domani cosa è rimasto indietro
let fatti = leggi(CHIAVE_FATTI, {});
let appelliTutti = leggi(CHIAVE_APPELLI, {});
let moduliTutti = leggi(CHIAVE_MODULI, {});
// lezioni importate: { lezioni, viste, sospensioni, ultima (ms), messaggio, link }
let orari = leggi(CHIAVE_ORARI, null);
let imp = { ...IMPOSTAZIONI_INIZIALI, ...leggi(CHIAVE_IMP, {}) };
const salvaImp = () => scrivi(CHIAVE_IMP, imp);

let piani = [];
let scartoSettimana = 0;
let esitoOrari = null;
let esitoTirocinio = null;
let esitiAppello = {};
let importazioneInCorso = false;

const CHIAVE_CORSI = 'medlymate.corsi';
const UN_GIORNO = 24 * 3600e3;
const chiaveCorso = () => `${imp.corso}|${imp.anno}`;
// le lezioni salvate valgono solo per il corso e l'anno per cui sono state scaricate
const orariValidi = () => (orari?.chiave === chiaveCorso() ? orari : null);

async function leggiApi(url) {
  const r = await fetch(url);
  const testo = await r.text();
  if (!r.ok) {
    let motivo = `errore ${r.status}`;
    try { motivo = JSON.parse(testo).errore ?? motivo; } catch { /* non JSON */ }
    throw new Error(motivo);
  }
  return testo;
}

// Elenco dei corsi di Agenda Web (codici di corso e anno): tenuto un giorno, solo Medicina e Odontoiatria.
async function elencoCorsi(aa) {
  const salvato = leggi(CHIAVE_CORSI, null);
  if (salvato?.aa === aa && Date.now() - salvato.ultima < UN_GIORNO) return salvato.corsi;
  try {
    const corsi = leggiElencoCorsi(await leggiApi(`./api/corsi?aa=${aa}`))
      .filter((c) => /^(MEDICINA E CHIRURGIA|ODONTOIATRIA E PROTESI DENTARIA)/i.test(c.label ?? ''))
      .map((c) => ({ label: c.label, valore: c.valore, elenco_anni: (c.elenco_anni ?? []).map((a) => ({ label: a.label, valore: a.valore, elenco_insegnamenti: (a.elenco_insegnamenti ?? []).map((i) => ({ label: i.label })) })) }));
    scrivi(CHIAVE_CORSI, { aa, corsi, ultima: Date.now() });
    return corsi;
  } catch (e) {
    if (salvato?.aa === aa) return salvato.corsi; // meglio un elenco di ieri che niente
    throw e;
  }
}

// Scarica le lezioni del corso e anno scelti, tramite le funzioni su Vercel (il browser non può leggere
// orari.units.it direttamente), e le confronta con quanto già visto. Se qualcosa va storto restano quelle già importate.
async function aggiornaOrari({ silenzioso = false } = {}) {
  if (importazioneInCorso || !piani.length) return;
  importazioneInCorso = true;
  const chiave = chiaveCorso();
  if (!silenzioso) { esitoOrari = { inCorso: true, ok: 'Scarico le lezioni da orari.units.it…' }; disegna(); }
  try {
    const aa = annoAccademico(oggiLocale());
    const scelta = sceltaOrari(await elencoCorsi(aa), imp);
    const link = linkOrari({ aa, ...scelta });
    const testo = await leggiApi(`./api/orari?link=${encodeURIComponent(link)}`);
    if (chiave !== chiaveCorso()) return; // nel frattempo è cambiato corso o anno
    const prima = orariValidi();
    const esito = importaOrari({ testo, nomi: [...scelta.insegnamenti, ...nomiNoti(piani, imp.corso, imp.anno)], viste: prima?.link === link ? prima.viste : [] });
    if (esito.vuoto && !esito.lezioni.length) throw new Error(`per ${scelta.etichetta} il calendario per ora è vuoto`);
    orari = { lezioni: esito.lezioni, viste: esito.nuoveViste, sospensioni: esito.sospensioni, ultima: Date.now(), messaggio: esito.messaggio, link, chiave, etichetta: scelta.etichetta, aa };
    scrivi(CHIAVE_ORARI, orari);
    imp = { ...imp, seguiti: seguitiValidi(imp.seguiti, esito.insegnamenti) };
    salvaImp();
    esitoOrari = silenzioso ? null : { ok: esito.vuoto ? 'Il sito non ha restituito lezioni: tengo quelle già importate' : `Importate ${esito.messaggio}` };
  } catch (e) {
    esitoOrari = { errore: `Non riesco a scaricare gli orari: ${e.message}.${orariValidi() ? ' Restano le lezioni già importate' : ''}` };
  } finally {
    importazioneInCorso = false;
    disegna();
    if (chiave !== chiaveCorso()) aggiornaOrari(); // corso o anno cambiati durante lo scaricamento
  }
}

function nota() {
  if (orariValidi()?.lezioni?.length) return '';
  return importazioneInCorso ? 'Sto scaricando le lezioni da orari.units.it.' : 'Lezioni non ancora scaricate da orari.units.it: controlla in Profilo.';
}

const appelliCorso = () => appelliTutti[chiaveCorso()] ?? {};
const moduliCorso = () => moduliTutti[chiaveCorso()] ?? {};
function salvaModuli(nuovi) {
  moduliTutti = { ...moduliTutti, [chiaveCorso()]: nuovi };
  scrivi(CHIAVE_MODULI, moduliTutti);
}
let moduliAperto = null; // esame il cui editor dei moduli resta aperto dopo il salvataggio
function salvaAppelli(nuovi) {
  appelliTutti = { ...appelliTutti, [chiaveCorso()]: nuovi };
  scrivi(CHIAVE_APPELLI, appelliTutti);
}

// Tutti i dati della giornata, ricalcolati a ogni ridisegno (sono pochi e il calcolo è rapido).
function calcola(oggi) {
  const lezioni = orariValidi()?.lezioni ?? [];
  const tirocini = (imp.tirocini ?? []).flatMap((t) => espandiTirocinio(t));
  const occupazioni = [...filtraSeguite(lezioni, imp.seguiti ?? null), ...tirocini];
  const liberi = (d) => minutiLiberi(d, imp.oreStudio, occupazioni);
  const precedente = pianoPrecedente(leggi(CHIAVE_PIANO_GIORNO, null), oggi);
  const stato = costruisciStato({ oggi, piani, corso: imp.corso, anno: imp.anno, appelli: appelliCorso(), moduli: moduliCorso(), liberi, fatti, pianoPrecedente: precedente?.chiave === chiaveCorso() ? precedente : null });
  const pianificati = stato.piano.blocchi.map((b) => (fatti[idBlocco(b)] ? { ...b, fatto: true } : b));
  // il piano di oggi resta salvato (con quello di ieri): domani i blocchi non spuntati diventano recuperi
  scrivi(CHIAVE_PIANO_GIORNO, daSalvare({ oggi, chiave: chiaveCorso(), blocchi: stato.piano.blocchi.filter((b) => b.data === oggi), precedente }));
  return { ...stato, lezioni, occupazioni, liberi, pianificati };
}

const main = document.getElementById('contenuto');
const VISTE = ['oggi', 'settimana', 'esami', 'profilo'];
const TITOLI = { oggi: 'Oggi', settimana: 'Settimana', esami: 'Esami', profilo: 'Profilo' };
const vistaCorrente = () => (VISTE.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'oggi');
const etichettaCorso = () => `${imp.corso === 'odontoiatria' ? 'Odontoiatria' : 'Medicina'} · ${imp.anno}° anno`;

function disegna({ focus = false } = {}) {
  const vista = vistaCorrente();
  const oggi = oggiLocale();
  const d = calcola(oggi);
  const pianificati = d.pianificati;
  const corso = etichettaCorso();
  document.title = `${TITOLI[vista]} · MedlyMate`;
  for (const a of document.querySelectorAll('.navigazione a')) {
    if (a.dataset.vista === vista) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  }

  // dopo il ridisegno il fuoco torna sul controllo che lo aveva
  const attivo = document.activeElement;
  const perDato = (k) => attivo?.dataset?.[k] && `[data-${k.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}="${CSS.escape(attivo.dataset[k])}"]`;
  const chiaveFuoco = attivo?.id || perDato('appello') || perDato('fatto') || perDato('settimana');

  if (vista === 'oggi') {
    const g = giornata({ oggi, occupazioni: d.occupazioni, pianificati, esami: d.esami, rischi: d.piano.rischi });
    const suggerimento = d.conData.some((e) => e.data > oggi) ? null : 'Aggiungi le date degli appelli in Esami e scegli quali dare: da lì nasce il piano di studio.';
    main.innerHTML = vistaOggi({ g, oraMin: oraLocale(), corso, nota: nota(), suggerimento });
  } else if (vista === 'settimana') {
    const s = settimana({ dataRif: addDays(oggi, 7 * scartoSettimana), oggi, occupazioni: d.occupazioni, pianificati, esami: d.esami });
    main.innerHTML = vistaSettimana({ s, corso, scarto: scartoSettimana, nota: nota() });
  } else if (vista === 'esami') {
    const esami = riepilogoEsami({ esami: d.esami, oggi, liberi: d.liberi, fattiMin: d.fattiMin, piano: d.piano });
    const mod = moduliCorso();
    const moduliInfo = Object.fromEntries(piani.filter((e) => e.corso === imp.corso && e.anno === imp.anno).map((e) => {
      const attuali = mod[e.nome] && validaModuli(e, mod[e.nome]) === null ? mod[e.nome] : null;
      return [e.nome, { cfu: e.cfu, suggeriti: e.moduli ?? [], attuali, aperto: moduliAperto === e.nome }];
    }));
    main.innerHTML = vistaEsami({ esami, corso, moduliInfo });
    for (const [i, x] of Object.entries(esitiAppello)) {
      const el = document.getElementById(`appello-${i}-esito`);
      if (el) { el.textContent = x.testo; el.classList.toggle('errore', Boolean(x.errore)); }
    }
  } else {
    main.innerHTML = vistaProfilo({ tema: temaSalvato(), corso, imp, insegnamenti: elencoInsegnamenti(d.lezioni), esitoOrari, esitoTirocinio, orari: orariValidi(), inCorso: importazioneInCorso });
  }

  if (focus) main.focus({ preventScroll: true });
  else if (chiaveFuoco && main.contains(attivo) === false) {
    const el = chiaveFuoco.startsWith('[') ? main.querySelector(chiaveFuoco) : document.getElementById(chiaveFuoco);
    el?.focus({ preventScroll: true });
  }
}

main.addEventListener('click', (ev) => {
  const fattoBtn = ev.target.closest('[data-fatto]');
  if (fattoBtn) {
    const id = fattoBtn.dataset.fatto;
    const oggi = oggiLocale();
    if (fatti[id]) delete fatti[id];
    else {
      const b = calcola(oggi).piano.blocchi.find((x) => idBlocco(x) === id);
      if (!b) return disegna();
      fatti[id] = { esameId: b.esameId, minuti: b.minuti, data: oggi };
    }
    scrivi(CHIAVE_FATTI, fatti);
    return disegna();
  }
  const sett = ev.target.closest('[data-settimana]');
  if (sett) {
    const n = Number(sett.dataset.settimana);
    scartoSettimana = n === 0 ? 0 : scartoSettimana + n;
    return disegna();
  }
  const appello = ev.target.closest('[data-appello]');
  if (appello) {
    const [esameId, data] = appello.dataset.appello.split('|');
    const tutti = appelliCorso();
    const e = tutti[esameId] ?? { appelli: [], scelto: null };
    salvaAppelli({ ...tutti, [esameId]: { ...e, scelto: e.scelto === data ? null : data } });
    return disegna();
  }
  const riunisci = ev.target.closest('[data-riunisci]');
  if (riunisci) {
    const { [riunisci.dataset.riunisci]: _tolto, ...resto } = moduliCorso();
    salvaModuli(resto);
    moduliAperto = null;
    return disegna();
  }
  const togli = ev.target.closest('[data-rimuovi-appello]');
  if (togli) {
    const [esameId, data] = togli.dataset.rimuoviAppello.split('|');
    const tutti = appelliCorso();
    const e = tutti[esameId] ?? { appelli: [], scelto: null };
    salvaAppelli({ ...tutti, [esameId]: { appelli: e.appelli.filter((d) => d !== data), scelto: e.scelto === data ? null : e.scelto } });
    const form = togli.closest('article')?.querySelector('form[data-modulo="appello"] input');
    disegna();
    if (form) document.getElementById(form.id)?.focus();
    return;
  }
  const rimuovi = ev.target.closest('[data-rimuovi-tirocinio]');
  if (rimuovi) {
    imp = { ...imp, tirocini: imp.tirocini.filter((t) => t.id !== rimuovi.dataset.rimuoviTirocinio) };
    salvaImp();
    esitoTirocinio = { ok: 'Tirocinio rimosso' };
    disegna();
    document.getElementById('tir-reparto')?.focus();
  }
});

main.addEventListener('change', (ev) => {
  const t = ev.target;
  if (t.name === 'tema') return applicaTema(t.value);
  if (t.name === 'corso' || t.name === 'anno') {
    // cambiano gli esami: le scelte legate ai vecchi esami non valgono più
    // gli appelli restano salvati per corso e anno: tornando indietro si ritrovano
    imp = { ...imp, [t.name]: t.name === 'anno' ? Number(t.value) : t.value, seguiti: null };
    salvaImp();
    disegna();
    aggiornaOrari();
    return;
  } else if (t.name === 'ore') {
    imp = { ...imp, oreStudio: { ...imp.oreStudio, [t.dataset.giorno]: Number(t.value) } };
  } else if (t.name === 'seguito') {
    const spuntati = [...main.querySelectorAll('input[name="seguito"]:checked')].map((x) => x.value);
    imp = { ...imp, seguiti: spuntati };
  } else return;
  salvaImp();
  disegna();
});

const minuti = (hhmm) => {
  const m = /^(\d{2}):(\d{2})$/.exec(hhmm ?? '');
  return m ? Number(m[1]) * 60 + Number(m[2]) : NaN;
};

main.addEventListener('submit', (ev) => {
  ev.preventDefault();
  const f = ev.target;
  const dati = new FormData(f);
  if (f.dataset.modulo === 'orari') {
    aggiornaOrari();
  } else if (f.dataset.modulo === 'moduli') {
    const esame = piani.find((e) => e.corso === imp.corso && e.anno === imp.anno && e.nome === f.dataset.esame);
    const nomi = dati.getAll('nome').map((x) => String(x).trim());
    const cfu = dati.getAll('cfu').map((x) => String(x).trim().replace(',', '.'));
    const moduli = nomi.map((nome, j) => ({ nome, cfu: cfu[j] === '' ? NaN : Number(cfu[j]) })).filter((m, j) => m.nome || cfu[j] !== '');
    const errore = esame ? validaModuli(esame, moduli) : 'Esame non trovato';
    const esito = f.querySelector('.esito');
    if (errore) {
      // tiene quanto scritto: aggiorna solo il messaggio
      esito.textContent = errore;
      esito.classList.add('errore');
      return;
    }
    salvaModuli({ ...moduliCorso(), [esame.nome]: moduli });
    moduliAperto = null;
    disegna();
  } else if (f.dataset.modulo === 'appello') {
    const esameId = f.dataset.esame;
    const input = f.querySelector('input[name="data"]');
    const data = String(dati.get('data') ?? '');
    const oggi = oggiLocale();
    const i = input.id.replace('appello-', '');
    esitiAppello = {};
    if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) esitiAppello[i] = { errore: true, testo: 'Scegli una data' };
    else if (data <= oggi) esitiAppello[i] = { errore: true, testo: 'Scegli una data dopo oggi' };
    else {
      const tutti = appelliCorso();
      const e = tutti[esameId] ?? { appelli: [], scelto: null };
      if (e.appelli.includes(data)) esitiAppello[i] = { testo: 'Questo appello c’è già' };
      else {
        const primo = !e.scelto;
        salvaAppelli({ ...tutti, [esameId]: { appelli: [...e.appelli, data].sort(), scelto: e.scelto ?? data } });
        esitiAppello[i] = { testo: primo ? 'Appello aggiunto e scelto: l’esame entra nel piano' : 'Appello aggiunto' };
      }
    }
    disegna();
    document.getElementById(input.id)?.focus();
  } else if (f.dataset.modulo === 'tirocinio') {
    const t = {
      reparto: String(dati.get('reparto') ?? '').trim(),
      dal: String(dati.get('dal') ?? ''),
      al: String(dati.get('al') ?? ''),
      giorni: dati.getAll('giorni').map(Number),
      daMin: minuti(dati.get('da')),
      aMin: minuti(dati.get('a')),
    };
    const errore = validaTirocinio(t);
    if (errore) {
      esitoTirocinio = { errore };
      // tiene quanto già scritto: aggiorna solo il messaggio
      const esito = document.getElementById('tirocinio-esito');
      esito.textContent = errore;
      esito.classList.add('errore');
      return;
    }
    imp = { ...imp, tirocini: [...(imp.tirocini ?? []), { ...t, id: `t${Date.now()}` }] };
    salvaImp();
    esitoTirocinio = { ok: `Tirocinio in ${t.reparto} aggiunto` };
    disegna();
    document.getElementById('tir-reparto')?.focus();
  }
});

window.addEventListener('hashchange', () => {
  esitoOrari = null;
  esitoTirocinio = null;
  esitiAppello = {};
  window.scrollTo(0, 0);
  disegna({ focus: true });
});
// la riga "adesso" sulla barra si sposta ogni minuto
setInterval(() => { if (vistaCorrente() === 'oggi' && !main.contains(document.activeElement)) disegna(); }, 60000);

fetch('./src/data/piani.json')
  .then((r) => r.json())
  .then((p) => {
    piani = p;
    disegna();
    if (serveAggiornare(orariValidi()?.ultima, Date.now())) aggiornaOrari({ silenzioso: true });
  })
  .catch(() => { main.innerHTML = '<p class="frase">Non riesco a caricare il piano di studi. Controlla la connessione e riprova.</p>'; });

// App installabile e apribile senza rete
if ('serviceWorker' in navigator && location.protocol === 'https:') {
  navigator.serviceWorker.register('/sw.js').catch(() => { /* senza service worker l'app funziona lo stesso, solo online */ });
}
