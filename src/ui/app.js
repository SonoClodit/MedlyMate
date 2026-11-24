// Avvio dell'app: navigazione tra le schermate, impostazioni e stato "fatto" (per ora solo nel browser).
import { addDays } from '../core/dates.js';
import { giornata, idBlocco } from '../core/oggi.js';
import { settimana } from '../core/settimana.js';
import { riepilogoEsami } from '../core/esami.js';
import { elencoInsegnamenti } from '../core/orari.js';
import { urlEsportazione } from '../core/linkOrari.js';
import { validaTirocinio } from '../core/occupazioni.js';
import { demo, IMPOSTAZIONI_INIZIALI } from '../demo/esempio.js';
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
const CHIAVE_FATTI = 'medlymate.esempio.fatti';
const CHIAVE_IMP = 'medlymate.impostazioni';
let fatti = leggi(CHIAVE_FATTI, {});
let imp = { ...IMPOSTAZIONI_INIZIALI, ...leggi(CHIAVE_IMP, {}) };
const salvaImp = () => scrivi(CHIAVE_IMP, imp);

let piani = [];
let scartoSettimana = 0;
let esitoLink = null;
let esitoTirocinio = null;

const main = document.getElementById('contenuto');
const VISTE = ['oggi', 'settimana', 'esami', 'profilo'];
const TITOLI = { oggi: 'Oggi', settimana: 'Settimana', esami: 'Esami', profilo: 'Profilo' };
const vistaCorrente = () => (VISTE.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'oggi');
const etichettaCorso = () => `${imp.corso === 'odontoiatria' ? 'Odontoiatria' : 'Medicina'} · ${imp.anno}° anno`;

function disegna({ focus = false } = {}) {
  const vista = vistaCorrente();
  const oggi = oggiLocale();
  const d = demo(oggi, piani, imp);
  const pianificati = d.pianificati.map((b) => (fatti[idBlocco(b)] ? { ...b, fatto: true } : b));
  const corso = etichettaCorso();
  document.title = `${TITOLI[vista]} · MedlyMate`;
  for (const a of document.querySelectorAll('.navigazione a')) {
    if (a.dataset.vista === vista) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  }

  // dopo il ridisegno il fuoco torna sul controllo che lo aveva
  const attivo = document.activeElement;
  const chiaveFuoco = attivo?.id || (attivo?.dataset?.appello && `[data-appello="${attivo.dataset.appello}"]`) || (attivo?.dataset?.fatto && `[data-fatto="${attivo.dataset.fatto}"]`) || (attivo?.dataset?.settimana && `[data-settimana="${attivo.dataset.settimana}"]`);

  if (vista === 'oggi') {
    const g = giornata({ oggi, occupazioni: d.occupazioni, pianificati, esami: d.esami, rischi: d.rischi });
    main.innerHTML = vistaOggi({ g, oraMin: oraLocale(), corso, esempio: true });
  } else if (vista === 'settimana') {
    const s = settimana({ dataRif: addDays(oggi, 7 * scartoSettimana), oggi, occupazioni: d.occupazioni, pianificati, esami: d.esami });
    main.innerHTML = vistaSettimana({ s, corso, scarto: scartoSettimana, esempio: true });
  } else if (vista === 'esami') {
    const esami = riepilogoEsami({ esami: d.esami, oggi, liberi: d.liberi, fattiMin: d.fattiMin, piano: d.piano });
    main.innerHTML = vistaEsami({ esami, corso, esempio: true });
  } else {
    main.innerHTML = vistaProfilo({ tema: temaSalvato(), corso, imp, insegnamenti: elencoInsegnamenti(d.lezioni), esitoLink, esitoTirocinio });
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
    if (fatti[id]) delete fatti[id]; else fatti[id] = oggiLocale();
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
    imp = { ...imp, appelliScelti: { ...imp.appelliScelti, [esameId]: data } };
    salvaImp();
    return disegna();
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
    imp = { ...imp, [t.name]: t.name === 'anno' ? Number(t.value) : t.value, seguiti: null, appelliScelti: {} };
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
  if (f.dataset.modulo === 'link') {
    const link = String(dati.get('link') ?? '').trim();
    try {
      urlEsportazione(link);
      imp = { ...imp, linkOrari: link };
      salvaImp();
      esitoLink = { ok: 'Link salvato. L’importazione delle lezioni arriva nel prossimo passo' };
    } catch (e) {
      esitoLink = { errore: `Questo link non va bene: ${e.message}` };
    }
    disegna();
    document.getElementById('link-orari')?.focus();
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
  esitoLink = null;
  esitoTirocinio = null;
  window.scrollTo(0, 0);
  disegna({ focus: true });
});
// la riga "adesso" sulla barra si sposta ogni minuto
setInterval(() => { if (vistaCorrente() === 'oggi' && !main.contains(document.activeElement)) disegna(); }, 60000);

fetch('./src/data/piani.json')
  .then((r) => r.json())
  .then((p) => { piani = p; disegna(); })
  .catch(() => { main.innerHTML = '<p class="frase">Non riesco a caricare il piano di studi. Controlla la connessione e riprova.</p>'; });
