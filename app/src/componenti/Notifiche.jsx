// Le notifiche sono parte dell'app: buongiorno con il check-in, inizio del ripasso, in bocca al lupo, esito da segnare,
// richieste di amicizia e inviti nelle stanze. Il foglio si apre a ogni apertura finché non sono attive su questo
// dispositivo e non si chiude da solo: si esce attivandole. Restano due uscite oneste, perché il sistema a volte non
// lo permette: su iPhone e iPad dal browser (servono l'app sulla Home) e con il permesso negato nelle impostazioni.
import { useEffect, useState } from 'react';
import { Foglio } from './Foglio.jsx';
import { Pulsante } from './base.jsx';
import { Icona } from './Icona.jsx';
import { supporto, attive, attiva, permesso } from '../dati/notifiche.js';

const COSA = [
  ['orologio', 'Ogni mattina', 'all’inizio della tua giornata, per impostare l’energia e partire con la prima sessione.'],
  ['calendario', 'Gli esami', 'l’inizio del ripasso finale, l’in bocca al lupo il giorno dell’appello e il promemoria per segnare il voto.'],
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
  return { stato, rileggi: leggi };
}

export function FoglioNotifiche({ stato, onAttivate, onContinua, onIstruzioniHome }) {
  const [inCorso, setInCorso] = useState(false);
  const [errore, setErrore] = useState(null);
  const accendi = async () => {
    setErrore(null); setInCorso(true);
    const r = await attiva();
    setInCorso(false);
    if (r.ok) onAttivate(); else setErrore(r.errore);
  };
  return (
    <Foglio titolo="Attiva le notifiche">
      <p className="text-[0.95rem] text-testo-2">MedlyMate ti accompagna anche quando l’app è chiusa. Ti avvisa solo per queste cose:</p>
      <ul className="m-0 grid list-none gap-3 p-0">
        {COSA.map(([icona, titolo, testo]) => (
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
          <Pulsante variante="testo" onClick={onContinua}>Continua nel browser per ora</Pulsante>
        </div>
      ) : stato === 'negate' ? (
        <div className="grid gap-3">
          <p className="rounded-riga bg-tenue p-3 text-[0.92rem]">Le notifiche sono bloccate per MedlyMate. Riattivale dalle impostazioni del dispositivo (su iPhone: Impostazioni › Notifiche › MedlyMate) e torna qui.</p>
          <Pulsante variante="testo" onClick={onContinua}>Ho capito, continua</Pulsante>
        </div>
      ) : (
        <div className="grid gap-2">
          <Pulsante onClick={accendi} disabled={inCorso} className="w-full"><Icona nome="campana" size={18} />{inCorso ? 'Un attimo…' : 'Attiva le notifiche'}</Pulsante>
          {errore && <p role="alert" className="text-dettaglio font-semibold text-recupero">{errore}</p>}
        </div>
      )}
    </Foglio>
  );
}
