// Canale "Novità & Avvisi": regole pure del pannello (conteggi, testi di stato, validazione di ciò che l'admin pubblica).
// I dati stanno in Supabase (supabase/novita.sql); qui niente rete.
export const CATEGORIE = ['novita', 'avviso'];
export const LIMITI = { etichetta: 24, titolo: 120, estratto: 280, testo: 4000 };
const MESI = ['Gen', 'Feb', 'Mar', 'Apr', 'Mag', 'Giu', 'Lug', 'Ago', 'Set', 'Ott', 'Nov', 'Dic'];

// Dalla più recente; a parità di istante l'id decide, così l'ordine non cambia da un dispositivo all'altro.
export const ordina = (elenco) => [...elenco].sort((a, b) => Date.parse(b.creata) - Date.parse(a.creata) || (a.id < b.id ? 1 : -1));

// lette: Set degli id letti. Ritorna { novita, avvisi, totale } di quelli ancora da leggere.
export function nonLette(elenco, lette) {
  const r = { novita: 0, avvisi: 0, totale: 0 };
  for (const n of elenco) {
    if (lette.has(n.id)) continue;
    if (n.categoria === 'avviso') r.avvisi++; else r.novita++;
    r.totale++;
  }
  return r;
}

export const statoTitolo = (totale) => (totale > 0 ? `${totale} ${totale === 1 ? 'nuovo aggiornamento' : 'nuovi aggiornamenti'}` : 'Tutto aggiornato');

// "6 Dic 2026", nel fuso del dispositivo
export function dataBreve(iso) {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : `${d.getDate()} ${MESI[d.getMonth()]} ${d.getFullYear()}`;
}

// Etichetta della scheda: quella scelta dall'admin (es. "Aggiornamento v2.4"), altrimenti la categoria. Sempre maiuscola.
export const etichettaScheda = (n) => (n.etichetta?.trim() || (n.categoria === 'avviso' ? 'Avviso' : 'Novità')).toUpperCase();

// Quelle da annunciare con il toast: non lette e mai viste dall'ultimo controllo (visti = Set degli id già notati).
export const daAnnunciare = (elenco, lette, visti) => ordina(elenco).filter((n) => !lette.has(n.id) && !visti.has(n.id));

// Controlla e pulisce ciò che l'admin ha scritto. Ritorna { ok: true, voce } oppure { ok: false, errore }.
export function validaNovita(v) {
  const t = (x) => (typeof x === 'string' ? x.trim() : '');
  const voce = { categoria: v?.categoria, etichetta: t(v?.etichetta), titolo: t(v?.titolo), estratto: t(v?.estratto), testo: t(v?.testo), push: v?.push !== false };
  if (!CATEGORIE.includes(voce.categoria)) return { ok: false, errore: 'Scegli se è una novità o un avviso' };
  if (!voce.titolo) return { ok: false, errore: 'Scrivi il titolo' };
  for (const [campo, nome] of [['etichetta', 'L’etichetta'], ['titolo', 'Il titolo'], ['estratto', 'L’estratto'], ['testo', 'Il testo']]) {
    if (voce[campo].length > LIMITI[campo]) return { ok: false, errore: `${nome} può avere al massimo ${LIMITI[campo]} caratteri` };
  }
  return { ok: true, voce };
}
