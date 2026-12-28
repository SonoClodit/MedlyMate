// Tutti i dati di una giornata a partire dai dati dello studente: un solo calcolo per tutte le schermate,
// usato sia dall'app attuale sia dalla nuova interfaccia React. Funzione pura: chi la chiama salva `pianoDaSalvare`.
import { addDays } from './dates.js';
import { idBlocco, minutiFatti } from './oggi.js';
import { filtraSeguite } from './orari.js';
import { minutiLiberi, espandiTirocinio, espandiImpegno, giornataDi, occupazioniDaGiorni } from './occupazioni.js';
import { costruisciStato, pianoPrecedente, daSalvare } from './stato.js';
import { profiloDaImpostazioni } from './mpe/personale.js';
import { minutiPasti } from './abitudini.js';
import { pagineDelPiano, pagineLetteDelPiano } from './pagine.js';
import { difficoltaDelPiano, prioritaDi } from './preferenzeEsame.js';
import { quoteDiOggi, quoteDiDomani } from './quote.js';

export function calcolaGiornata({ oggi, imp, lezioni = [], piani, appelli = {}, moduli = {}, fatti = {}, pianoSalvato = null, chiave }) {
  const tirocini = (imp.tirocini ?? []).flatMap((t) => espandiTirocinio(t));
  const impegni = (imp.impegni ?? []).flatMap((x) => espandiImpegno(x, addDays(oggi, -14), addDays(oggi, 400)));
  const eventi = occupazioniDaGiorni(imp.perGiorno ?? {});
  const occupazioni = [...filtraSeguite(lezioni, imp.seguiti ?? null, imp.nonSeguiti ?? []), ...tirocini, ...impegni, ...eventi];
  const opzioni = giornataDi({ ...(imp.giornata ?? {}), sessioni: imp.sessioni ?? [], oreSessione: imp.oreSessione ?? null, perGiorno: imp.perGiorno ?? {}, pastiMin: minutiPasti(imp) });
  const liberi = (d) => minutiLiberi(d, imp.oreStudio, occupazioni, opzioni);
  const precedente = pianoPrecedente(pianoSalvato, oggi);
  const scelti = imp.perGiorno?.[oggi]?.scelti ?? [];
  // profilo personale del MPE: dagli esami già dati, quanto lo studente ha avuto bisogno rispetto al consigliato
  const profilo = profiloDaImpostazioni({ imp, piani, fatti });
  const chiavePiano = `${imp.corso}|${imp.anno}`;
  const argomenti = { oggi, piani, corso: imp.corso, anno: imp.anno, appelli, moduli, liberi, fatti, pianoPrecedente: precedente?.chiave === chiave ? precedente : null,
    superati: imp.superati?.[`${imp.corso}|${imp.anno}`] ?? [], fattore: profilo.fattore,
    pagine: pagineDelPiano(imp, chiavePiano), pagineLette: pagineLetteDelPiano(imp, chiavePiano, { primaDi: oggi }),
    difficolta: difficoltaDelPiano(imp, chiavePiano), priorita: prioritaDi(imp, chiavePiano) };
  const stato = costruisciStato({ ...argomenti, scelti });
  // "oggi preferisco studiare…": il piano che si avrebbe aggiungendo una scelta (per mostrarne l'effetto)
  const simula = (altra) => costruisciStato({ ...argomenti, scelti: [...scelti, altra] }).piano;
  const pianificati = stato.piano.blocchi.map((b) => (fatti[idBlocco(b)] || minutiFatti(fatti, idBlocco(b)) >= b.minuti ? { ...b, fatto: true } : b));
  // il piano di oggi resta salvato (con quello di ieri): domani i blocchi non spuntati diventano recuperi
  const pianoDaSalvare = daSalvare({ oggi, chiave, blocchi: stato.piano.blocchi.filter((b) => b.data === oggi), precedente });
  // esami che avevano gia il ripasso nel piano di ieri: il messaggio di inizio ripasso non si ripete
  const ripassiPrecedenti = [...new Set((precedente?.blocchi ?? []).filter((b) => b.tipo === 'ripasso').map((b) => b.esameId))];
  return { ...stato, lezioni, occupazioni, liberi, pianificati, opzioni, simula, pianoDaSalvare, profilo, ripassiPrecedenti,
    quoteOggi: quoteDiOggi({ piano: stato.piano, oggi }), quoteDomani: quoteDiDomani({ piano: stato.piano, oggi }) };
}
