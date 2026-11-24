// DATI D'ESEMPIO, solo per vedere le schermate prima del login e dell'importazione orari.
// Date relative a oggi, così la demo resta sensata in qualsiasi giorno. Da togliere quando arrivano i dati veri.
import { addDays, eachDay, weekdayOf } from '../core/dates.js';
import { fabbisognoMin } from '../core/carico.js';
import { minutiLiberi } from '../core/occupazioni.js';
import { costruisciPiano } from '../core/piano.js';

const h = (hh, mm = 0) => hh * 60 + mm;
const AULA = 'Aula 1A [Edificio H3]';

// Settimana tipo del 2° anno di Medicina (0 = domenica).
const SETTIMANA = {
  1: [['IMMUNOLOGIA', h(9), h(11)], ['C.I. FISIOLOGIA', h(11), h(13)], ['NEUROANATOMIA', h(14), h(16)]],
  2: [['NEUROANATOMIA', h(9), h(13)], ['NEUROANATOMIA', h(14), h(17)], ['C.I. FISIOLOGIA', h(17), h(19)]],
  3: [['C.I. FISIOLOGIA', h(9), h(12)], ['IMMUNOLOGIA', h(14), h(16)]],
  4: [['ANATOMIA UMANA', h(9), h(13)], ['C.I. FISIOLOGIA', h(15), h(18)]],
  5: [['IMMUNOLOGIA', h(9), h(11)], ['ANATOMIA UMANA', h(11), h(13)]],
};

export const ORE_STUDIO = { 0: 5, 1: 3, 2: 3, 3: 4, 4: 3, 5: 4, 6: 5 };

export function demo(oggi) {
  const ieri = addDays(oggi, -1);
  const occupazioni = eachDay(addDays(oggi, -7), addDays(oggi, 90)).flatMap((data) =>
    (SETTIMANA[weekdayOf(data)] ?? []).map(([titolo, daMin, aMin]) => ({ data, daMin, aMin, tipo: 'lezione', titolo, docente: '', aula: AULA, stato: 'normale' })),
  );
  const esami = [
    { id: 'fis', nome: 'C.I. FISIOLOGIA', cfu: 12, tipo: 'misto', data: addDays(oggi, 20) },
    { id: 'imm', nome: 'IMMUNOLOGIA', cfu: 5, tipo: 'misto', data: addDays(oggi, 57) },
    { id: 'ana', nome: 'C.I. ANATOMIA UMANA', cfu: 13, tipo: 'mnemonico', data: addDays(oggi, 70) },
  ].map((e) => ({ ...e, fabbisognoMin: fabbisognoMin(e) }));
  // studio già fatto prima di ieri (minuti)
  const fattiMin = { fis: 150 * 60, imm: 20 * 60, ana: 60 * 60 };
  const liberi = (d) => minutiLiberi(d, ORE_STUDIO, occupazioni);
  // Ieri: fatto tutto il piano tranne il blocco più corto, che oggi diventa recupero.
  const pianoIeri = costruisciPiano({ esami, oggi: ieri, liberi, fattiMin });
  const diIeri = pianoIeri.blocchi.filter((b) => b.data === ieri);
  const saltato = diIeri.reduce((min, b) => (!min || b.minuti < min.minuti ? b : min), null);
  const fattiFinoAIeri = { ...fattiMin };
  for (const b of diIeri) if (b !== saltato) fattiFinoAIeri[b.esameId] = (fattiFinoAIeri[b.esameId] ?? 0) + b.minuti;
  const recuperi = saltato ? [{ esameId: saltato.esameId, minuti: saltato.minuti, daData: ieri }] : [];
  // Il piano si ricalcola ogni giorno da quanto è stato davvero fatto.
  const piano = costruisciPiano({ esami, oggi, liberi, fattiMin: fattiFinoAIeri, recuperi });
  return { esami, occupazioni, pianificati: piano.blocchi, rischi: piano.rischi, corso: 'Medicina', anno: 2 };
}
