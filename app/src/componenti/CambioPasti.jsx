// Cambio grande dell'orario di un pasto: lo studente pranza (o cena) sistematicamente lontano dall'orario previsto.
// Non si sposta da solo (src/core/abitudini.js: cambioDrastico). Sì = l'orario reale diventa quello abituale;
// Altro orario = lo studente ne sceglie uno; No = l'orario previsto resta e la domanda non torna.
import { useState } from 'react';
import { Foglio } from './Foglio.jsx';
import { Pulsante } from './base.jsx';

const NOME = { pranzo: 'pranzo', cena: 'cena' };
const ora = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const daStringa = (s) => { const [a, b] = s.split(':').map(Number); return a * 60 + b; };

export function FoglioCambioPasti({ fascia, cambio, onSi, onAltro, onNo, onChiudi }) {
  const [altro, setAltro] = useState(false);
  const [valore, setValore] = useState(ora(cambio.daMin));
  const prevista = cambio.daMin - cambio.di;
  const durata = cambio.aMin - cambio.daMin;
  return (
    <Foglio titolo={`Cambiare l’orario del ${NOME[fascia]}?`} onChiudi={onChiudi}>
      <p className="text-[0.95rem] text-testo-2">
        Nei giorni precedenti hai {NOME[fascia] === 'cena' ? 'cenato' : 'pranzato'} di solito alle {ora(cambio.daMin)}, invece nel piano avevi {ora(prevista)}. Vuoi cambiare?
      </p>
      {altro ? (
        <form className="mt-4 grid gap-3" onSubmit={(e) => { e.preventDefault(); onAltro(daStringa(valore), durata); }}>
          <label className="grid gap-1.5 text-[0.88rem] font-semibold text-testo">
            Nuovo orario del {NOME[fascia]}
            <input type="time" value={valore} onChange={(e) => setValore(e.target.value)} className="campo h-11 px-3 numeri" required />
          </label>
          <div className="flex gap-2">
            <Pulsante type="submit">Salva orario</Pulsante>
            <Pulsante variante="secondario" onClick={() => setAltro(false)}>Indietro</Pulsante>
          </div>
        </form>
      ) : (
        <div className="mt-4 flex flex-wrap gap-2">
          <Pulsante onClick={onSi}>Sì, cambia</Pulsante>
          <Pulsante variante="secondario" onClick={() => setAltro(true)}>Altro orario</Pulsante>
          <Pulsante variante="testo" onClick={onNo}>No</Pulsante>
        </div>
      )}
    </Foglio>
  );
}
