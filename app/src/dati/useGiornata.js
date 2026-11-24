// Tutti i dati di Oggi e del libretto, dallo stesso motore dell'app attuale (src/core/calcolo.js).
import { useEffect, useMemo } from 'react';
import piani from '@dati-piani';
import { calcolaGiornata } from '@core/calcolo.js';
import { giornata, idBlocco } from '@core/oggi.js';
import { riepilogoEsami } from '@core/esami.js';
import { opzioniDel } from '@core/occupazioni.js';
import { IMPOSTAZIONI_INIZIALI } from '@core/impostazioni.js';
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
      oggi, imp, lezioni, piani,
      appelli: leggi(CHIAVI.appelli, {})[chiave] ?? {},
      moduli: leggi(CHIAVI.moduli, {})[chiave] ?? {},
      fatti, pianoSalvato: leggi(CHIAVI.pianoGiorno, null), chiave,
    });
    const g = giornata({ oggi, occupazioni: calcolo.occupazioni, pianificati: calcolo.pianificati, esami: calcolo.esami, rischi: calcolo.piano.rischi, opzioni: calcolo.opzioni });
    const esami = riepilogoEsami({ esami: calcolo.esami, oggi, liberi: calcolo.liberi, fattiMin: calcolo.fattiMin, piano: calcolo.piano });
    const opzioniOggi = opzioniDel(oggi, calcolo.opzioni);
    // Studio registrato oggi: blocchi spuntati e minuti di Focus con la data di oggi (tutto reale).
    const registratoOggi = Object.values(fatti).filter((f) => f.data === oggi).reduce((t, f) => t + f.minuti, 0);
    const pianificatoOggi = g.daFare.reduce((t, a) => t + a.minuti, 0);
    return {
      imp, chiave, fatti, calcolo, g, esami, opzioniOggi, registratoOggi, pianificatoOggi,
      lezioniScaricate: Boolean(orari?.chiave === chiave && lezioni.length),
      conAppelli: calcolo.conData.some((e) => e.data > oggi),
    };
    // versione: ricalcola quando cambiano i dati salvati
  }, [oggi, versione]);

  // Il piano di oggi resta salvato: domani i blocchi non spuntati diventano recuperi (come nell'app attuale).
  useEffect(() => { scrivi(CHIAVI.pianoGiorno, d.calcolo.pianoDaSalvare); }, [d]);
  return d;
}

// Spunta o toglie la spunta a un blocco del piano di oggi, con i minuti del blocco (come nell'app attuale).
export function cambiaFatto(id, d, oggi) {
  const fatti = { ...leggi(CHIAVI.fatti, {}) };
  if (fatti[id]) delete fatti[id];
  else {
    const b = d.calcolo.piano.blocchi.find((x) => idBlocco(x) === id);
    if (!b) return;
    fatti[id] = { esameId: b.esameId, minuti: b.minuti, data: oggi };
  }
  scrivi(CHIAVI.fatti, fatti);
}
