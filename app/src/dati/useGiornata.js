// Tutti i dati di Oggi e del libretto, dal motore in src/core/calcolo.js.
import { useEffect, useMemo } from 'react';
import { pianiDi } from './piani.js';
import { calcolaGiornata } from '@core/calcolo.js';
import { giornata, pianificatoMin } from '@core/oggi.js';
import { riepilogoEsami } from '@core/esami.js';
import { opzioniDel } from '@core/occupazioni.js';
import { IMPOSTAZIONI_INIZIALI } from '@core/impostazioni.js';
import { segnaSessione } from '@core/giorno.js';
import { eRichiamo } from '@core/richiamo.js';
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
    // Studio registrato oggi: blocchi spuntati e minuti di Focus con la data di oggi (tutto reale).
    const registratoOggi = Object.entries(fatti).filter(([id, f]) => f.data === oggi && !eRichiamo(id, f)).reduce((t, [, f]) => t + f.minuti, 0);
    const pianificatoOggi = pianificatoMin(g.daFare);
    return {
      imp, chiave, oggi, fatti, calcolo, g, esami, opzioniOggi, registratoOggi, pianificatoOggi,
      lezioniScaricate: Boolean(orari?.chiave === chiave && lezioni.length),
      conAppelli: calcolo.conData.some((e) => e.data > oggi),
    };
    // versione: ricalcola quando cambiano i dati salvati
  }, [oggi, versione]);

  // Il piano di oggi resta salvato: domani i blocchi non spuntati diventano recuperi.
  useEffect(() => { scrivi(CHIAVI.pianoGiorno, d.calcolo.pianoDaSalvare); }, [d]);
  return d;
}

// Spunta o toglie la spunta a una sessione di oggi, con i suoi minuti. Se il blocco era segnato tutto intero
// (versione precedente o Focus), togliendo una sessione restano segnate le altre.
// «Segna fatta» su una sessione di oggi: la regola sta in segnaSessione (src/core/giorno.js). Restituisce il
// risultato (con i minuti accreditati e i recuperi) e lo stato di prima, per poter annullare la chiusura.
export function cambiaFatto(id, d, oggi) {
  const fatti = leggi(CHIAVI.fatti, {});
  const s = d.g.daFare.find((x) => x.id === id);
  if (!s) return null;
  const r = segnaSessione({ fatti, sessione: s, daFare: d.g.daFare, oggi });
  scrivi(CHIAVI.fatti, r.fatti);
  return { ...r, prima: fatti };
}

// Annulla la chiusura di un blocco parziale: torna lo stato che c'era prima di «Segna fatta».
export function annullaChiusura(prima) {
  scrivi(CHIAVI.fatti, prima);
}
