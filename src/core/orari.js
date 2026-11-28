import { eachDay, weekdayOf } from './dates.js';

const unisci = (t) => t.replace(/\r?\n[ \t]/g, '');
const num = (s) => Number(s);

function leggiEventi(testo) {
  const eventi = [];
  for (const blocco of unisci(testo).split('BEGIN:VEVENT').slice(1)) {
    const corpo = blocco.split('END:VEVENT')[0];
    const campo = (k) => corpo.match(new RegExp(`^${k}[^:\\n]*:(.*)$`, 'm'))?.[1].trim().replace(/\\,/g, ',');
    const ini = campo('DTSTART')?.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})/);
    const fin = campo('DTEND')?.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})/);
    if (!ini || !fin) continue;
    eventi.push({
      data: `${ini[1]}-${ini[2]}-${ini[3]}`,
      daMin: num(ini[4]) * 60 + num(ini[5]),
      aMin: num(fin[4]) * 60 + num(fin[5]),
      summary: campo('SUMMARY') ?? '',
    });
  }
  return eventi;
}

// "FISIOLOGIA CINGOLANI LORENZO ANGELO Aula 1B [Edificio H3] Lezione"
function dividiSummary(summary, nomiNoti) {
  const senzaTipo = summary.replace(/\s+Lezione$/, '');
  const m = senzaTipo.match(/^(.*?)\s+((?:Aula\s|\S*_\S*\s).*\[[^\]]*\])$/);
  const testa = m ? m[1] : senzaTipo;
  const aula = m ? m[2].replace(/\s+/g, ' ').replace(/\s-\s/g, ' - ') : '';
  const noto = [...nomiNoti].sort((x, y) => y.length - x.length).find((n) => testa === n || testa.startsWith(n + ' '));
  if (noto) return { insegnamento: noto, docente: testa.slice(noto.length).trim(), aula };
  const parole = testa.split(/\s+/);
  if (parole.length < 4) return { insegnamento: testa, docente: '', aula };
  return { insegnamento: parole.slice(0, -2).join(' '), docente: parole.slice(-2).join(' '), aula };
}

export function parseOrari(testo, { nomiNoti = [] } = {}) {
  const lezioni = [];
  const sospensioni = [];
  for (const e of leggiEventi(testo)) {
    if (e.daMin === 0 && e.aMin === 24 * 60) {
      sospensioni.push({ data: e.data, titolo: e.summary });
      continue;
    }
    const { insegnamento, docente, aula } = dividiSummary(e.summary, nomiNoti);
    lezioni.push({
      chiave: `${e.data}|${e.daMin}|${e.aMin}|${insegnamento}`,
      data: e.data, daMin: e.daMin, aMin: e.aMin, tipo: 'lezione',
      titolo: insegnamento, insegnamento, docente, aula,
      stato: 'normale', origine: 'sito',
    });
  }
  return { lezioni, sospensioni };
}

export const elencoInsegnamenti = (lezioni) => [...new Set(lezioni.map((l) => l.insegnamento))].sort();

// nonSeguiti: le lezioni che lo studente ha tolto; tutte le altre, anche quelle di corsi nuovi (il 2° semestre che esce
// dopo), restano. seguiti: la vecchia lista dei seguiti, finché migraSeguiti non la converte.
export const filtraSeguite = (lezioni, seguiti, nonSeguiti = []) => lezioni.filter((l) => !nonSeguiti.includes(l.insegnamento) && (seguiti === null || seguiti.includes(l.insegnamento)));

// Confronta il sito di oggi con ciò che avevo visto. Un sito vuoto non cancella mai nulla.
export function riconciliaLezioni({ dalSito, viste, esclusioni, utente }) {
  const escluse = new Set(esclusioni);
  const attuali = new Map(dalSito.map((l) => [l.chiave, l]));
  const out = [];
  const sparite = viste.filter((v) => !attuali.has(v.chiave));

  if (dalSito.length === 0) {
    out.push(...viste.filter((v) => !escluse.has(v.chiave)).map((v) => ({ ...v, stato: 'normale' })));
    return { lezioni: [...out, ...utente], nuoveViste: viste };
  }
  const viste_ = new Set(viste.map((v) => v.chiave));
  const sostituite = new Set();
  for (const l of dalSito) {
    if (escluse.has(l.chiave)) continue;
    let stato = 'normale';
    if (!viste_.has(l.chiave)) {
      const prima = sparite.find((v) => v.insegnamento === l.insegnamento && v.data === l.data);
      if (prima) { stato = 'cambiata'; sostituite.add(prima.chiave); }
    }
    out.push({ ...l, stato });
  }
  for (const v of sparite) {
    if (escluse.has(v.chiave) || sostituite.has(v.chiave)) continue;
    out.push({ ...v, stato: 'annullata' });
  }
  return { lezioni: [...out, ...utente], nuoveViste: dalSito };
}

export function ripetiLezione({ titolo, giorni, daMin, aMin, dal, al }) {
  return eachDay(dal, al)
    .filter((d) => giorni.includes(weekdayOf(d)))
    .map((data) => ({
      chiave: `utente|${data}|${daMin}|${titolo}`, data, daMin, aMin, tipo: 'lezione',
      titolo, insegnamento: titolo, docente: '', aula: '', stato: 'normale', origine: 'utente',
    }));
}
