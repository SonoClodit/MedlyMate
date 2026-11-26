// Esportazione del piano nel calendario (file .ics, RFC 5545): le sessioni di studio ancora da fare da oggi in poi,
// con orari locali "fluttuanti" (valgono nel fuso del telefono), e gli appelli scelti come eventi di un giorno intero.
// UID stabili: reimportando, i calendari che li riconoscono aggiornano invece di duplicare.
import { addDays } from './dates.js';

const byte = (s) => new TextEncoder().encode(s).length;
const due = (n) => String(n).padStart(2, '0');
const giorno = (iso) => iso.replaceAll('-', '');
const ora = (iso, min) => `${giorno(iso)}T${due(Math.floor(min / 60))}${due(min % 60)}00`;
const pulito = (s) => s.replace(/[^a-z0-9|#.-]+/gi, '-');

export const testoIcs = (s) => String(s).replace(/\\/g, '\\\\').replace(/;/g, '\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');

export function eventiCalendario({ giorni = [], esami = [], oggi }) {
  const studio = giorni
    .filter((g) => g.data >= oggi)
    .flatMap((g) => (g.daFare ?? []).filter((a) => !a.fatto).map((a) => ({
      uid: `${pulito(a.id)}@medlymate`, titolo: `${a.esame} · ${a.etichetta}`, data: g.data, daMin: a.daMin, aMin: a.aMin,
      descrizione: 'Sessione di studio pianificata da MedlyMate',
    })));
  const appelli = esami
    .filter((e) => e.data && e.data >= oggi)
    .map((e) => {
      const nome = e.nome.charAt(0) + e.nome.slice(1).toLowerCase();
      return { uid: `esame-${pulito(e.id)}-${e.data}@medlymate`, titolo: `Esame: ${nome}`, data: e.data, descrizione: 'Appello scelto in MedlyMate' };
    });
  return [...studio, ...appelli];
}

// piega le righe oltre 75 byte (continuazione con uno spazio), senza spezzare i caratteri
function piega(riga) {
  const out = [];
  let corrente = '';
  for (const c of riga) {
    const limite = out.length ? 74 : 75;
    if (byte(corrente + c) > limite) { out.push(corrente); corrente = c; } else corrente += c;
  }
  out.push(corrente);
  return out.map((r, i) => (i ? ` ${r}` : r));
}

export function creaIcs(eventi, adesso = new Date()) {
  const stamp = adesso.toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const righe = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//MedlyMate//Piano di studio//IT', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:MedlyMate'];
  for (const e of eventi) {
    righe.push('BEGIN:VEVENT', `UID:${e.uid}`, `DTSTAMP:${stamp}`);
    if (e.daMin == null) righe.push(`DTSTART;VALUE=DATE:${giorno(e.data)}`, `DTEND;VALUE=DATE:${giorno(addDays(e.data, 1))}`);
    else righe.push(`DTSTART:${ora(e.data, e.daMin)}`, `DTEND:${ora(e.data, e.aMin)}`);
    righe.push(`SUMMARY:${testoIcs(e.titolo)}`);
    if (e.descrizione) righe.push(`DESCRIPTION:${testoIcs(e.descrizione)}`);
    righe.push('END:VEVENT');
  }
  righe.push('END:VCALENDAR');
  return `${righe.flatMap(piega).join('\r\n')}\r\n`;
}
