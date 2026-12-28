// Riepilogo degli esami e fattibilità degli appelli.
// Per ogni esame attivo: fatto + pianificato + mancante = fabbisogno (nessun minuto sparisce).
import { daysBetween } from './dates.js';
import { fattibilitaAppello } from './appelli.js';
import { costruisciPiano } from './piano.js';
import { formatoDurata, nomeLeggibile } from './testi.js';
import { ripassoPrevistoMin } from './ripasso.js';

const elenco = (nomi) => (nomi.length <= 1 ? nomi.join('') : `${nomi.slice(0, -1).join(', ')} e ${nomi.at(-1)}`);

// Se le ore non bastano e si copre prima `id`: quali esami restano scoperti, e di quanto.
export const rischiConPriorita = ({ esami, id, oggi, liberi, fattiMin = {} }) => costruisciPiano({
  esami: esami.filter((e) => e.data).map((e) => ({ ...e, prioritario: e.id === id })), oggi, liberi, fattiMin, soloOre: true,
}).rischi;

export function riepilogoEsami({ esami, oggi, liberi, fattiMin = {}, piano }) {
  const nomi = new Map(esami.map((e) => [e.id, nomeLeggibile(e.nome)]));
  const conData = esami.filter((e) => e.data);
  const verdetti = (e) => (e.appelli ?? [])
    .filter((d) => d > oggi)
    .sort()
    .map((data) => {
      // un esame senza data entra nel calcolo solo con l'appello che si sta provando
      const insieme = e.data ? conData : [...conData, { ...e, data }];
      const f = fattibilitaAppello({ esami: insieme, esameId: e.id, dataAppello: data, oggi, liberi, fattiMin });
      const mancantiAppello = f.rischi.reduce((t, r) => t + r.mancantiMin, 0);
      const bloccati = f.blocca.map((id) => nomi.get(id));
      let testo = 'Ce la fai';
      if (!f.ok) testo = `Non ce la fai: mancano ${formatoDurata(mancantiAppello)}`;
      else if (bloccati.length) testo = `Ce la fai, ma metti a rischio ${elenco(bloccati)}`;
      return { data, scelto: data === e.data, ok: f.ok, mancantiMin: mancantiAppello, blocca: bloccati, testo };
    });

  return [...esami]
    .sort((a, b) => (a.data && b.data ? a.data.localeCompare(b.data) : a.data ? -1 : b.data ? 1 : 0) || a.nome.localeCompare(b.nome))
    .map((e) => {
      const fatti = Math.min(e.fabbisognoMin, fattiMin[e.id] ?? 0);
      const base = { id: e.id, nome: nomi.get(e.id), gruppo: e.gruppo ?? null, data: e.data, cfu: e.cfu, cfuPratici: e.cfuPratici, difficolta: e.difficolta ?? 'normale', giorniMancanti: e.data ? daysBetween(oggi, e.data) : null, fabbisognoMin: e.fabbisognoMin, fattiMin: fatti,
        // stima del Maximum Preparation Engine e ore studiate davvero (anche oltre il consigliato), per la pagina Esami
        stima: e.stima ?? null, pagine: e.pagine ?? 0, studiateMin: fattiMin[e.id] ?? 0 };
      if (!e.data) return { ...base, stato: 'senza-data', pianificatiMin: 0, mancantiMin: 0, appelli: verdetti(e) };
      if (e.data <= oggi) return { ...base, stato: 'passato', pianificatiMin: 0, mancantiMin: 0, appelli: [] };

      const pianificati = piano.blocchi.filter((b) => b.esameId === e.id && b.tipo !== 'ripasso' && b.tipo !== 'prova' && b.tipo !== 'richiamo').reduce((t, b) => t + b.minuti - (b.arrotondatoMin ?? 0), 0);
      const mancanti = piano.rischi.filter((r) => r.esameId === e.id).reduce((t, r) => t + r.mancantiMin, 0);
      const appelli = verdetti(e);
      // più di un paio di quote sotto i 90 minuti (non solo l'ultimo avanzo): la pagina Esami lo dichiara
      const minimoRidotto = piano.blocchi.filter((b) => b.esameId === e.id && b.minimoRidotto).length > 2;
      // ripasso previsto che non entra: quello nel piano più lo studio già fatto oltre il necessario
      const previstoMin = ripassoPrevistoMin(e.cfu, e.cfuPratici);
      const min = piano.blocchi.filter((b) => b.esameId === e.id && b.tipo === 'ripasso').reduce((t, b) => t + b.minuti, 0)
        + Math.max(0, base.studiateMin - e.fabbisognoMin);
      const ripassoCorto = mancanti === 0 && min < previstoMin ? { previstoMin, min } : null; // se è a rischio lo dice già il rischio
      return { ...base, minimoRidotto, ripassoCorto, ripassoPrevistoMin: previstoMin, stato: mancanti > 0 ? 'a-rischio' : 'in-linea', pianificatiMin: pianificati, mancantiMin: mancanti, appelli };
    });
}
