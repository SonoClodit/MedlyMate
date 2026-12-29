// Prepara src/data/mpe.json per il Maximum Preparation Engine:
//  - osservazioni del questionario, per esame, senza data di compilazione e senza legami tra esami diversi
//    (non si può ricostruire chi ha risposto); le righe del CSV restano fuori dal repository;
//  - dati ufficiali delle schede UniTS (src/data/syllabus-units.json, da taratura/scarica-syllabus.py).
// Uso: node taratura/prepara-mpe.mjs risposte.csv
import { readFileSync, writeFileSync } from 'node:fs';
import { normalizzaRisposta } from '../src/core/mpe/osservazioni.js';
import { classificaModalita, studioUfficialePerCfu } from '../src/core/mpe/modalita.js';

const piani = JSON.parse(readFileSync('src/data/piani.json', 'utf8'));
const syllabus = JSON.parse(readFileSync('src/data/syllabus-units.json', 'utf8'));
const norm = (s) => String(s).toUpperCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/^C\.I\.\s*/, '').replace(/[^A-Z0-9]+/g, ' ').trim();

// CSV con campi tra virgolette
function leggiCsv(testo) {
  const righe = []; let campo = '', riga = [], virg = false;
  for (let i = 0; i < testo.length; i++) {
    const c = testo[i];
    if (virg) { if (c === '"' && testo[i + 1] === '"') { campo += '"'; i++; } else if (c === '"') virg = false; else campo += c; }
    else if (c === '"') virg = true;
    else if (c === ',') { riga.push(campo); campo = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && testo[i + 1] === '\n') i++; riga.push(campo); righe.push(riga); riga = []; campo = ''; }
    else campo += c;
  }
  if (campo || riga.length) { riga.push(campo); righe.push(riga); }
  return righe.filter((r) => r.some((x) => x.trim()));
}

const osservazioni = {};
let questionario = JSON.parse(readFileSync('src/data/mpe.json', 'utf8')).fonti.questionario;
const fileCsv = process.argv[2];
if (fileCsv) {
  const [intestazione, ...righe] = leggiCsv(readFileSync(fileCsv, 'utf8'));
  const giorni = righe.map((r) => r[0].slice(0, 10).split('/').reverse().join('/')); // il CSV è in ordine di compilazione
  questionario = `Quanto si studia al 1° anno di Medicina? (UniTS), modulo anonimo, ${righe.length} risposte, ${giorni[0]}–${giorni.at(-1)}`;
  for (let c = 4; c + 7 < intestazione.length; c += 8) {
    const nomeSondaggio = intestazione[c].replace(/^Hai già dato\s*/i, '').replace(/\?$/, '').trim();
    const piano = piani.find((p) => p.corso === 'medicina' && p.anno === 1 && norm(p.nome) === norm(nomeSondaggio));
    if (!piano) { console.error('esame del questionario senza corrispondenza nel piano:', nomeSondaggio); continue; }
    const chiave = `medicina|1|${piano.nome}`;
    const lista = righe.map((r) => normalizzaRisposta({ esame: piano.nome, cfu: piano.cfu, immatricolazione: r[1],
      dato: r[c], ore: r[c + 1], qualita: r[c + 2], settimane: r[c + 3], tentativi: r[c + 4], voto: r[c + 5], percezione: r[c + 6], metodo: r[c + 7] }))
      .filter((o) => o.esito !== 'non-sostenuto')
      .map(({ esame, cfu, immatricolazione, ...o }) => o) // niente coorte esplicita: basta il regime
      .sort((a, b) => (a.ore ?? -1) - (b.ore ?? -1) || String(a.voto).localeCompare(String(b.voto)));
    osservazioni[chiave] = lista;
  }
} else {
  Object.assign(osservazioni, JSON.parse(readFileSync('src/data/mpe.json', 'utf8')).osservazioni); // solo schede nuove
}

const schede = {};
const senza = [];
for (const p of piani) {
  const s = syllabus.insegnamenti.find((x) => x.corso === p.corso && x.anno === p.anno && norm(x.nome) === norm(p.nome))
    ?? syllabus.insegnamenti.find((x) => x.corso === p.corso && x.anno === p.anno && (norm(x.nome).includes(norm(p.nome)) || norm(p.nome).includes(norm(x.nome))));
  if (!s) { senza.push(`${p.corso} ${p.anno} ${p.nome}`); continue; }
  schede[`${p.corso}|${p.anno}|${p.nome}`] = {
    nomeUfficiale: s.nome, cfu: s.cfu, ore: s.ore ?? {}, studioUfficialePerCfu: studioUfficialePerCfu(s),
    // la scheda prima; se è senza testo, la modalità già verificata nel piano (2° anno di Medicina, schede UniTS)
    modalita: classificaModalita(s.verifica) ?? classificaModalita(p.modalita), valutazione: /giudizio/i.test(s.valutazione ?? '') ? 'giudizio' : 'voto',
    paroleProgramma: s.paroleProgramma || null, ssd: s.ssd || null, periodo: s.periodo || null,
  };
}
if (senza.length) console.error('senza scheda ufficiale:', senza.join('; '));

writeFileSync('src/data/mpe.json', JSON.stringify({
  fonti: {
    questionario,
    schede: `Catalogo dei corsi UniTS (${syllabus.fonte}), offerta ${syllabus.annoOfferta}, scaricato il ${syllabus.scaricato}`,
  },
  osservazioni, schede,
}));
console.log(Object.keys(osservazioni).length, 'esami con osservazioni;', Object.keys(schede).length, 'schede ufficiali su', piani.length, 'esami del piano');
