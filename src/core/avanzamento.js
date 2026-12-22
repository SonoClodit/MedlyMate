// A che punto è oggi: per materia quota (ferma dal mattino), fatto, resta e in più. Solo minuti, mai orari.
import { minutiFatti } from './oggi.js';
import { eRichiamo } from './richiamo.js';
import { ripartisciFatti } from './stato.js';

// una spunta a mano del blocco: il blocco intero, una vecchia sessione `#n` o il resto messo a parte
const eSpunta = (chiave, blocco) => chiave === blocco || chiave === `${blocco}|resto`
  || (chiave.startsWith(`${blocco}#`) && /^\d+$/.test(chiave.slice(blocco.length + 1)));

// quote: calcolaGiornata().quoteOggi; esami (facoltativo): per la data d'appello e per i moduli uniti o separati
export function avanzamentoOggi({ quote = [], fatti = {}, oggi, esami = [] }) {
  const diOggi = Object.entries(fatti).filter(([id, f]) => f?.data === oggi && !eRichiamo(id, f));
  const somme = {};
  for (const [, f] of diOggi) somme[f.esameId] = (somme[f.esameId] ?? 0) + f.minuti;
  const perEsame = ripartisciFatti(somme, esami);

  const materie = new Map();
  for (const q of quote) {
    const m = materie.get(q.esameId) ?? { esameId: q.esameId, data: esami.find((e) => e.id === q.esameId)?.data ?? null, quota: 0, ripasso: 0, blocchi: [] };
    m.quota += q.minuti;
    if (q.tipo === 'ripasso') m.ripasso += q.minuti;
    m.blocchi.push({ id: `${q.esameId}|${oggi}|${q.tipo}`, tipo: q.tipo, minuti: q.minuti });
    materie.set(q.esameId, m);
  }
  const elenco = [...materie.values()].map((m) => {
    const fatto = perEsame[m.esameId] ?? 0;
    const segnati = diOggi.filter(([id, f]) => f.esameId === m.esameId && f.minuti > 0 && m.blocchi.some((b) => eSpunta(id, b.id))).map(([id]) => id);
    return { ...m, fatto, resta: Math.max(0, m.quota - fatto), inPiu: Math.max(0, fatto - m.quota),
      frazione: m.quota > 0 ? Math.min(1, fatto / m.quota) : 0, segnati,
      registrati: Object.fromEntries(m.blocchi.map((b) => [b.id, minutiFatti(fatti, b.id)])) };
  });
  const somma = (fn) => elenco.reduce((t, m) => t + fn(m), 0);
  const quota = somma((m) => m.quota);
  const contato = somma((m) => Math.min(m.fatto, m.quota));
  return {
    materie: elenco,
    totale: { quota, contato, registrato: Object.values(somme).reduce((t, x) => t + x, 0), resta: quota - contato,
      inPiu: somma((m) => m.inPiu), frazione: quota > 0 ? contato / quota : 0 },
  };
}

// Studio (ms) di una sessione Focus per materia, dai suoi segmenti; il richiamo non è studio della materia.
export function studioPerEsame(segmenti, ora) {
  const out = {};
  for (const x of segmenti) {
    if (x.tipo !== 'studio' || !x.esameId || eRichiamo(x.bloccoId ?? '', x)) continue;
    out[x.esameId] = (out[x.esameId] ?? 0) + Math.max(0, (x.a ?? ora) - x.da);
  }
  return out;
}

// Una materia di oggi con altri minuti di studio non ancora registrati (la sessione in corso o da confermare).
export function conStudio({ quota, fatto }, minuti) {
  const tot = fatto + minuti;
  return { fatto: tot, resta: Math.max(0, quota - tot), inPiu: Math.max(0, tot - quota) };
}

// La materia da cui ripartire: quota aperta con l'appello più vicino, poi quella a cui manca di più.
export function prossimaMateria({ materie = [] } = {}) {
  return materie.filter((m) => m.resta > 0).sort((a, b) => (a.data ?? '9999').localeCompare(b.data ?? '9999') || b.resta - a.resta || a.esameId.localeCompare(b.esameId))[0] ?? null;
}

// Minuti registrati oggi per una materia (anche se non è nel piano di oggi): la barra di Focus li mostra.
export function fattoOggiDi(fatti = {}, oggi, esameId) {
  return Object.values(fatti)
    .filter((f) => f?.esameId === esameId && f.data === oggi)
    .reduce((t, f) => t + (f.minuti ?? 0), 0);
}
