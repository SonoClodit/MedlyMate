// Avvio dell'app: navigazione tra le schermate, tema, stato "fatto" (per ora solo nel browser).
import { giornata, idBlocco } from '../core/oggi.js';
import { demo } from '../demo/esempio.js';
import { vistaOggi } from './oggi.js';
import { vistaProfilo, vistaInArrivo } from './profilo.js';
import { temaSalvato, applicaTema } from './tema.js';

const due = (n) => String(n).padStart(2, '0');
const parametri = new URLSearchParams(location.search);

// ?oggi=AAAA-MM-GG e ?ora=HH:MM servono solo per provare la schermata su un giorno preciso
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

// Blocchi segnati come fatti: { id: giorno in cui è stato segnato }. Con il login andranno su Supabase.
const CHIAVE_FATTI = 'medlymate.esempio.fatti';
function leggiFatti() {
  try { return JSON.parse(localStorage.getItem(CHIAVE_FATTI)) ?? {}; } catch { return {}; }
}
let fatti = leggiFatti();
function salvaFatti() {
  try { localStorage.setItem(CHIAVE_FATTI, JSON.stringify(fatti)); } catch { /* resta in memoria */ }
}

const main = document.getElementById('contenuto');
const VISTE = ['oggi', 'settimana', 'esami', 'profilo'];
const vistaCorrente = () => (VISTE.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'oggi');

function disegna({ focus = false } = {}) {
  const vista = vistaCorrente();
  const oggi = oggiLocale();
  const d = demo(oggi);
  const corso = `${d.corso} · ${d.anno}° anno`;
  document.title = vista === 'oggi' ? 'Oggi · MedlyMate' : `${vista[0].toUpperCase()}${vista.slice(1)} · MedlyMate`;
  for (const a of document.querySelectorAll('.navigazione a')) {
    if (a.dataset.vista === vista) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  }

  if (vista === 'oggi') {
    const pianificati = d.pianificati.map((b) => {
      const quando = fatti[idBlocco(b)];
      return quando ? { ...b, fatto: true, fattoIl: quando } : b;
    });
    const g = giornata({ oggi, occupazioni: d.occupazioni, pianificati, esami: d.esami, rischi: d.rischi });
    main.innerHTML = vistaOggi({ g, oraMin: oraLocale(), corso, esempio: true });
  } else if (vista === 'profilo') {
    main.innerHTML = vistaProfilo({ tema: temaSalvato(), corso });
  } else if (vista === 'settimana') {
    main.innerHTML = vistaInArrivo('Settimana', 'La vista della settimana arriva nel prossimo passo.');
  } else {
    main.innerHTML = vistaInArrivo('Esami', 'Esami e fattibilità degli appelli arrivano nel prossimo passo.');
  }
  if (focus) main.focus({ preventScroll: true });
}

main.addEventListener('click', (ev) => {
  const btn = ev.target.closest('[data-fatto]');
  if (!btn) return;
  const id = btn.dataset.fatto;
  if (fatti[id]) delete fatti[id]; else fatti[id] = oggiLocale();
  salvaFatti();
  disegna();
  main.querySelector(`[data-fatto="${CSS.escape(id)}"]`)?.focus();
});

main.addEventListener('change', (ev) => {
  if (ev.target.name === 'tema') applicaTema(ev.target.value);
});

window.addEventListener('hashchange', () => { window.scrollTo(0, 0); disegna({ focus: true }); });
// la riga "adesso" sulla barra si sposta ogni minuto
setInterval(() => { if (vistaCorrente() === 'oggi' && !main.contains(document.activeElement)) disegna(); }, 60000);

disegna();
