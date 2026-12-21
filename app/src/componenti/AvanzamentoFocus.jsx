// Interruttore dell'avviso di avanzamento di Focus. Vale solo su questo dispositivo (CHIAVI.avanzamento).
import { useState } from 'react';
import { CHIAVI, leggi, scrivi } from '../dati/archivio.js';
import { permesso } from '../dati/notifiche.js';
import { Spunta } from './moduli.jsx';

export function InterruttoreAvanzamento() {
  const [acceso, setAcceso] = useState(() => leggi(CHIAVI.avanzamento, false) === true);
  const [nota, setNota] = useState(null);
  const cambia = async (v) => {
    if (v && permesso() !== 'granted') {
      if (permesso() === 'denied' || permesso() === null) { setNota('Il permesso delle notifiche è bloccato: riattivalo nelle impostazioni del dispositivo.'); return; }
      const esito = await Notification.requestPermission().catch(() => 'denied');
      if (esito !== 'granted') { setNota('Senza permesso l\u2019avviso non può comparire.'); return; }
    }
    setNota(null);
    setAcceso(v);
    scrivi(CHIAVI.avanzamento, v);
  };
  return (
    <div className="grid gap-1">
      <Spunta etichetta="Avanzamento di Focus su questo dispositivo" checked={acceso} onChange={cambia} />
      <span className="text-dettaglio text-testo-3">Mentre studi, il telefono mostra quanto hai studiato. Si aggiorna solo con l’app aperta.</span>
      {nota && <span role="status" className="text-dettaglio text-recupero">{nota}</span>}
    </div>
  );
}
