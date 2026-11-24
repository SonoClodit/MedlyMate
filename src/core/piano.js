import { addDays, eachDay } from './dates.js';
import { FORMA } from './carico.js';

const ordina = (a, b) => (a.data < b.data ? -1 : a.data > b.data ? 1 : a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

export function costruisciPiano({ esami, oggi, liberi, fattiMin = {} }) {
  const scaduti = esami.filter((e) => e.data <= oggi).map((e) => e.id);
  const attivi = esami.filter((e) => e.data > oggi).sort(ordina);
  const cap = new Map();
  const capDi = (d) => { if (!cap.has(d)) cap.set(d, liberi(d)); return cap.get(d); };
  const blocchi = [];
  const rischi = [];

  for (const e of attivi) {
    const forma = FORMA[e.tipo];
    let residuo = Math.max(0, e.fabbisognoMin - (fattiMin[e.id] ?? 0));
    const giorni = eachDay(oggi, addDays(e.data, -1));
    const finestra = new Set(giorni);
    const metti = (data, tipo, voluti) => {
      const m = Math.min(voluti, residuo, capDi(data));
      if (m <= 0) return 0;
      cap.set(data, capDi(data) - m);
      residuo -= m;
      const ex = blocchi.find((b) => b.esameId === e.id && b.data === data && b.tipo === tipo);
      if (ex) ex.minuti += m; else blocchi.push({ esameId: e.id, data, minuti: m, tipo, fatto: false });
      return m;
    };
    // ripassi e prova: giorni fissi prima della data
    for (const n of forma.ripassiGiorni ?? []) {
      const d = addDays(e.data, -n);
      if (finestra.has(d)) metti(d, 'ripasso', forma.bloccoMin);
    }
    if (forma.provaGiorniPrima) {
      const d = addDays(e.data, -forma.provaGiorniPrima);
      if (finestra.has(d)) metti(d, 'prova', forma.bloccoMin);
    }
    // studio: un blocco alla volta sul giorno meno carico (per questo esame)
    const assegnati = new Map(giorni.map((d) => [d, 0]));
    for (const b of blocchi) if (b.esameId === e.id) assegnati.set(b.data, (assegnati.get(b.data) ?? 0) + b.minuti);
    while (residuo > 0) {
      let scelto = null;
      for (const d of giorni) {
        if (capDi(d) <= 0) continue;
        if (scelto === null || assegnati.get(d) < assegnati.get(scelto)) scelto = d;
      }
      if (scelto === null) break;
      assegnati.set(scelto, assegnati.get(scelto) + metti(scelto, 'studio', forma.bloccoMin));
    }
    if (residuo > 0) rischi.push({ esameId: e.id, mancantiMin: residuo });
  }

  blocchi.sort((a, b) => a.data.localeCompare(b.data) || a.esameId.localeCompare(b.esameId) || a.tipo.localeCompare(b.tipo));
  return { blocchi, rischi, scaduti };
}

export const daRecuperare = ({ pianificati, oggi }) => pianificati.filter((b) => b.data < oggi && !b.fatto);
