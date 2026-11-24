// Avvio dell'app: navigazione tra le schermate, impostazioni e stato "fatto" (per ora solo nel browser).
import { addDays } from '../core/dates.js';
import { giornata, idBlocco } from '../core/oggi.js';
import { settimana } from '../core/settimana.js';
import { riepilogoEsami } from '../core/esami.js';
import { elencoInsegnamenti, filtraSeguite } from '../core/orari.js';
import { leggiElencoCorsi, annoAccademico, sceltaOrari, linkOrari } from '../core/corsiUnits.js';
import { validaTirocinio, minutiLiberi, espandiTirocinio, espandiImpegno, validaImpegno, giornataDi, validaSessione, inSessione, occupazioniDaGiorni, opzioniDel, validaEvento } from '../core/occupazioni.js';
import { semestreDi, periodiDaCorsi } from '../core/semestri.js';
import { importaOrari, nomiNoti, serveAggiornare, seguitiValidi } from '../core/importazione.js';
import { costruisciStato, pianoPrecedente, daSalvare, validaModuli, nuoviRischi } from '../core/stato.js';
import { formatoDurata, nomeLeggibile } from '../core/testi.js';
import { vistaOggi, impostaGiornata } from './oggi.js';
import { vistaSettimana } from './settimana.js';
import { vistaEsami } from './esami.js';
import { vistaProfilo } from './profilo.js';
import { temaSalvato, applicaTema } from './tema.js';
import { dopoDisegno, togliSplash } from './movimento.js';
import { MARCHIO } from './html.js';
import { CHIAVI_SINCRONIZZATE, scegliStato, serveConfigurazione, passoConfigurazione, PASSI } from '../core/sincronia.js';
import { validaCredenziali, tokenDaHash } from '../core/account.js';
import * as account from './account.js';
import { vistaAccesso, vistaNuovaPassword, vistaConfigurazione } from './accesso.js';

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
function scriviGrezzo(chiave, valore) {
  try {
    if (valore === undefined || valore === null) localStorage.removeItem(chiave);
    else localStorage.setItem(chiave, JSON.stringify(valore));
  } catch { /* resta in memoria */ }
}
// I dati dello studente si salvano sul dispositivo e, se è cambiato qualcosa, anche nel suo account.
function scrivi(chiave, valore) {
  const nuovo = JSON.stringify(valore);
  try { if (localStorage.getItem(chiave) === nuovo) return; } catch { /* niente */ }
  scriviGrezzo(chiave, valore);
  if (Object.values(SINCRONIZZATE).includes(chiave)) {
    scriviGrezzo(CHIAVE_AGGIORNATO, new Date().toISOString());
    scriviGrezzo(CHIAVE_DA_CARICARE, true);
    programmaCaricamento();
  }
}
const IMPOSTAZIONI_INIZIALI = {
  corso: 'medicina',
  anno: 2,
  oreStudio: { 0: 5, 1: 3, 2: 3, 3: 4, 4: 3, 5: 4, 6: 5 },
  seguiti: null, // null = tutti gli insegnamenti
  tirocini: [],
  impegni: [], // impegni personali: { id, nome, ricorrente, giorni, data, daMin, aMin }
  giornata: {}, // { inizioMin, fineMin, preparazioneMin, preferenza: 'mattina' | 'sera' }
  semestri: {}, // scelte dello studente: { nome esame: 1 | 2 }
  sessioni: [], // periodi di sessione: { id, dal, al }
  oreSessione: null, // massimo in sessione; null = tutto il tempo libero
  perGiorno: {}, // modifiche rapide di un giorno: { data: { inizioMin, eventi: [{ id, tipo, daMin, aMin }] } }
};
const CHIAVE_FATTI = 'medlymate.fatti'; // { id blocco: { esameId, minuti, data } }
const CHIAVE_IMP = 'medlymate.impostazioni';
const CHIAVE_ORARI = 'medlymate.orari';
const CHIAVE_APPELLI = 'medlymate.appelli'; // { 'corso|anno': { nome esame: { appelli, scelto } } }
const CHIAVE_MODULI = 'medlymate.moduli'; // { 'corso|anno': { nome esame: [{ nome, cfu }] } }
const CHIAVE_PIANO_GIORNO = 'medlymate.pianoGiorno'; // { data, blocchi }: per sapere domani cosa è rimasto indietro
const SINCRONIZZATE = { impostazioni: CHIAVE_IMP, appelli: CHIAVE_APPELLI, moduli: CHIAVE_MODULI, fatti: CHIAVE_FATTI, pianoGiorno: CHIAVE_PIANO_GIORNO };
const CHIAVE_AGGIORNATO = 'medlymate.aggiornato'; // quando sono cambiati per l'ultima volta i dati sincronizzati
const CHIAVE_DA_CARICARE = 'medlymate.daCaricare';
const CHIAVE_UTENTE = 'medlymate.utente'; // di chi sono i dati su questo dispositivo
let fatti = leggi(CHIAVE_FATTI, {});
let appelliTutti = leggi(CHIAVE_APPELLI, {});
let moduliTutti = leggi(CHIAVE_MODULI, {});
// lezioni importate: { lezioni, viste, sospensioni, ultima (ms), messaggio, link }
let orari = leggi(CHIAVE_ORARI, null);
let imp = { ...IMPOSTAZIONI_INIZIALI, ...leggi(CHIAVE_IMP, {}) };
const salvaImp = () => scrivi(CHIAVE_IMP, imp);

