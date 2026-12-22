// Programma dell'esame: gli argomenti (capitoli) scritti o incollati dallo studente, uno per riga, con lo stato
// studiato / ripassato. Il piano resta in ore (carico.js): gli argomenti dicono solo COSA fare in ogni sessione,
// dividendo quelli ancora da studiare in proporzione ai minuti. Salvati in impostazioni.argomenti['corso|anno'][esame]
// come oggetto per id ({ titolo, n, stato }), così due dispositivi si uniscono.
export const MAX_ARGOMENTI = 200;
const MAX_TITOLO = 120;

export function leggiElenco(testo) {
  return String(testo ?? '').split(/\r?\n/)
    .map((r) => r.replace(/^\s*(?:[-–•*·]+|\d+\s*[.)]|[a-z]\))\s*/i, '').trim())
    .filter(Boolean);
}

const radice = (t) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'argomento';

export const argomentiDi = (imp, chiave, esame) => Object.entries(imp?.argomenti?.[chiave]?.[esame] ?? {})
  .map(([id, a]) => ({ id, ...a, stato: a.stato ?? null })).sort((a, b) => a.n - b.n);

function scrivi(imp, chiave, esame, voci) {
  const tutti = imp?.argomenti ?? {};
  return { ...imp, argomenti: { ...tutti, [chiave]: { ...(tutti[chiave] ?? {}), [esame]: voci } } };
}

export function impostaArgomenti(imp, chiave, esame, testo) {
  const titoli = leggiElenco(testo);
  if (titoli.length > MAX_ARGOMENTI) return { errore: `Al massimo ${MAX_ARGOMENTI} argomenti` };
  if (titoli.some((t) => t.length > MAX_TITOLO)) return { errore: `Ogni argomento al massimo ${MAX_TITOLO} caratteri: vai a capo tra uno e l’altro` };
  const prima = argomentiDi(imp, chiave, esame);
  const usati = new Set();
  const voci = {};
  titoli.forEach((titolo, n) => {
    // stesso titolo di prima (il primo libero): tiene id e stato
    const vecchio = prima.find((a) => a.titolo === titolo && !usati.has(a.id));
    let id = vecchio?.id;
    if (!id) { const r = radice(titolo); id = r; for (let k = 2; usati.has(id) || prima.some((a) => a.id === id && a.titolo !== titolo); k++) id = `${r}-${k}`; }
    usati.add(id);
    voci[id] = { titolo, n, ...(vecchio?.stato ? { stato: vecchio.stato } : {}) };
  });
  return { imp: scrivi(imp, chiave, esame, voci) };
}

export function segnaArgomento(imp, chiave, esame, id, stato) {
  const voci = { ...(imp?.argomenti?.[chiave]?.[esame] ?? {}) };
  if (!voci[id]) return imp;
  const { stato: _via, ...resto } = voci[id];
  voci[id] = stato ? { ...resto, stato } : resto;
  return scrivi(imp, chiave, esame, voci);
}

export const avanzamento = (lista) => ({
  totale: lista.length,
  studiati: lista.filter((a) => a.stato === 'studiato' || a.stato === 'ripassato').length,
  ripassati: lista.filter((a) => a.stato === 'ripassato').length,
});

// gli argomenti da studiare in una sessione: la sua quota dei minuti rimasti, arrotondata in su
export function prossimiArgomenti(lista, { minutiSessione, minutiRestanti }) {
  const daFare = lista.filter((a) => !a.stato);
  if (!daFare.length) return [];
  if (!(minutiRestanti > minutiSessione)) return daFare;
  return daFare.slice(0, Math.max(1, Math.ceil((daFare.length * minutiSessione) / minutiRestanti)));
}

// Le sessioni da fare di oggi, in ordine: ognuna prende la sua quota degli argomenti non ancora assegnati.
// liste: { esameId: argomenti }, restanti: { esameId: minuti di studio che mancano all'esame }
export function argomentiPerSessioni(sessioni, liste, restanti) {
  const out = new Map();
  const presi = new Map();
  const rimasti = new Map(Object.entries(restanti));
  for (const s of sessioni) {
    if (s.fatto || s.tipo === 'richiamo' || !liste[s.esameId]?.length) continue;
    const gia = presi.get(s.esameId) ?? new Set();
    const lista = liste[s.esameId].filter((a) => !gia.has(a.id));
    const scelti = prossimiArgomenti(lista, { minutiSessione: s.minuti, minutiRestanti: rimasti.get(s.esameId) ?? 0 });
    if (!scelti.length) continue;
    scelti.forEach((a) => gia.add(a.id));
    presi.set(s.esameId, gia);
    rimasti.set(s.esameId, Math.max(0, (rimasti.get(s.esameId) ?? 0) - s.minuti));
    out.set(s.id, scelti);
  }
  return out;
}

// Gli argomenti di oggi per materia (materie di avanzamentoOggi): ognuna, se ancora aperta, ne prende in
// proporzione alla sua quota. La quota è ferma tutto il giorno, quindi anche la scelta.
export function argomentiPerMaterie(materie, liste, restanti) {
  return argomentiPerSessioni(materie.map((m) => ({ id: m.esameId, esameId: m.esameId, minuti: m.quota, fatto: m.resta <= 0 })), liste, restanti);
}
