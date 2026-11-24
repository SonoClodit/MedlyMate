// Tutto ciò che serve al piano di oggi, dai dati dello studente.
// Quantità: fabbisogno = fatto prima di oggi + pianificato da oggi (+ mancante se non c'è tempo).
// I recuperi sono blocchi saltati: fanno già parte del residuo, il piano li mette oggi per primi (mai in aggiunta).
import { fabbisognoMin } from './carico.js';
import { costruisciPiano } from './piano.js';
import { idBlocco } from './oggi.js';

// Un esame si può dividere in moduli con esami in date diverse: ogni modulo diventa un esame a sé,
// con i suoi CFU. La somma dei CFU dei moduli deve essere quella dell'esame, così il carico totale non cambia.
export const SEP_MODULO = ' › ';
export const idModulo = (esame, modulo) => `${esame}${SEP_MODULO}${modulo.trim()}`;
const fmtCfu = (n) => String(n).replace('.', ',');

export function validaModuli(esame, moduli) {
  if (!Array.isArray(moduli) || moduli.length < 2) return 'Servono almeno due moduli';
  if (moduli.some((m) => !String(m.nome ?? '').trim())) return 'Ogni modulo deve avere un nome';
  const nomi = moduli.map((m) => m.nome.trim().toLowerCase());
  if (new Set(nomi).size !== nomi.length) return 'Due moduli hanno lo stesso nome';
  if (moduli.some((m) => !(Number(m.cfu) >= 0.5))) return 'Ogni modulo deve avere almeno 0,5 CFU';
  if (moduli.some((m) => !Number.isInteger(Number(m.cfu) * 2))) return 'I CFU vanno indicati a passi di 0,5';
  const somma = moduli.reduce((t, m) => t + Number(m.cfu), 0);
  if (somma !== esame.cfu) return `I CFU dei moduli fanno ${fmtCfu(somma)}, ma l’esame ne ha ${fmtCfu(esame.cfu)}`;
  return null;
}

function conAppelli(base, appelli) {
  const mie = appelli[base.id] ?? {};
  const date = [...new Set(mie.appelli ?? [])].sort();
  const data = date.includes(mie.scelto) ? mie.scelto : null;
  const e = { ...base, appelli: date, data };
  return { ...e, fabbisognoMin: fabbisognoMin(e) };
}

// appelli: { [id esame o modulo]: { appelli: ['AAAA-MM-GG', …], scelto: 'AAAA-MM-GG' | null } }
// moduli: { [nome esame]: [{ nome, cfu }, …] } (ignorati se non validi)
export function esamiDelPiano({ piani, corso, anno, appelli = {}, moduli = {} }) {
  return piani
    .filter((e) => e.corso === corso && e.anno === anno)
    .flatMap((e) => {
      const mod = moduli[e.nome];
      if (mod && validaModuli(e, mod) === null) {
        return mod.map((m) => conAppelli({ id: idModulo(e.nome, m.nome), nome: m.nome.trim(), cfu: Number(m.cfu), tipo: e.tipo, gruppo: e.nome }, appelli));
      }
      return [conAppelli({ id: e.nome, nome: e.nome, cfu: e.cfu, tipo: e.tipo, gruppo: null }, appelli)];
    });
}

// Le ore già fatte sono registrate con l'esame com'era quando sono state spuntate. Se poi l'esame è stato
// diviso in moduli (o riunito), si ripartiscono per CFU (o si risommano). Il totale non cambia mai.
export function ripartisciFatti(somme, esami) {
  const ids = new Set(esami.map((e) => e.id));
  const out = {};
  const aggiungi = (id, m) => { out[id] = (out[id] ?? 0) + m; };
  for (const [id, minuti] of Object.entries(somme)) {
    if (ids.has(id)) { aggiungi(id, minuti); continue; }
    const gruppo = id.includes(SEP_MODULO) ? id.split(SEP_MODULO)[0] : id;
    if (ids.has(gruppo)) { aggiungi(gruppo, minuti); continue; }
    const parti = esami.filter((e) => e.gruppo === gruppo);
    if (!parti.length) { aggiungi(id, minuti); continue; } // esame di un altro corso o anno: resta com'è
    const tot = parti.reduce((t, e) => t + e.cfu, 0);
    let dato = 0;
    parti.forEach((e, i) => {
      const quota = i === parti.length - 1 ? minuti - dato : Math.floor((minuti * e.cfu) / tot);
      dato += quota;
      aggiungi(e.id, quota);
    });
  }
  return out;
}

// fatti: { [id blocco]: { esameId, minuti, data } } con data = giorno in cui è stato spuntato
export function fattiPrimaDi(fatti, oggi) {
  const somme = {};
  for (const f of Object.values(fatti)) {
    if (f.data >= oggi) continue;
    somme[f.esameId] = (somme[f.esameId] ?? 0) + f.minuti;
  }
  return somme;
}

// pianoPrecedente: { data, blocchi } salvato l'ultimo giorno in cui l'app è stata aperta
export function recuperiDa({ pianoPrecedente, fatti, oggi }) {
  if (!pianoPrecedente || pianoPrecedente.data >= oggi) return [];
  return pianoPrecedente.blocchi
    .filter((b) => !fatti[idBlocco(b)])
    .map((b) => ({ esameId: b.esameId, minuti: b.minuti, daData: b.daData ?? b.data }));
}

export function costruisciStato({ oggi, piani, corso, anno, appelli, moduli = {}, liberi, fatti = {}, pianoPrecedente = null, scelti = [] }) {
  const esami = esamiDelPiano({ piani, corso, anno, appelli, moduli });
  const conData = esami.filter((e) => e.data);
  const fattiMin = ripartisciFatti(fattiPrimaDi(fatti, oggi), esami);
  const recuperi = recuperiDa({ pianoPrecedente, fatti, oggi });
  const piano = costruisciPiano({ esami: conData, oggi, liberi, fattiMin, recuperi, scelti });
  return { esami, conData, fattiMin, recuperi, piano };
}

// Salvataggio del piano del giorno. Si tiene anche quello del giorno prima: alla seconda apertura
// di oggi il salvato è già di oggi, ma i recuperi vanno calcolati ancora su ieri.
export function pianoPrecedente(salvato, oggi) {
  if (!salvato) return null;
  if (salvato.data < oggi) return { data: salvato.data, chiave: salvato.chiave, blocchi: salvato.blocchi };
  return salvato.ieri ?? null;
}

export const daSalvare = ({ oggi, chiave, blocchi, precedente }) => ({ data: oggi, chiave, blocchi, ieri: precedente });

// Esami che una scelta del giorno mette a rischio (o di più): confronta il piano senza e con la scelta.
export function nuoviRischi(pianoPrima, pianoDopo) {
  const prima = new Map(pianoPrima.rischi.map((r) => [r.esameId, r.mancantiMin]));
  return pianoDopo.rischi
    .map((r) => ({ esameId: r.esameId, mancantiMin: r.mancantiMin - (prima.get(r.esameId) ?? 0) }))
    .filter((r) => r.mancantiMin > 0);
}