// ---- Sincronizzazione con l'account ----
const raccogli = () => Object.fromEntries(CHIAVI_SINCRONIZZATE.map((k) => [k, leggi(SINCRONIZZATE[k], undefined)]).filter(([, v]) => v !== undefined));
function ricarica() {
  fatti = leggi(CHIAVE_FATTI, {});
  appelliTutti = leggi(CHIAVE_APPELLI, {});
  moduliTutti = leggi(CHIAVE_MODULI, {});
  imp = { ...IMPOSTAZIONI_INIZIALI, ...leggi(CHIAVE_IMP, {}) };
}
function applica(dati, aggiornato) {
  for (const k of CHIAVI_SINCRONIZZATE) scriviGrezzo(SINCRONIZZATE[k], dati?.[k]);
  scriviGrezzo(CHIAVE_AGGIORNATO, aggiornato);
  scriviGrezzo(CHIAVE_DA_CARICARE, null);
  ricarica();
}
function svuotaDatiLocali() {
  applica({}, null);
  scriviGrezzo(CHIAVE_UTENTE, null);
}
let timerCaricamento = null;
function programmaCaricamento(attesa = 1500) {
  clearTimeout(timerCaricamento);
  timerCaricamento = setTimeout(async () => {
    if (!account.utente() || !leggi(CHIAVE_DA_CARICARE, false)) return;
    try {
      await account.salvaStatoRemoto(raccogli(), leggi(CHIAVE_AGGIORNATO, new Date().toISOString()));
      scriviGrezzo(CHIAVE_DA_CARICARE, null);
    } catch { /* senza rete: riprova quando torna o alla prossima modifica */ }
  }, attesa);
}
// All'avvio e quando l'app torna in primo piano: prende la copia più recente tra dispositivo e account.
async function sincronizza() {
  const io = account.utente();
  if (!io) return false;
  const remoto = await account.leggiStatoRemoto();
  const scelta = scegliStato({ locale: { dati: raccogli(), aggiornato: leggi(CHIAVE_AGGIORNATO, null), utente: leggi(CHIAVE_UTENTE, null) }, remoto, utente: io.id });
  const cambia = scelta.usa === 'remoto' && remoto.aggiornato !== leggi(CHIAVE_AGGIORNATO, null);
  if (scelta.usa === 'remoto') applica(scelta.dati, remoto.aggiornato);
  else if (scelta.usa === 'nessuno') applica({}, null); // dati di un altro utente su questo dispositivo: via
  scriviGrezzo(CHIAVE_UTENTE, io.id);
  if (scelta.carica) { scriviGrezzo(CHIAVE_DA_CARICARE, true); programmaCaricamento(0); }
  return cambia;
}

let piani = [];
let scartoSettimana = 0;
let esitoOrari = null;
let esitoTirocinio = null;
let esitiAppello = {};
let esitoImpegno = null;
let esitoSessione = null;
let ritocchiAperto = false; // il riquadro "Oggi cambia qualcosa?" resta aperto mentre lo si usa

