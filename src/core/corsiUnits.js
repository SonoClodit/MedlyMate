// Dai corso e anno scelti dallo studente ai codici di Agenda Web UniTS (orari.units.it).
// A UniTS ogni corso è diviso in due voci: 1° e 2° anno (ME03A, ME04A) e anni dal 3° al 6° (ME03_OSP, ME04_OSP).
import { nomeAnno } from './testi.js';
const NOMI_CORSO = {
  medicina: 'MEDICINA E CHIRURGIA',
  odontoiatria: 'ODONTOIATRIA E PROTESI DENTARIA',
};
const NOMI_LEGGIBILI = { medicina: 'Medicina e Chirurgia', odontoiatria: 'Odontoiatria e Protesi Dentaria' };

export function leggiElencoCorsi(testo) {
  const m = /var\s+elenco_corsi\s*=\s*(\[[\s\S]*?\]);\s*(?:var\s|$)/.exec(testo ?? '');
  if (!m) throw new Error('il sito degli orari non ha restituito l’elenco dei corsi');
  try { return JSON.parse(m[1]); } catch { throw new Error('elenco dei corsi illeggibile'); }
}

// Anno accademico (2026 = 2026/27). Da agosto si guarda già l'anno nuovo.
export function annoAccademico(oggi) {
  const anno = Number(oggi.slice(0, 4));
  return Number(oggi.slice(5, 7)) >= 8 ? anno : anno - 1;
}

export function sceltaOrari(corsi, { corso, anno }) {
  const nome = NOMI_CORSO[corso];
  if (!nome) throw new Error('corso non previsto');
  for (const c of corsi.filter((x) => String(x.label ?? '').toUpperCase().startsWith(nome))) {
    const anni = (c.elenco_anni ?? []).filter((a) => String(a.valore ?? '').endsWith(`|${anno}`));
    if (anni.length) {
      const insegnamenti = [...new Set(anni.flatMap((a) => (a.elenco_insegnamenti ?? []).map((i) => i.label)))].sort();
      return { corso: c.valore, anni: anni.map((a) => a.valore), insegnamenti, etichetta: `${NOMI_LEGGIBILI[corso]}, ${nomeAnno(anno)}` };
    }
  }
  throw new Error(`per ${NOMI_LEGGIBILI[corso]} ${nomeAnno(anno)} non ci sono orari pubblicati su orari.units.it`);
}

export function linkOrari({ aa, corso, anni }) {
  const q = new URLSearchParams({ view: 'easycourse', 'form-type': 'corso', include: 'corso', anno: String(aa), corso });
  for (const a of anni) q.append('anno2[]', a);
  q.append('_lang', 'it');
  return `https://orari.units.it/agendaweb/index.php?${q}`;
}
