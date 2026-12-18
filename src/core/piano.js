import { addDays, daysBetween, eachDay } from './dates.js';
import { FORMA } from './carico.js';

const ordina = (a, b) => (a.data < b.data ? -1 : a.data > b.data ? 1 : a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

// Studio ogni giorno: al massimo MATERIE_GIORNO materie diverse, ognuna in una sola sessione. La materia più grande
// (più minuti residui) parte per prima, purché le altre restino fattibili: una materia piccola con scadenza vicina
// non compare prima del suo momento, poi le sue sessioni diventano più intense per riempire la giornata.
export const MATERIE_GIORNO = 3;
const STUDIO_MAX_GIORNO = 240;
// minuti al giorno sotto cui una materia non entra ancora nel piano (vedi `entra`)
export const RITMO_MIN = 120;

// Fattibile: per ogni scadenza D, i minuti residui delle materie con scadenza ≤ D stanno nella capacità libera da oggi a D-1.
// `libera(d)` dà la capacità del giorno d (già tolta di quello che si sta provando); `residui` e `scadenze` sono per id.
function fattibile({ residui, scadenze, oggi, libera }) {
  const date = [...new Set([...scadenze.values()])].sort();
  for (const D of date) {
    let richiesto = 0;
    for (const [id, r] of residui) if (scadenze.get(id) <= D) richiesto += r;
    if (richiesto <= 0) continue;
    let cap = 0;
    for (const d of eachDay(oggi, addDays(D, -1))) cap += libera(d);
    if (richiesto > cap) return false;
  }
  return true;
}

// recuperi: [{ esameId, minuti, daData }] blocchi saltati nei giorni scorsi. Vanno oggi, prima di tutto il resto,
// e fanno parte del fabbisogno residuo dell'esame (mai in aggiunta), limitati alla capacità di oggi.
// scelti: [{ esameId, minuti }] "oggi preferisco studiare…": oggi, subito dopo i recuperi, con le stesse regole
// (parte del residuo, mai oltre la capacità di oggi). L'esame lasciato riprende le sue ore nei giorni dopo.
export function costruisciPiano({ esami, oggi, liberi, fattiMin = {}, recuperi = [], scelti = [] }) {
  const scaduti = esami.filter((e) => e.data <= oggi).map((e) => e.id);
  const attivi = esami.filter((e) => e.data > oggi).sort(ordina);
  const cap = new Map();
  const capDi = (d) => { if (!cap.has(d)) cap.set(d, liberi(d)); return cap.get(d); };
  const blocchi = [];
  const rischi = [];
  const residui = new Map(attivi.map((e) => [e.id, Math.max(0, e.fabbisognoMin - (fattiMin[e.id] ?? 0))]));
  const scadenze = new Map(attivi.map((e) => [e.id, e.data]));

  for (const r of [...recuperi].sort((a, b) => a.daData.localeCompare(b.daData))) {
    if (!residui.has(r.esameId)) continue;
    const m = Math.min(r.minuti, residui.get(r.esameId), capDi(oggi));
    if (m <= 0) continue;
    cap.set(oggi, capDi(oggi) - m);
    residui.set(r.esameId, residui.get(r.esameId) - m);
    blocchi.push({ esameId: r.esameId, data: oggi, minuti: m, tipo: 'recupero', daData: r.daData, fatto: false });
  }

  for (const x of scelti) {
    if (!residui.has(x.esameId)) continue;
    const m = Math.min(x.minuti, residui.get(x.esameId), capDi(oggi));
    if (m <= 0) continue;
    cap.set(oggi, capDi(oggi) - m);
    residui.set(x.esameId, residui.get(x.esameId) - m);
    const ex = blocchi.find((b) => b.esameId === x.esameId && b.tipo === 'scelto');
    if (ex) ex.minuti += m; else blocchi.push({ esameId: x.esameId, data: oggi, minuti: m, tipo: 'scelto', fatto: false });
  }

  const aggiungi = (id, data, tipo, m) => {
    cap.set(data, capDi(data) - m);
    residui.set(id, residui.get(id) - m);
    const ex = blocchi.find((b) => b.esameId === id && b.data === data && b.tipo === tipo);
    if (ex) ex.minuti += m; else blocchi.push({ esameId: id, data, minuti: m, tipo, fatto: false });
  };

  // ripassi e prova: giorni fissi prima della data
  for (const e of attivi) {
    const forma = FORMA[e.tipo];
    const finestra = new Set(eachDay(oggi, addDays(e.data, -1)));
    const fisso = (d, tipo) => {
      if (!finestra.has(d)) return;
      const m = Math.min(forma.bloccoMin, residui.get(e.id), capDi(d));
      if (m > 0) aggiungi(e.id, d, tipo, m);
    };
    for (const n of forma.ripassiGiorni ?? []) fisso(addDays(e.data, -n), 'ripasso');
    if (forma.provaGiorniPrima) fisso(addDays(e.data, -forma.provaGiorniPrima), 'prova');
  }

  // Massimo m minuti di studio di id nel giorno `giorno` che lasciano il resto fattibile (ricerca binaria: è monotona).
  const maxFattibile = (id, giorno, massimo) => {
    const ok = (m) => {
      const r = new Map(residui);
      r.set(id, residui.get(id) - m);
      return fattibile({ residui: r, scadenze, oggi, libera: (d) => capDi(d) - (d === giorno ? m : 0) });
    };
    let lo = 0;
    let hi = massimo;
    while (lo < hi) {
      const mid = Math.ceil((lo + hi) / 2);
      if (ok(mid)) lo = mid; else hi = mid - 1;
    }
    return lo;
  };

  // Una materia entra nel piano quando, per arrivare al suo appello, servono almeno RITMO_MIN minuti al giorno
  // (residuo / giorni che mancano): prima resta ferma, così la giornata non si riempie di materie piccole in anticipo.
  const entra = (e, d) => residui.get(e.id) >= RITMO_MIN * daysBetween(d, e.data);
  // Ogni giorno, le materie già entrate per minuti residui, dal più grande: a ciascuna il massimo che resta fattibile,
  // fino a `limite` materie. Il secondo giro (dalla scadenza più lontana verso oggi) mette in fondo ai giorni quello che
  // resta, così le sessioni più intense cadono vicino all'appello.
  const giri = ({ limite, giorni, filtra }) => {
    for (const d of giorni) {
      const aperte = attivi.filter((e) => e.data > d && residui.get(e.id) > 0 && (!filtra || entra(e, d)))
        .sort((a, b) => residui.get(b.id) - residui.get(a.id) || ordina(a, b));
      let usate = 0;
      for (const e of aperte) {
        if (usate >= limite) break;
        const massimo = Math.min(residui.get(e.id), capDi(d), STUDIO_MAX_GIORNO);
        if (massimo <= 0) break;
        const m = maxFattibile(e.id, d, massimo);
        if (m <= 0) continue;
        aggiungi(e.id, d, 'studio', m);
        usate++;
      }
    }
  };

  const fattibileOra = fattibile({ residui, scadenze, oggi, libera: capDi });
  if (fattibileOra && attivi.length) {
    const ultima = attivi[attivi.length - 1].data;
    const giorniAvanti = eachDay(oggi, addDays(ultima, -1));
    giri({ limite: MATERIE_GIORNO, giorni: giorniAvanti, filtra: true });
    giri({ limite: Infinity, giorni: [...giorniAvanti].reverse(), filtra: false });
  } else if (!fattibileOra) {
    // impossibile in ogni caso: riparto uniforme per esame, come prima, così i minuti mancanti sono dichiarati con i loro giorni
    for (const e of attivi) {
      const giorni = eachDay(oggi, addDays(e.data, -1));
      const forma = FORMA[e.tipo];
      const assegnati = new Map(giorni.map((d) => [d, 0]));
      for (const b of blocchi) if (b.esameId === e.id) assegnati.set(b.data, (assegnati.get(b.data) ?? 0) + b.minuti);
      while (residui.get(e.id) > 0) {
        let scelto = null;
        for (const d of giorni) {
          if (capDi(d) <= 0) continue;
          if (scelto === null || assegnati.get(d) < assegnati.get(scelto)) scelto = d;
        }
        if (scelto === null) break;
        const m = Math.min(forma.bloccoMin, residui.get(e.id), capDi(scelto));
        aggiungi(e.id, scelto, 'studio', m);
        assegnati.set(scelto, assegnati.get(scelto) + m);
      }
    }
  }

  for (const e of attivi) if (residui.get(e.id) > 0) rischi.push({ esameId: e.id, mancantiMin: residui.get(e.id) });
  blocchi.sort((a, b) => a.data.localeCompare(b.data) || a.esameId.localeCompare(b.esameId) || a.tipo.localeCompare(b.tipo) || (a.daData ?? '').localeCompare(b.daData ?? ''));
  return { blocchi, rischi, scaduti };
}

export const daRecuperare = ({ pianificati, oggi }) => pianificati.filter((b) => b.data < oggi && !b.fatto);