// "Cambia materia" in Oggi: esami tra cui scegliere, effetto di ogni scelta, blocchi contati per un altro esame.
function cambioMateria(d, oggi) {
  const nome = new Map(d.esami.map((e) => [e.id, nomeLeggibile(e.nome)]));
  const candidati = d.conData.filter((e) => e.data > oggi).map((e) => ({ esameId: e.id, nome: nome.get(e.id) }));
  const minutiDi = (id) => d.piano.blocchi.filter((b) => idBlocco(b) === id).reduce((t, b) => t + b.minuti, 0);
  const effetto = (esameId, minuti) => {
    const rischi = nuoviRischi(d.piano, d.simula({ esameId, minuti }));
    if (!rischi.length) return 'Nessun esame va a rischio';
    return `Attenzione: così ${rischi.map((r) => `${nome.get(r.esameId)} va a rischio di ${formatoDurata(Math.round(r.mancantiMin / 15) * 15 || r.mancantiMin)}`).join(', ')}`;
  };
  const contatoPer = {};
  for (const [id, f] of Object.entries(fatti)) {
    if (f.esameId && f.esameId !== id.split('|')[0]) contatoPer[id] = nome.get(f.esameId) ?? nomeLeggibile(f.esameId);
  }
  return { candidati, effetto, minutiDi, contatoPer };
}

// Modifica la giornata di oggi; tiene solo le modifiche delle ultime due settimane.
function cambiaOggi(fn, { apri = true } = {}) {
  const oggi = oggiLocale();
  const limite = addDays(oggi, -14);
  const tenuti = Object.fromEntries(Object.entries(imp.perGiorno ?? {}).filter(([d]) => d >= limite));
  const g = { eventi: [], ...(tenuti[oggi] ?? {}) };
  fn(g);
  imp = { ...imp, perGiorno: { ...tenuti, [oggi]: g } };
  salvaImp();
  if (apri) ritocchiAperto = true;
  disegna();
}
let importazioneInCorso = false;
let fase = 'caricamento'; // accesso | nuova-password | configurazione | app
let modoAccesso = 'accedi';
let esitoAccesso = null;
let emailAccesso = '';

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
  if (salvato?.aa === aa && salvato.versione === 2 && Date.now() - salvato.ultima < UN_GIORNO) return salvato.corsi;
  try {
    const corsi = leggiElencoCorsi(await leggiApi(`./api/corsi?aa=${aa}`))
      .filter((c) => /^(MEDICINA E CHIRURGIA|ODONTOIATRIA E PROTESI DENTARIA)/i.test(c.label ?? ''))
      .map((c) => ({ label: c.label, valore: c.valore, periodi: (c.periodi ?? []).map((x) => ({ id: x.id, label: x.label })), elenco_anni: (c.elenco_anni ?? []).map((a) => ({ label: a.label, valore: a.valore, elenco_insegnamenti: (a.elenco_insegnamenti ?? []).map((i) => ({ label: i.label, id_periodo: i.id_periodo })) })) }));
    scrivi(CHIAVE_CORSI, { aa, corsi, ultima: Date.now(), versione: 2 });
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
  const impegni = (imp.impegni ?? []).flatMap((x) => espandiImpegno(x, addDays(oggi, -14), addDays(oggi, 400)));
  const eventi = occupazioniDaGiorni(imp.perGiorno ?? {});
  const occupazioni = [...filtraSeguite(lezioni, imp.seguiti ?? null), ...tirocini, ...impegni, ...eventi];
  const opzioni = giornataDi({ ...(imp.giornata ?? {}), sessioni: imp.sessioni ?? [], oreSessione: imp.oreSessione ?? null, perGiorno: imp.perGiorno ?? {} });
  const liberi = (d) => minutiLiberi(d, imp.oreStudio, occupazioni, opzioni);
  const precedente = pianoPrecedente(leggi(CHIAVE_PIANO_GIORNO, null), oggi);
  const scelti = imp.perGiorno?.[oggi]?.scelti ?? [];
  const argomenti = { oggi, piani, corso: imp.corso, anno: imp.anno, appelli: appelliCorso(), moduli: moduliCorso(), liberi, fatti, pianoPrecedente: precedente?.chiave === chiaveCorso() ? precedente : null };
  const stato = costruisciStato({ ...argomenti, scelti });
  // "oggi preferisco studiare…": il piano che si avrebbe aggiungendo una scelta (per mostrarne l'effetto)
  const simula = (altra) => costruisciStato({ ...argomenti, scelti: [...scelti, altra] }).piano;
  const pianificati = stato.piano.blocchi.map((b) => (fatti[idBlocco(b)] ? { ...b, fatto: true } : b));
  // il piano di oggi resta salvato (con quello di ieri): domani i blocchi non spuntati diventano recuperi
  scrivi(CHIAVE_PIANO_GIORNO, daSalvare({ oggi, chiave: chiaveCorso(), blocchi: stato.piano.blocchi.filter((b) => b.data === oggi), precedente }));
  return { ...stato, lezioni, occupazioni, liberi, pianificati, opzioni, simula };
}

