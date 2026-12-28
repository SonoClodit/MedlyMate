import { addDays, eachDay } from './dates.js';
import { ripassoPrevistoMin, ripassoMinimoMin, giorniRipasso, RIPASSO_MASSIMO } from './ripasso.js';
import { MINIMO_ASSOLUTO, QUOTA_MINIMA } from './quote.js';
import { distribuisci, riservaRipasso } from './distribuzione.js';
import { quoteRichiamo } from './richiamo.js';

const ordina = (a, b) => (a.data < b.data ? -1 : a.data > b.data ? 1 : a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
const persi = (p, e) => Math.max(0, e.residuo - [...p.quote.get(e.id).values()].reduce((t, m) => t + m, 0));

// Le ore saltate non sono un debito: restano nel residuo (fabbisogno − fatto) e il piano le ridistribuisce nei giorni
// che restano. Nessun blocco 'recupero': non interrompono le altre materie.
// scelti: [{ esameId, minuti }] "oggi preferisco studiare…": oggi, con le stesse regole
// (parte del residuo, mai oltre la capacità di oggi). L'esame lasciato riprende le sue ore nei giorni dopo.
// Il ripasso (tipo 'ripasso') sta negli ultimi giorni e non conta nel fabbisogno: 30 minuti per CFU sono protetti
// sempre; il previsto (1 h per CFU) e poi il doppio si danno a ogni esame se non costano ore di studio a nessuno.
// ultimoStudio: { [esame]: ultimo giorno di studio prima di oggi }, per far ruotare la seconda materia.
// soloOre: servono solo i rischi (verdetti sugli appelli), si salta tutto quello che non li cambia.
// Ore saltate oltre questa soglia: lo studente viene avvisato (oggi.js avvisoSaltati).
export const SALTATI_ALLARME_MIN = 240;
export function costruisciPiano({ esami, oggi, liberi, fattiMin = {}, scelti = [], soloOre = false, richiami = null, ultimoStudio = {} }) {
  const scaduti = esami.filter((e) => e.data <= oggi).map((e) => e.id);
  const attivi = esami.filter((e) => e.data > oggi).sort(ordina);
  const cap = new Map();
  const capDi = (d) => { if (!cap.has(d)) cap.set(d, liberi(d)); return cap.get(d); };
  const blocchi = [];
  const rischi = [];
  const residui = new Map(attivi.map((e) => [e.id, Math.max(0, e.fabbisognoMin - (fattiMin[e.id] ?? 0))]));

  for (const x of scelti) {
    if (!residui.has(x.esameId)) continue;
    const m = Math.min(x.minuti, residui.get(x.esameId), capDi(oggi));
    if (m <= 0) continue;
    cap.set(oggi, capDi(oggi) - m);
    residui.set(x.esameId, residui.get(x.esameId) - m);
    const ex = blocchi.find((b) => b.esameId === x.esameId && b.tipo === 'scelto');
    if (ex) ex.minuti += m; else blocchi.push({ esameId: x.esameId, data: oggi, minuti: m, tipo: 'scelto', fatto: false });
  }

  const aggiungi = (id, data, tipo, m, extra = {}) => {
    cap.set(data, capDi(data) - m);
    const ex = blocchi.find((b) => b.esameId === id && b.data === data && b.tipo === tipo);
    if (ex) ex.minuti += m; else blocchi.push({ esameId: id, data, minuti: m, tipo, fatto: false, ...extra });
  };

  // Studio: quote per materia, solo nei giorni con almeno un'ora libera. Solo lo studio consuma il residuo.
  if (attivi.length) {
    const materie = attivi.map((e) => ({ id: e.id, data: e.data, cfu: e.cfu, cfuPratici: e.cfuPratici, difficolta: e.difficolta, prioritario: e.prioritario, residuo: residui.get(e.id) }));
    const giorni = new Map(eachDay(oggi, addDays(attivi.at(-1).data, -1)).map((d) => [d, capDi(d)]).filter(([, c]) => c >= MINIMO_ASSOLUTO));
    const prova = (volte) => { // volte: ore di ripasso per CFU di ogni esame, dove manca vale il minimo protetto
      const riserva = riservaRipasso(materie, giorni, (e) => (volte[e.id] ? volte[e.id] * ripassoPrevistoMin(e.cfu, e.cfuPratici) : ripassoMinimoMin(e.cfu, e.cfuPratici)));
      return { ...distribuisci(materie, riserva.cap, ultimoStudio), ripasso: riserva.quote };
    };
    const base = prova({});
    let scelto = base;
    if (!soloOre) {
      // Esame per esame, prima il previsto a tutti e poi il doppio: si tiene se nessuno perde ore di studio in più.
      const volte = {};
      for (const n of [1, RIPASSO_MASSIMO]) for (const e of materie) {
        if (n > 1 && !volte[e.id]) continue;
        const p = prova({ ...volte, [e.id]: n });
        if (materie.every((x) => persi(p, x) === persi(base, x))) { volte[e.id] = n; scelto = p; }
      }
      for (const q of scelto.ripasso) aggiungi(q.id, q.data, 'ripasso', q.minuti);
    }
    for (const e of materie) {
      let r = e.residuo;
      for (const [data, messi] of [...scelto.quote.get(e.id)].sort()) {
        if (r <= 0) break;
        // ultimo pezzo sotto il minimo: si arrotonda al minimo, mai oltre, e lo si dichiara in arrotondatoMin
        const minuti = Math.min(messi, Math.max(r, QUOTA_MINIMA));
        const arrotondatoMin = Math.max(0, minuti - r);
        r -= minuti - arrotondatoMin;
        aggiungi(e.id, data, 'studio', minuti, { arrotondatoMin, minimoRidotto: minuti < QUOTA_MINIMA });
      }
      residui.set(e.id, r);
    }
  }

  // Altro ripasso nel tempo rimasto, solo per gli esami con lo studio completo e dal giorno dopo l'ultimo studio.
  for (const e of soloOre ? [] : attivi.filter((x) => !(residui.get(x.id) > 0))) {
    const suoi = blocchi.filter((b) => b.esameId === e.id);
    let resto = RIPASSO_MASSIMO * ripassoPrevistoMin(e.cfu, e.cfuPratici) - suoi.filter((b) => b.tipo === 'ripasso').reduce((t, b) => t + b.minuti, 0);
    const dopo = suoi.filter((b) => b.tipo !== 'ripasso').reduce((t, b) => (b.data >= t ? addDays(b.data, 1) : t), oggi);
    const finestra = addDays(e.data, -giorniRipasso(e.cfu, e.cfuPratici));
    for (const d of eachDay(dopo > finestra ? dopo : finestra, addDays(e.data, -1)).reverse()) {
      const m = Math.min(resto, capDi(d));
      if (m > 0 && (m >= MINIMO_ASSOLUTO || suoi.some((b) => b.data === d && b.tipo === 'ripasso'))) { aggiungi(e.id, d, 'ripasso', m); resto -= m; }
    }
  }

  for (const e of attivi) if (residui.get(e.id) > 0) rischi.push({ esameId: e.id, mancantiMin: residui.get(e.id) });
  // Richiami: per ultimi, solo nel tempo che avanza. Con ore a rischio, solo dopo l'ultimo appello a rischio.
  if (!soloOre) {
    const aRischio = new Set(rischi.map((r) => r.esameId));
    const dal = attivi.filter((e) => aRischio.has(e.id)).reduce((t, e) => (e.data > t ? e.data : t), oggi);
    for (const q of quoteRichiamo({ materie: attivi.filter((e) => !aRischio.has(e.id)), blocchi, oggi, dal, resta: capDi, storico: richiami ?? {} })) aggiungi(q.id, q.data, 'richiamo', q.minuti);
  }
  blocchi.sort((a, b) => a.data.localeCompare(b.data) || a.esameId.localeCompare(b.esameId) || a.tipo.localeCompare(b.tipo) || (a.daData ?? '').localeCompare(b.daData ?? ''));
  return { blocchi, rischi, scaduti };
}

export const daRecuperare = ({ pianificati, oggi }) => pianificati.filter((b) => b.data < oggi && !b.fatto);
