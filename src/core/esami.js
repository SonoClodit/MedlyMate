// Riepilogo degli esami e fattibilità degli appelli.
// Per ogni esame attivo: fatto + pianificato + mancante = fabbisogno (nessun minuto sparisce).
import { daysBetween } from './dates.js';
import { fattibilitaAppello } from './appelli.js';
import { formatoDurata, nomeLeggibile } from './testi.js';

const elenco = (nomi) => (nomi.length <= 1 ? nomi.join('') : `${nomi.slice(0, -1).join(', ')} e ${nomi.at(-1)}`);

export function riepilogoEsami({ esami, oggi, liberi, fattiMin = {}, piano }) {
  const nomi = new Map(esami.map((e) => [e.id, nomeLeggibile(e.nome)]));
  return [...esami]
    .sort((a, b) => a.data.localeCompare(b.data) || a.id.localeCompare(b.id))
    .map((e) => {
      const fatti = Math.min(e.fabbisognoMin, fattiMin[e.id] ?? 0);
      const base = { id: e.id, nome: nomi.get(e.id), data: e.data, cfu: e.cfu, giorniMancanti: daysBetween(oggi, e.data), fabbisognoMin: e.fabbisognoMin, fattiMin: fatti };
      if (e.data <= oggi) return { ...base, stato: 'passato', pianificatiMin: 0, mancantiMin: 0, appelli: [] };

      const pianificati = piano.blocchi.filter((b) => b.esameId === e.id).reduce((t, b) => t + b.minuti, 0);
      const mancanti = piano.rischi.filter((r) => r.esameId === e.id).reduce((t, r) => t + r.mancantiMin, 0);
      const appelli = (e.appelli ?? [])
        .filter((d) => d > oggi)
        .sort()
        .map((data) => {
          const f = fattibilitaAppello({ esami, esameId: e.id, dataAppello: data, oggi, liberi, fattiMin });
          const mancantiAppello = f.rischi.reduce((t, r) => t + r.mancantiMin, 0);
          const bloccati = f.blocca.map((id) => nomi.get(id));
          let testo = 'Ce la fai';
          if (!f.ok) testo = `Non ce la fai: mancano ${formatoDurata(mancantiAppello)}`;
          else if (bloccati.length) testo = `Ce la fai, ma metti a rischio ${elenco(bloccati)}`;
          return { data, scelto: data === e.data, ok: f.ok, mancantiMin: mancantiAppello, blocca: bloccati, testo };
        });
      return { ...base, stato: mancanti > 0 ? 'a-rischio' : 'in-linea', pianificatiMin: pianificati, mancantiMin: mancanti, appelli };
    });
}
