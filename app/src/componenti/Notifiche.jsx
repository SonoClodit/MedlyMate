// Le notifiche sono parte dell'app: buongiorno con il check-in, inizio del ripasso, in bocca al lupo, esito da segnare,
// richieste di amicizia e inviti nelle stanze. Il foglio si apre quando c'è un appello scelto e non sono attive su
// questo dispositivo; non si chiude con Esc o un tocco fuori, ma "Non ora" lo rimanda di 3 giorni la prima volta e di 7
// poi (regole in src/core/richiestaNotifiche.js). Sempre disponibile anche da Profilo › Notifiche.
import { useEffect, useState } from 'react';
import { Foglio } from './Foglio.jsx';
import { Pulsante } from './base.jsx';
import { Icona } from './Icona.jsx';
import { supporto, attive, attiva, permesso } from '../dati/notifiche.js';

// Senza un appello scelto la riga "Gli esami" non promette l'in bocca al lupo né il ripasso finale (C-01)
const COSA = (conAppelli) => [
  ['orologio', 'Ogni mattina', 'all’inizio della tua giornata, per impostare l’energia e vedere quante ore studiare oggi.'],
  ['calendario', 'Gli esami', conAppelli ? 'l’inizio del ripasso finale, l’in bocca al lupo il giorno dell’appello e il promemoria per segnare il voto.' : 'appena scegli un appello: il ripasso finale, l’in bocca al lupo il giorno dell’esame e il promemoria per segnare il voto.'],
  ['amici', 'Gli amici', 'richieste di amicizia e inviti a studiare insieme in una stanza.'],
];

// stato: 'attive' | 'da-attivare' | 'aggiungi-home' | 'negate' | 'non-supportate' | null (ancora da leggere)
export function useStatoNotifiche() {
  const [stato, setStato] = useState(null);
  const leggi = async () => {
    const s = supporto();
    if (s === 'no') return setStato('non-supportate');
    if (s === 'aggiungi-home') return setStato('aggiungi-home');
    if (await attive()) return setStato('attive');
    return setStato(permesso() === 'denied' ? 'negate' : 'da-attivare');
  };
  useEffect(() => {
    leggi();
    const torna = () => { if (document.visibilityState === 'visible') leggi(); };
    document.addEventListener('visibilitychange', torna);
    return () => document.removeEventListener('visibilitychange', torna);
  }, []);
  // Appena il permesso è concesso il foglio si chiude: la sottoscrizione push si completa in background.
  return { stato, rileggi: leggi, segnaAttive: () => setStato('attive') };
}

export function FoglioNotifiche({ stato, onAttivate, onNonOra, onSenza, onIstruzioniHome, conAppelli = true }) {
  const [inCorso, setInCorso] = useState(false);
  const [errore, setErrore] = useState(null);
  const [fatto, setFatto] = useState(null); // { pronto } appena il permesso è concesso: il foglio lo conferma prima di chiudersi
  const accendi = async () => {
    setErrore(null); setInCorso(true);
    const r = await attiva();
    setInCorso(false);
    if (r.ok) setFatto({ pronto: r.pronto }); else setErrore(r.errore);
  };
  useEffect(() => {
    if (!fatto) return undefined;
    const t = setTimeout(() => onAttivate(fatto.pronto), 1100);
    return () => clearTimeout(t);
  }, [fatto]); // eslint-disable-line react-hooks/exhaustive-deps
  if (fatto) return (
    <Foglio titolo="Notifiche attive">
      <p role="status" className="m-0 flex items-center gap-2 rounded-riga bg-tenue p-3 text-[0.95rem] font-semibold text-grafica"><Icona nome="spunta" size={18} />Notifiche attive su questo dispositivo</p>
    </Foglio>
  );
  return (
    <Foglio titolo="Attiva le notifiche">
      <p className="text-[0.95rem] text-testo-2">Ti avviso solo per queste cose, e le scegli tu: puoi spegnerne qualcuna quando vuoi da Profilo › Notifiche. Se preferisci, MedlyMate funziona anche senza.</p>
      <ul className="m-0 grid list-none gap-3 p-0">
        {COSA(conAppelli).map(([icona, titolo, testo]) => (
          <li key={titolo} className="flex gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-tenue text-azione" aria-hidden="true"><Icona nome={icona} size={20} /></span>
            <p className="text-[0.92rem]"><b>{titolo}</b>: {testo}</p>
          </li>
        ))}
      </ul>
      {stato === 'aggiungi-home' ? (
        <div className="grid gap-3">
          <p className="rounded-riga bg-tenue p-3 text-[0.92rem]">Su iPhone e iPad le notifiche arrivano solo con MedlyMate aggiunta alla schermata Home. Aggiungila, aprila dall’icona e attivale da lì.</p>
          <Pulsante onClick={onIstruzioniHome}><Icona nome="aggiungiHome" size={18} />Come aggiungerla alla Home</Pulsante>
          <Pulsante variante="testo" onClick={onNonOra}>Non ora</Pulsante>
          <Pulsante variante="testo" onClick={onSenza}>Continua senza notifiche</Pulsante>
        </div>
      ) : stato === 'negate' ? (
        <div className="grid gap-3">
          <p className="rounded-riga bg-tenue p-3 text-[0.92rem]">Le notifiche sono bloccate per MedlyMate. Riattivale dalle impostazioni del dispositivo (su iPhone: Impostazioni › Notifiche › MedlyMate) e torna qui.</p>
          <Pulsante variante="testo" onClick={onNonOra}>Non ora</Pulsante>
          <Pulsante variante="testo" onClick={onSenza}>Continua senza notifiche</Pulsante>
        </div>
      ) : (
        <div className="grid gap-2">
          <Pulsante onClick={accendi} disabled={inCorso} className="w-full"><Icona nome="campana" size={18} />{inCorso ? 'Un attimo…' : 'Attiva le notifiche'}</Pulsante>
          {errore && <p role="alert" className="text-dettaglio font-semibold text-recupero">{errore}</p>}
          <Pulsante variante="testo" onClick={onNonOra}>Non ora</Pulsante>
          <Pulsante variante="testo" onClick={onSenza}>Continua senza notifiche</Pulsante>
        </div>
      )}
    </Foglio>
  );
}
