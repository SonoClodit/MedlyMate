// Salvataggio dello studio autonomo a prova di doppio invio (D1).
// Un controllore vive quanto il foglio aperto: ogni operazione ha un id che resta lo stesso nei tentativi
// ripetuti. Mentre un salvataggio è in corso gli altri invii sono rifiutati. Dopo un salvataggio riuscito lo stesso invio
// (stesso esame, stessi minuti) ripetuto entro FINESTRA_MS è il secondo tocco dello stesso gesto: non registra di nuovo.
// Un invio diverso, o lo stesso dopo la finestra, è una registrazione voluta e riceve un id nuovo.
import { registraStudioAutonomo } from './giorno.js';

export const FINESTRA_MS = 2000;
let contatore = 0;
export function nuovoIdOperazione() {
  contatore += 1;
  return `${Date.now().toString(36)}-${contatore.toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function creaSalvataggioAutonomo({ leggi, scrivi, nuovoId = nuovoIdOperazione, adesso = Date.now }) {
  let id = nuovoId();
  let inCorso = false;
  let ultimo = null;                                    // { firma, quando } dell'ultimo salvataggio riuscito
  return {
    idCorrente: () => id,
    inCorso: () => inCorso,
    // → { stato: 'ok' | 'in-corso' | 'non-valido' | 'errore', errore? }
    async salva({ esameId, minuti, oggi }) {
      if (inCorso) return { stato: 'in-corso' };
      const firma = `${esameId}|${minuti}|${oggi}`;
      if (ultimo && ultimo.firma === firma && adesso() - ultimo.quando < FINESTRA_MS) return { stato: 'gia' };
      inCorso = true;                                   // sincrono: prima di qualunque attesa
      try {
        const r = registraStudioAutonomo(leggi(), { esameId, minuti, oggi, id });
        if (r.errore) return { stato: 'non-valido', errore: r.errore };
        if (!r.gia) await scrivi(r.fatti);
        ultimo = { firma, quando: adesso() };
        id = nuovoId();                                 // la prossima registrazione voluta è distinta
        return { stato: 'ok' };
      } catch (e) {
        return { stato: 'errore', errore: 'Non sono riuscito a salvare: riprova' };   // l'id resta lo stesso
      } finally {
        inCorso = false;
      }
    },
  };
}