const main = document.getElementById('contenuto');
const VISTE = ['oggi', 'settimana', 'esami', 'profilo'];
const TITOLI = { oggi: 'Oggi', settimana: 'Settimana', esami: 'Esami', profilo: 'Profilo' };
const vistaCorrente = () => (VISTE.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'oggi');
const etichettaCorso = () => `${imp.corso === 'odontoiatria' ? 'Odontoiatria' : 'Medicina'} · ${imp.anno}° anno`;

function disegnaFuoriApp() {
  if (fase === 'caricamento') {
    main.innerHTML = `<div class="accesso">${MARCHIO}<p class="frase" role="status">Un momento…</p></div>`;
  } else if (fase === 'accesso') {
    document.title = 'Accedi · MedlyMate';
    main.innerHTML = vistaAccesso({ modo: modoAccesso, esito: esitoAccesso, email: emailAccesso });
  } else if (fase === 'nuova-password') {
    document.title = 'Nuova password · MedlyMate';
    main.innerHTML = vistaNuovaPassword({ esito: esitoAccesso });
  } else {
    document.title = 'Configurazione · MedlyMate';
    main.innerHTML = vistaConfigurazione({ passo: passoConfigurazione(imp), imp, insegnamenti: elencoInsegnamenti(orariValidi()?.lezioni ?? []), orari: orariValidi(), esitoOrari, inCorso: importazioneInCorso });
  }
}

function disegna({ focus = false } = {}) {
  document.body.classList.toggle('fuori-app', fase !== 'app');
  if (fase !== 'app') {
    const attivo = document.activeElement;
    const id = attivo?.id;
    disegnaFuoriApp();
    if (focus) main.focus({ preventScroll: true });
    else if (id && !main.contains(attivo)) document.getElementById(id)?.focus({ preventScroll: true });
    if (fase !== 'caricamento') togliSplash();
    return;
  }
  const vista = vistaCorrente();
  const oggi = oggiLocale();
  const d = calcola(oggi);
  const pianificati = d.pianificati;
  impostaGiornata(vista === 'oggi' ? opzioniDel(oggi, d.opzioni) : d.opzioni);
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
    const g = giornata({ oggi, occupazioni: d.occupazioni, pianificati, esami: d.esami, rischi: d.piano.rischi, opzioni: d.opzioni });
    const suggerimento = d.conData.some((e) => e.data > oggi) ? null : 'Aggiungi le date degli appelli in Esami e scegli quali dare: da lì nasce il piano di studio.';
    main.innerHTML = vistaOggi({ g, oraMin: oraLocale(), corso, nota: nota(), suggerimento, sessione: inSessione(oggi, imp.sessioni ?? []),
      oggiDati: imp.perGiorno?.[oggi] ?? null, inizioBase: d.opzioni.inizioMin, fineMin: d.opzioni.fineMin, ritocchiAperto, cambio: cambioMateria(d, oggi) });
  } else if (vista === 'settimana') {
    const s = settimana({ dataRif: addDays(oggi, 7 * scartoSettimana), oggi, occupazioni: d.occupazioni, pianificati, esami: d.esami, opzioni: d.opzioni });
    main.innerHTML = vistaSettimana({ s, corso, scarto: scartoSettimana, nota: nota() });
  } else if (vista === 'esami') {
    const esami = riepilogoEsami({ esami: d.esami, oggi, liberi: d.liberi, fattiMin: d.fattiMin, piano: d.piano });
    const mod = moduliCorso();
    const moduliInfo = Object.fromEntries(piani.filter((e) => e.corso === imp.corso && e.anno === imp.anno).map((e) => {
      const attuali = mod[e.nome] && validaModuli(e, mod[e.nome]) === null ? mod[e.nome] : null;
      return [e.nome, { cfu: e.cfu, suggeriti: e.moduli ?? [], attuali, aperto: moduliAperto === e.nome }];
    }));
    const periodi = periodiDaCorsi(leggi(CHIAVE_CORSI, null)?.corsi ?? [], imp.anno);
    const semestri = Object.fromEntries(piani.filter((e) => e.corso === imp.corso && e.anno === imp.anno)
      .map((e) => [e.nome, semestreDi(e, periodi, imp.semestri?.[e.nome])]));
    main.innerHTML = vistaEsami({ esami, corso, moduliInfo, semestri });
    for (const [i, x] of Object.entries(esitiAppello)) {
      const el = document.getElementById(`appello-${i}-esito`);
      if (el) { el.textContent = x.testo; el.classList.toggle('errore', Boolean(x.errore)); }
    }
  } else {
    main.innerHTML = vistaProfilo({ tema: temaSalvato(), corso, imp, insegnamenti: elencoInsegnamenti(d.lezioni), esitoOrari, esitoTirocinio, esitoImpegno, esitoSessione, orari: orariValidi(), inCorso: importazioneInCorso, email: account.utente()?.email });
  }

  if (focus) main.focus({ preventScroll: true });
  else if (chiaveFuoco && main.contains(attivo) === false) {
    const el = chiaveFuoco.startsWith('[') ? main.querySelector(chiaveFuoco) : document.getElementById(chiaveFuoco);
    el?.focus({ preventScroll: true });
  }
  document.querySelector('.navigazione')?.style.setProperty('--i', VISTE.indexOf(vista));
  dopoDisegno(main, { entrata: focus });
  togliSplash();
}

