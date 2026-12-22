// Richiamo: ripetizione breve di un argomento già studiato, durante la settimana, solo nel tempo che avanza.
// Non è studio: non riduce le ore dell'esame, non cambia le quote, se salta non diventa un debito.
import { addDays, eachDay, weekdayOf } from './dates.js';
import { giorniRipasso } from './ripasso.js';

export const RICHIAMO_MIN = 30;
export const RICHIAMO_DOPO_GIORNI = 7; // primo richiamo una settimana dopo il primo studio

const RICHIAMO = /\|richiamo(#|\||$)/;
// una voce dei fatti è un richiamo se lo è il suo blocco (spuntato) o il blocco a cui è legata la sessione Focus
export const eRichiamo = (id, f) => RICHIAMO.test(id) || RICHIAMO.test(f?.bloccoId ?? '');

// Lo storico Focus senza i minuti di richiamo; una sessione di solo richiamo sparisce. Per statistiche e riepilogo.
export function sessioniSenzaRichiami(sessioni = []) {
  return sessioni.flatMap((s) => {
    const via = (s?.perAttivita ?? []).filter((a) => RICHIAMO.test(a.bloccoId ?? '')).reduce((t, a) => t + a.minuti, 0);
    if (!via) return [s];
    return s.studioMin > via ? [{ ...s, studioMin: s.studioMin - via }] : [];
  });
}

const lunedi = (d) => addDays(d, -((weekdayOf(d) + 6) % 7));

// Quello che serve sapere del passato, esame per esame: primo giorno di studio e giorni dei richiami fatti.
// Conta solo fino a ieri: un richiamo spuntato oggi non cambia il piano di oggi.
export function storicoRichiami(fatti = {}, oggi) {
  const out = {};
  for (const [id, f] of Object.entries(fatti)) {
    if (!f?.esameId || !f.data || f.data >= oggi) continue;
    const e = (out[f.esameId] ??= { primoStudio: null, giorni: [] });
    if (eRichiamo(id, f)) { if (!e.giorni.includes(f.data)) e.giorni.push(f.data); } else if (f.minuti > 0 && (!e.primoStudio || f.data < e.primoStudio)) e.primoStudio = f.data;
  }
  for (const e of Object.values(out)) e.giorni.sort();
  return out;
}

// Un richiamo a settimana (da lunedì) per esame, al massimo uno al giorno in tutto, solo con 30 minuti rimasti.
// materie: { id, data, cfu, cfuPratici }; blocchi: il piano già completo; resta(d): minuti liberi rimasti;
// dal: primo giorno possibile (dopo gli appelli a rischio, il tempo che avanza serve allo studio).
export function quoteRichiamo({ materie, blocchi, oggi, dal = oggi, resta, storico = {} }) {
  if (!materie.length) return [];
  const studio = new Map(materie.map((e) => [e.id, new Set(blocchi.filter((b) => b.esameId === e.id && b.tipo !== 'ripasso').map((b) => b.data))]));
  const primo = new Map(materie.map((e) => [e.id, [storico[e.id]?.primoStudio, ...studio.get(e.id)].filter(Boolean).sort()[0] ?? null]));
  const ultimo = new Map(materie.map((e) => [e.id, storico[e.id]?.giorni.at(-1) ?? '']));
  const out = [];
  const fine = materie.reduce((t, e) => (e.data > t ? e.data : t), oggi);
  for (const d of eachDay(oggi, addDays(fine, -1))) {
    if (d < dal || resta(d) < RICHIAMO_MIN) continue;
    const adatte = materie.filter((e) => primo.get(e.id) && d >= addDays(primo.get(e.id), RICHIAMO_DOPO_GIORNI)
      && d < addDays(e.data, -giorniRipasso(e.cfu, e.cfuPratici)) && ultimo.get(e.id) < lunedi(d));
    // prima chi non lo fa da più tempo, poi chi oggi non è già in studio, poi l'appello più vicino
    const [scelta] = adatte.sort((a, b) => ultimo.get(a.id).localeCompare(ultimo.get(b.id))
      || studio.get(a.id).has(d) - studio.get(b.id).has(d) || a.data.localeCompare(b.data) || a.id.localeCompare(b.id));
    if (!scelta) continue;
    ultimo.set(scelta.id, d);
    out.push({ id: scelta.id, data: d, minuti: RICHIAMO_MIN });
  }
  return out;
}

// Quale argomento: quelli già studiati, in ordine, uno diverso a ogni richiamo; poi si ricomincia. Null: si usa l'esame.
export function argomentoDelRichiamo(argomenti = [], fatti = 0) {
  const studiati = argomenti.filter((a) => a.stato === 'studiato' || a.stato === 'ripassato');
  return studiati.length ? studiati[fatti % studiati.length] : null;
}
