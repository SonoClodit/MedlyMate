// Tutto ciò che serve al piano di oggi, dai dati dello studente.
// Quantità: fabbisogno = fatto prima di oggi + pianificato da oggi (+ mancante se non c'è tempo).
// I recuperi sono blocchi saltati: fanno già parte del residuo, il piano li mette oggi per primi (mai in aggiunta).
import { fabbisognoMin } from './carico.js';
import { costruisciPiano } from './piano.js';
import { idBlocco } from './oggi.js';

// appelli: { [nome esame]: { appelli: ['AAAA-MM-GG', …], scelto: 'AAAA-MM-GG' | null } }
export function esamiDelPiano({ piani, corso, anno, appelli = {} }) {
  return piani
    .filter((e) => e.corso === corso && e.anno === anno)
    .map((e) => {
      const mie = appelli[e.nome] ?? {};
      const date = [...new Set(mie.appelli ?? [])].sort();
      const data = date.includes(mie.scelto) ? mie.scelto : null;
      const base = { id: e.nome, nome: e.nome, cfu: e.cfu, tipo: e.tipo, appelli: date, data };
      return { ...base, fabbisognoMin: fabbisognoMin(base) };
    });
}

// fatti: { [id blocco]: { esameId, minuti, data } } con data = giorno in cui è stato spuntato
export function fattiPrimaDi(fatti, oggi) {
  const somme = {};
  for (const f of Object.values(fatti)) {
    if (f.data >= oggi) continue;
    somme[f.esameId] = (somme[f.esameId] ?? 0) + f.minuti;
  }
  return somme;
}

// pianoPrecedente: { data, blocchi } salvato l'ultimo giorno in cui l'app è stata aperta
export function recuperiDa({ pianoPrecedente, fatti, oggi }) {
  if (!pianoPrecedente || pianoPrecedente.data >= oggi) return [];
  return pianoPrecedente.blocchi
    .filter((b) => !fatti[idBlocco(b)])
    .map((b) => ({ esameId: b.esameId, minuti: b.minuti, daData: b.daData ?? b.data }));
}

export function costruisciStato({ oggi, piani, corso, anno, appelli, liberi, fatti = {}, pianoPrecedente = null }) {
  const esami = esamiDelPiano({ piani, corso, anno, appelli });
  const conData = esami.filter((e) => e.data);
  const fattiMin = fattiPrimaDi(fatti, oggi);
  const recuperi = recuperiDa({ pianoPrecedente, fatti, oggi });
  const piano = costruisciPiano({ esami: conData, oggi, liberi, fattiMin, recuperi });
  return { esami, conData, fattiMin, recuperi, piano };
}

// Salvataggio del piano del giorno. Si tiene anche quello del giorno prima: alla seconda apertura
// di oggi il salvato è già di oggi, ma i recuperi vanno calcolati ancora su ieri.
export function pianoPrecedente(salvato, oggi) {
  if (!salvato) return null;
  if (salvato.data < oggi) return { data: salvato.data, chiave: salvato.chiave, blocchi: salvato.blocchi };
  return salvato.ieri ?? null;
}

export const daSalvare = ({ oggi, chiave, blocchi, precedente }) => ({ data: oggi, chiave, blocchi, ieri: precedente });