main.addEventListener('click', async (ev) => {
  const vai = ev.target.closest('[data-vai]');
  if (vai) {
    // indice del Profilo: porta alla sezione e sposta lì il fuoco (anche per i lettori di schermo)
    const t = document.getElementById(vai.dataset.vai);
    t?.setAttribute('tabindex', '-1');
    t?.closest('section')?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
    t?.focus({ preventScroll: true });
    return;
  }
  const modo = ev.target.closest('[data-modo-accesso]');
  if (modo) {
    emailAccesso = main.querySelector('#acc-email')?.value ?? emailAccesso;
    modoAccesso = modo.dataset.modoAccesso;
    esitoAccesso = null;
    disegna();
    document.getElementById('acc-email')?.focus();
    return;
  }
  const passo = ev.target.closest('[data-passo]');
  if (passo) {
    const i = PASSI.indexOf(passoConfigurazione(imp));
    if (passo.dataset.passo === 'indietro') imp = { ...imp, passo: PASSI[Math.max(0, i - 1)] };
    else if (i < PASSI.length - 1) imp = { ...imp, passo: PASSI[i + 1] };
    else {
      const { passo: _p, ...resto } = imp;
      imp = { ...resto, configurato: true };
      fase = 'app';
      const conAppelli = Object.values(appelliCorso()).some((e) => e.scelto);
      history.replaceState(null, '', `${location.pathname}${location.search}${conAppelli ? '#oggi' : '#esami'}`);
    }
    salvaImp();
    if (imp.passo === 'lezioni' && !orariValidi() && !importazioneInCorso) aggiornaOrari();
    window.scrollTo(0, 0);
    disegna({ focus: true });
    return;
  }
  if (ev.target.closest('[data-esci]')) {
    clearTimeout(timerCaricamento);
    if (leggi(CHIAVE_DA_CARICARE, false)) { try { await account.salvaStatoRemoto(raccogli(), leggi(CHIAVE_AGGIORNATO, new Date().toISOString())); } catch { /* pazienza */ } }
    await account.esci();
    svuotaDatiLocali();
    fase = 'accesso';
    modoAccesso = 'accedi';
    esitoAccesso = { ok: 'Sei uscito. I tuoi dati restano nel tuo account' };
    disegna({ focus: true });
    return;
  }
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
  const scegli = ev.target.closest('[data-scegli]');
  if (scegli) {
    const [esameId, idOrigine] = scegli.dataset.scegli.split(/\|(.*)/s);
    const minuti = calcola(oggiLocale()).piano.blocchi.filter((b) => idBlocco(b) === idOrigine).reduce((t, b) => t + b.minuti, 0);
    if (minuti > 0) cambiaOggi((g) => { g.scelti = [...(g.scelti ?? []), { esameId, minuti }]; }, { apri: false });
    return;
  }
  const annulla = ev.target.closest('[data-annulla-scelta]');
  if (annulla) return cambiaOggi((g) => { g.scelti = (g.scelti ?? []).filter((x) => x.esameId !== annulla.dataset.annullaScelta); }, { apri: false });
  const studiato = ev.target.closest('[data-studiato]');
  if (studiato) {
    // "ho studiato altro": il blocco è fatto, ma le ore contano per l'esame studiato davvero
    const valore = studiato.dataset.studiato;
    const esameId = valore.slice(valore.lastIndexOf('|') + 1);
    const id = valore.slice(0, valore.lastIndexOf('|'));
    const oggi = oggiLocale();
    const minuti = calcola(oggi).piano.blocchi.filter((b) => idBlocco(b) === id).reduce((t, b) => t + b.minuti, 0) || fatti[id]?.minuti;
    if (minuti) { fatti[id] = { esameId, minuti, data: fatti[id]?.data ?? oggi }; scrivi(CHIAVE_FATTI, fatti); }
    return disegna();
  }
  if (ev.target.closest('[data-inizio-adesso]')) {
    const adesso = Math.ceil(oraLocale() / 5) * 5;
    return cambiaOggi((g) => { g.inizioMin = adesso; });
  }
  if (ev.target.closest('[data-inizio-reset]')) return cambiaOggi((g) => { delete g.inizioMin; });
  const togliEvento = ev.target.closest('[data-togli-evento]');
  if (togliEvento) return cambiaOggi((g) => { g.eventi = g.eventi.filter((e) => e.id !== togliEvento.dataset.togliEvento); });
  const riquadro = ev.target.closest('.ritocchi > summary');
  if (riquadro) { ritocchiAperto = !riquadro.parentElement.open; return; }
  const togliSessione = ev.target.closest('[data-rimuovi-sessione]');
  if (togliSessione) {
    imp = { ...imp, sessioni: (imp.sessioni ?? []).filter((x) => x.id !== togliSessione.dataset.rimuoviSessione) };
    salvaImp();
    esitoSessione = { ok: 'Periodo di sessione tolto' };
    disegna();
    document.getElementById('ses-dal')?.focus();
    return;
  }
  const togliImpegno = ev.target.closest('[data-rimuovi-impegno]');
  if (togliImpegno) {
    imp = { ...imp, impegni: (imp.impegni ?? []).filter((x) => x.id !== togliImpegno.dataset.rimuoviImpegno) };
    salvaImp();
    esitoImpegno = { ok: 'Impegno tolto' };
    disegna();
    document.getElementById('imp-nome')?.focus();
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
  } else if (['preferenza', 'giornata-inizio', 'giornata-fine', 'preparazione'].includes(t.name)) {
    const campo = { preferenza: 'preferenza', 'giornata-inizio': 'inizioMin', 'giornata-fine': 'fineMin', preparazione: 'preparazioneMin' }[t.name];
    imp = { ...imp, giornata: { ...(imp.giornata ?? {}), [campo]: t.name === 'preferenza' ? t.value : Number(t.value) } };
  } else if (t.name === 'inizio-oggi') {
    const m = minuti(t.value);
    if (Number.isFinite(m)) cambiaOggi((g) => { g.inizioMin = m; });
    return;
  } else if (t.name === 'tipo-evento') {
    // orario di fine proposto: pausa 30 min, pasto 1 h, uscita fino a fine giornata
    const da = minuti(main.querySelector('#evento-da')?.value);
    const fine = giornataDi(imp.giornata).fineMin;
    const a = t.value === 'uscita' ? fine : Math.min(fine, da + (t.value === 'pasto' ? 60 : 30));
    const campo = main.querySelector('#evento-a');
    if (campo && Number.isFinite(da)) campo.value = a >= 1440 ? '23:59' : `${String(Math.floor(a / 60)).padStart(2, '0')}:${String(a % 60).padStart(2, '0')}`;
    return;
  } else if (t.name === 'ore-sessione') {
    imp = { ...imp, oreSessione: t.value === '' ? null : Number(t.value) };
  } else if (t.name === 'semestre') {
    imp = { ...imp, semestri: { ...(imp.semestri ?? {}), [t.dataset.esame]: Number(t.value) } };
  } else if (t.name === 'ricorrente' || t.closest('form[data-modulo="impegno"]')) {
    return; // campi del modulo impegno: si salvano con "Aggiungi impegno"
  } else if (t.name === 'ore-tutti') {
    if (t.value === '') return;
    imp = { ...imp, oreStudio: Object.fromEntries([0, 1, 2, 3, 4, 5, 6].map((g) => [g, Number(t.value)])) };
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

main.addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const f = ev.target;
  const dati = new FormData(f);
  if (f.dataset.modulo === 'accesso') {
    const modoF = f.dataset.modo;
    const email = String(dati.get('email') ?? '').trim();
    const password = String(dati.get('password') ?? '');
    emailAccesso = email;
    const errore = validaCredenziali({ email, password, modo: modoF });
    if (errore) { esitoAccesso = { errore }; return disegna(); }
    esitoAccesso = { inCorso: true };
    disegna();
    try {
      if (modoF === 'accedi') {
        await account.accedi(email, password);
        esitoAccesso = null;
        return entra();
      }
      if (modoF === 'registrati') {
        if (await account.registrati(email, password)) { esitoAccesso = null; return entra(); }
        modoAccesso = 'accedi';
        esitoAccesso = { ok: `Ti abbiamo mandato un’email a ${email}: apri il link per confermare l’indirizzo, poi accedi` };
      } else {
        await account.recuperaPassword(email);
        modoAccesso = 'accedi';
        esitoAccesso = { ok: 'Se esiste un account con questa email, ti arriva un link per scegliere una nuova password' };
      }
    } catch (e) {
      esitoAccesso = { errore: e.message };
    }
    disegna();
    document.getElementById('accesso-esito')?.focus?.();
    return;
  }
  if (f.dataset.modulo === 'nuova-password') {
    const password = String(dati.get('password') ?? '');
    if (password.length < 8) { esitoAccesso = { errore: 'La password deve avere almeno 8 caratteri' }; return disegna(); }
    try {
      await account.nuovaPassword(password);
      esitoAccesso = null;
      return entra();
    } catch (e) {
      esitoAccesso = { errore: e.message };
      return disegna();
    }
  }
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
  } else if (f.dataset.modulo === 'evento') {
    const a = String(dati.get('a') ?? '');
    const x = { tipo: String(dati.get('tipo-evento') ?? ''), daMin: minuti(dati.get('da')), aMin: a === '00:00' || a === '23:59' ? 1440 : minuti(a) };
    const errore = validaEvento(x);
    if (errore) {
      const esito = document.getElementById('evento-esito');
      esito.textContent = errore;
      esito.classList.add('errore');
      return;
    }
    cambiaOggi((g) => { g.eventi = [...g.eventi, { ...x, id: `e${Date.now()}` }].sort((p, q) => p.daMin - q.daMin); });
  } else if (f.dataset.modulo === 'sessione') {
    const x = { dal: String(dati.get('dal') ?? ''), al: String(dati.get('al') ?? '') };
    const errore = validaSessione(x);
    const esito = document.getElementById('sessione-esito');
    if (errore) {
      esito.textContent = errore;
      esito.classList.add('errore');
      return;
    }
    imp = { ...imp, sessioni: [...(imp.sessioni ?? []), { ...x, id: `s${Date.now()}` }].sort((a, b) => a.dal.localeCompare(b.dal)) };
    salvaImp();
    esitoSessione = { ok: 'Sessione aggiunta: in quei giorni il piano usa il tempo libero che scegli' };
    disegna();
    document.getElementById('ses-dal')?.focus();
  } else if (f.dataset.modulo === 'impegno') {
    const a = String(dati.get('a') ?? '');
    const x = {
      nome: String(dati.get('nome') ?? '').trim(),
      ricorrente: dati.get('ricorrente') !== 'no',
      giorni: dati.getAll('giorni').map(Number),
      data: String(dati.get('data') ?? ''),
      daMin: minuti(dati.get('da')),
      aMin: a === '00:00' ? 1440 : minuti(a), // mezzanotte = fine giornata
    };
    const errore = validaImpegno(x);
    const esito = document.getElementById('impegno-esito');
    if (errore) {
      esito.textContent = errore;
      esito.classList.add('errore');
      return;
    }
    const nuovo = x.ricorrente ? { ...x, data: null } : { ...x, giorni: [] };
    imp = { ...imp, impegni: [...(imp.impegni ?? []), { ...nuovo, id: `i${Date.now()}` }] };
    salvaImp();
    esitoImpegno = { ok: `${x.nome} aggiunto: il piano ne tiene conto` };
    disegna();
    document.getElementById('imp-nome')?.focus();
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

window.addEventListener('hashchange', async () => {
  if (await gestisciLink()) return;
  if (fase !== 'app') return;
  esitoOrari = null;
  esitoTirocinio = null;
  esitiAppello = {};
  esitoImpegno = null;
  esitoSessione = null;
  ritocchiAperto = false;
  window.scrollTo(0, 0);
  disegna({ focus: true });
});
// la riga "adesso" sulla barra si sposta ogni minuto
setInterval(() => { if (fase === 'app' && vistaCorrente() === 'oggi' && !main.contains(document.activeElement)) disegna(); }, 60000);

// Tornando all'app (per esempio dall'iPad all'iPhone) prende le modifiche più recenti; con la rete carica quelle in sospeso.
document.addEventListener('visibilitychange', async () => {
  if (document.visibilityState !== 'visible' || fase !== 'app' || !account.utente()) return;
  try { if (await sincronizza()) disegna(); } catch { /* senza rete si continua con i dati del dispositivo */ }
  programmaCaricamento(0);
});
window.addEventListener('online', () => programmaCaricamento(0));

// Dopo l'accesso: dati dall'account, poi configurazione iniziale o app.
async function entra() {
  fase = 'caricamento';
  disegna();
  try {
    await sincronizza();
  } catch (e) {
    // senza rete si entra lo stesso, ma solo se i dati sul dispositivo sono di questo utente
    if (leggi(CHIAVE_UTENTE, null) !== account.utente()?.id) {
      fase = 'accesso';
      esitoAccesso = { errore: `Non riesco a leggere i tuoi dati: ${e.message}` };
      return disegna();
    }
  }
  fase = serveConfigurazione(imp) ? 'configurazione' : 'app';
  if (fase === 'configurazione' && passoConfigurazione(imp) === 'lezioni' && !orariValidi()) aggiornaOrari();
  disegna({ focus: true });
  if (fase === 'app' && serveAggiornare(orariValidi()?.ultima, Date.now())) aggiornaOrari({ silenzioso: true });
}

async function avvia() {
  try {
    piani = await (await fetch('./src/data/piani.json')).json();
  } catch {
    main.innerHTML = '<p class="frase">Non riesco a caricare il piano di studi. Controlla la connessione e riprova.</p>';
    togliSplash();
    return;
  }
  if (await gestisciLink()) return;
  if (!account.utente()) { fase = 'accesso'; return disegna(); }
  return entra();
}

// Link dalle email di Supabase (#access_token=…): conferma dell'indirizzo o nuova password.
// Può arrivare aprendo l'app o, se l'app è già aperta nella stessa scheda, come cambio di hash.
async function gestisciLink() {
  const daLink = tokenDaHash(location.hash);
  if (!daLink) return false;
  history.replaceState(null, '', `${location.pathname}${location.search}`);
  if (daLink.errore) {
    fase = 'accesso';
    esitoAccesso = { errore: daLink.errore };
    disegna();
    return true;
  }
  try {
    await account.sessioneDaLink(daLink);
  } catch (e) {
    fase = 'accesso';
    esitoAccesso = { errore: e.message };
    disegna();
    return true;
  }
  esitoAccesso = null;
  if (daLink.type === 'recovery') { fase = 'nuova-password'; disegna({ focus: true }); return true; }
  await entra();
  return true;
}

avvia();

// App installabile e apribile senza rete
if ('serviceWorker' in navigator && location.protocol === 'https:') {
  navigator.serviceWorker.register('/sw.js').catch(() => { /* senza service worker l'app funziona lo stesso, solo online */ });
}
