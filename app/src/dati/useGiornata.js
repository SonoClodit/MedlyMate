// Tutti i dati di Oggi e del libretto, dal motore in src/core/calcolo.js.
import { useEffect, useMemo } from 'react';
import { pianiDi } from './piani.js';
import { calcolaGiornata } from '@core/calcolo.js';
import { giornata, minutiFatti } from '@core/oggi.js';
import { avanzamentoOggi } from '@core/avanzamento.js';
import { riepilogoEsami } from '@core/esami.js';
import { opzioniDel } from '@core/occupazioni.js';
import { IMPOSTAZIONI_INIZIALI } from '@core/impostazioni.js';
import { segnaSessione } from '@core/giorno.js';
import { CHIAVI, leggi, scrivi, useVersioneDati } from './archivio.js';

export function useGiornata(oggi) {
  const versione = useVersioneDati();
  const d = useMemo(() => {
    const imp = { ...IMPOSTAZIONI_INIZIALI, ...leggi(CHIAVI.impostazioni, {}) };
    const chiave = `${imp.corso}|${imp.anno}`;
    const orari = leggi(CHIAVI.orari, null);
    const lezioni = orari?.chiave === chiave ? orari.lezioni ?? [] : [];
    const fatti = leggi(CHIAVI.fatti, {});
    const calcolo = calcolaGiornata({
      oggi, imp, lezioni, piani: pianiDi(imp),
      appelli: leggi(CHIAVI.appelli, {})[chiave] ?? {},
      moduli: leggi(CHIAVI.moduli, {})[chiave] ?? {},
      fatti, pianoSalvato: leggi(CHIAVI.pianoGiorno, null), chiave,
    });
    const g = giornata({ oggi, occupazioni: calcolo.occupazioni, pianificati: calcolo.pianificati, esami: calcolo.esami, rischi: calcolo.piano.rischi, opzioni: calcolo.opzioni, fatti, ripassiPrecedenti: calcolo.ripassiPrecedenti, saltatiMin: calcolo.saltatiMin });
    const esami = riepilogoEsami({ esami: calcolo.esami, oggi, liberi: calcolo.liberi, fattiMin: calcolo.fattiMin, piano: calcolo.piano });
    const opzioniOggi = opzioniDel(oggi, calcolo.opzioni);
    // Quota, fatto e resta di oggi per materia: la barra di oggi e le schermate partono da qui.
    const avanzamento = avanzamentoOggi({ quote: calcolo.quoteOggi, fatti, oggi, esami: calcolo.esami });
    const registratoOggi = avanzamento.totale.registrato;
    const pianificatoOggi = avanzamento.totale.quota;
    return {
      imp, chiave, oggi, fatti, calcolo, g, esami, opzioniOggi, avanzamento, registratoOggi, pianificatoOggi,
      lezioniScaricate: Boolean(orari?.chiave === chiave && lezioni.length),
      conAppelli: calcolo.conData.some((e) => e.data > oggi),
    };
    // versione: ricalcola quando cambiano i dati salvati
  }, [oggi, versione]);

  // Il piano di oggi resta salvato: domani i blocchi non spuntati diventano recuperi.
  useEffect(() => { scrivi(CHIAVI.pianoGiorno, d.calcolo.pianoDaSalvare); }, [d]);
  return d;
}

// «Segna fatta» su una materia di oggi o su un richiamo: la regola sta in segnaSessione (src/core/giorno.js).
// Riceve l'id della sessione mostrata in Oggi.
export function cambiaFatto(id, d, oggi) {
  const fatti = leggi(CHIAVI.fatti, {});
  const s = d.g.daFare.find((x) => x.id === id);
  if (!s) return null;
  const materia = s.tipo === 'richiamo' ? materiaRichiamo(fatti, s) : d.avanzamento.materie.find((m) => m.esameId === s.esameId);
  if (!materia) return null;
  const r = segnaSessione({ fatti, materia, oggi });
  scrivi(CHIAVI.fatti, r.fatti);
  return r;
}

// Il richiamo non è in quota: si spunta e si toglie il suo blocco.
function materiaRichiamo(fatti, s) {
  const minuti = s.minuti;
  const resta = Math.max(0, minuti - minutiFatti(fatti, s.blocco));
  return { esameId: s.esameId, resta, blocchi: [{ id: s.blocco, minuti }], segnati: fatti[s.blocco] ? [s.blocco] : [] };
}

// Annulla la chiusura di un blocco parziale: torna lo stato che c'era prima di «Segna fatta».
export function annullaChiusura(prima) {
  scrivi(CHIAVI.fatti, prima);
}
