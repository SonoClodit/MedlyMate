// Il percorso dello studente (gamification discreta, PRD §9): tutto calcolato da src/core/traguardi.js
// sui dati già salvati. Si può nascondere dal Profilo (impostazioni.gamification = false); il sigillo resta sempre.
import { useMemo } from 'react';
import { progressoEsami, punti, livelloStudente, costanza, giorniConStudio, traguardi, timbri, livelloPreparazione } from '@core/traguardi.js';
import { CHIAVI, leggi } from './archivio.js';

export function usePercorso(d, oggi) {
  const sessioni = leggi(CHIAVI.sessioni, []);
  const bonusInsieme = leggi(CHIAVI.giocatore, {})?.bonusInsieme ?? 0; // dal database (studio insieme agli amici)
  return useMemo(() => {
    const esami = progressoEsami(d.esami.filter((e) => e.fabbisognoMin > 0), d.fatti, oggi);
    const p = punti({ fatti: d.fatti, sessioni, esami, bonusInsieme });
    const t = traguardi({ fatti: d.fatti, sessioni, esami });
    const perEsame = new Map(esami.map((e) => [e.id, { ...timbri(e), livello: livelloPreparazione(e), fattiMin: e.fattiMin }]));
    return {
      attivo: d.imp.gamification !== false,
      punti: p, livello: livelloStudente(p.totale),
      costanza: costanza(giorniConStudio(d.fatti, sessioni), oggi),
      giorni: giorniConStudio(d.fatti, sessioni),
      traguardi: t, perEsame,
      // per la festa: cosa è stato raggiunto finora
      stato: {
        timbri: Object.fromEntries([...perEsame].map(([id, x]) => [id, x.quanti])),
        sigilli: [...perEsame].filter(([, x]) => x.sigillo).map(([id]) => id),
        traguardi: t.filter((x) => x.ottenuto).map((x) => x.id),
      },
    };
  }, [d, oggi, sessioni, bonusInsieme]);
}
