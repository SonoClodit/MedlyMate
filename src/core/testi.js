// Testi in italiano: durate, nomi degli insegnamenti, date.
import { weekdayOf } from './dates.js';

export const GIORNI = ['Domenica', 'Lunedì', 'Martedì', 'Mercoledì', 'Giovedì', 'Venerdì', 'Sabato'];
const MESI = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];

export function formatoDurata(min) {
  if (min < 60) return `${min} min`;
  const ore = Math.floor(min / 60);
  const resto = min % 60;
  return resto ? `${ore} h ${String(resto).padStart(2, '0')}` : `${ore} h`;
}

// Sessione chiusa in parte: quanto è stato accreditato di quanto era previsto («1 h di 3 h»); le altre, la sola durata.
export function durataSessione({ minuti, registratiMin, fatto }) {
  if (fatto && registratiMin !== undefined && registratiMin < minuti) return `${formatoDurata(registratiMin)} di ${formatoDurata(minuti)}`;
  return formatoDurata(minuti);
}

const due = (n) => String(n).padStart(2, '0');
export const orario = (min) => `${due(Math.floor(min / 60))}:${due(min % 60)}`;

// "C.I. ANATOMIA UMANA" → "C.I. Anatomia umana"
export function nomeLeggibile(nome) {
  const basso = nome.trim().toLowerCase();
  const m = basso.match(/^(c\.i\.\s+)?(.*)$/);
  const corpo = m[2].split(' + ').map((x) => x.charAt(0).toUpperCase() + x.slice(1)).join(' + ');
  return (m[1] ? 'C.I. ' : '') + corpo;
}

// Anni di corso: sempre «1°», con il segno ° del font al suo posto (niente apici o posizioni a mano).
export const ordinaleAnno = (n) => `${n}°`;
export const nomeAnno = (n) => `${ordinaleAnno(n)} anno`;

export const dataLunga = (iso) => `${Number(iso.slice(8, 10))} ${MESI[Number(iso.slice(5, 7)) - 1]}`;
export const giornoSettimana = (iso) => GIORNI[weekdayOf(iso)];

// "1 h" e "1 h 30" si leggono "un'ora (e mezza)": verbo al singolare. "45 min", "2 h": plurale.
export const singolare = (min) => min >= 60 && min < 120;

// Titolo lungo: il nome dell'esame sopra, il modulo (dopo "›" o "+") come sottotitolo, così non occupa quattro righe grandi.
export function dividiTitolo(nome) {
  const m = / › | \+ /.exec(nome);
  if (!m || m.index < 4) return { titolo: nome, sotto: '' };
  return { titolo: nome.slice(0, m.index), sotto: (m[0].trim() === '+' ? '+ ' : '') + nome.slice(m.index + m[0].length) };
}
