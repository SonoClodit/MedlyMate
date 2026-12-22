// Pagine di materiale per esame (impostazioni.pagine['corso|anno'][esame] = numero; 0 = non indicato) e pagine già
// lette (impostazioni.pagineLette['corso|anno'][esame][id sessione] = { n, data }). Una voce per sessione: due
// dispositivi si sommano e la stessa sessione non conta due volte. Quanto pesano sulle ore: carico.js.
export const MAX_PAGINE = 100000;

export const pagineDelPiano = (imp, chiave) => imp?.pagine?.[chiave] ?? {};
export const pagineDi = (imp, chiave, esame) => pagineDelPiano(imp, chiave)[esame] ?? 0;

export function impostaPagine(imp, chiave, esame, testo) {
  const t = String(testo ?? '').trim();
  const n = t === '' ? 0 : Number(t);
  if (!/^\d*$/.test(t) || n > MAX_PAGINE) return { errore: 'Scrivi un numero intero di pagine, al massimo 100.000' };
  return { imp: { ...imp, pagine: { ...(imp?.pagine ?? {}), [chiave]: { ...pagineDelPiano(imp, chiave), [esame]: n } } } };
}

// una voce per esame e per sessione: id = sessione, data = giorno della sessione
export function segnaPagineLette(imp, chiave, esame, { id, pagine, data }) {
  const n = Math.round(Number(pagine));
  if (!id || !(n > 0) || n > MAX_PAGINE) return imp;
  const delPiano = imp?.pagineLette?.[chiave] ?? {};
  return { ...imp, pagineLette: { ...(imp?.pagineLette ?? {}), [chiave]: { ...delPiano, [esame]: { ...(delPiano[esame] ?? {}), [id]: { n, data } } } } };
}

// dal riepilogo di Focus: pagine = { esame: numero scritto }; valgono solo gli esami studiati in quella sessione.
// Non sono minuti di studio e non danno punti.
export function segnaPagineSessione(imp, chiave, sessione, pagine = {}, data) {
  const studiati = new Set(sessione.segmenti.filter((x) => x.tipo === 'studio').map((x) => x.esameId));
  return Object.entries(pagine).reduce((t, [esame, n]) => (studiati.has(esame) ? segnaPagineLette(t, chiave, esame, { id: sessione.id, pagine: n, data }) : t), imp);
}

// somma delle pagine lette; primaDi: solo i giorni precedenti (la quota di oggi resta ferma)
export const pagineLetteDi = (imp, chiave, esame, { primaDi = null } = {}) => Object.values(imp?.pagineLette?.[chiave]?.[esame] ?? {})
  .reduce((t, v) => t + (primaDi && v.data >= primaDi ? 0 : v.n), 0);

export const pagineLetteDelPiano = (imp, chiave, opzioni) => Object.fromEntries(
  Object.keys(imp?.pagineLette?.[chiave] ?? {}).map((esame) => [esame, pagineLetteDi(imp, chiave, esame, opzioni)]));
