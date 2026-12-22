// Tutti i dati di Oggi e del libretto, dal motore in src/core/calcolo.js.
import { useEffect, useMemo } from 'react';
import { pianiDi } from './piani.js';
import { calcolaGiornata } from '@core/calcolo.js';
import { giornata } from '@core/oggi.js';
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

// «Segna fatta» su una materia di oggi (o su un richiamo, stessa forma): la regola sta in segnaSessione
// (src/core/giorno.js). Ripetuta, toglie la spunta.
export function cambiaFatto(materia, oggi) {
  const r = segnaSessione({ fatti: leggi(CHIAVI.fatti, {}), materia, oggi });
  scrivi(CHIAVI.fatti, r.fatti);
  return r;
}
