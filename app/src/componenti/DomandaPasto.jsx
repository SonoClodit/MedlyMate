// "Hai pranzato?" / "Hai cenato?": si chiede una volta, quando lo studente sta per avviare Focus e il pasto previsto
// è già passato senza che ne risulti uno (src/core/abitudini.js: domandaPasto). Sì = si conferma o si correggono gli
// orari e si registra il pasto; No = nessun pasto registrato e la domanda non torna oggi. Chiudere equivale a "Non ora".
// Dopo la risposta (qualunque) parte Focus: `onFine` è chiamato una sola volta.
import { useRef, useState } from 'react';
import { segnaPastoChiesto, segnaPastoSaltato } from '@core/abitudini.js';
import { modificaGiorno } from '@core/giorno.js';
import { Pulsante } from './base.jsx';
import { Foglio } from './Foglio.jsx';
import { FormPasto } from './Pasto.jsx';
import { orario } from '@core/testi.js';
import { CHIAVI, leggi, scrivi } from '../dati/archivio.js';

const VERBO = { pranzo: 'Hai pranzato?', cena: 'Hai cenato?' };

// `saltato` = risposta «No»; «Non ora» e chiudere il foglio segnano solo la domanda già fatta oggi.
function segnaChiesto(oggi, fascia, saltato) {
  const imp = leggi(CHIAVI.impostazioni, {});
  scrivi(CHIAVI.impostazioni, { ...imp, perGiorno: modificaGiorno(imp.perGiorno ?? {}, oggi, (g) => (saltato ? segnaPastoSaltato(g, fascia) : segnaPastoChiesto(g, fascia))) });
}

export function DomandaPasto({ domanda, oggi, onFine }) {
  const [passo, setPasso] = useState('chiedi'); // chiedi | orari
  const finito = useRef(false);
  const fine = (saltato = false) => {
    if (finito.current) return;
    finito.current = true;
    segnaChiesto(oggi, domanda.fascia, saltato === true); // già risposto o rimandato: oggi non si richiede
    onFine();
  };
  const titolo = VERBO[domanda.fascia];
  return (
    <Foglio titolo={titolo} onChiudi={() => fine()}>
      {passo === 'chiedi' ? (
        <>
          <p className="text-[0.95rem] text-testo-2">Serve a organizzare meglio la giornata. Ti chiedo solo questo, poi parte Focus.</p>
          <div className="grid grid-cols-2 gap-3">
            <Pulsante onClick={() => setPasso('orari')}>Sì</Pulsante>
            <Pulsante variante="secondario" onClick={() => fine(true)}>No</Pulsante>
          </div>
          <div><Pulsante variante="testo" className="!px-0" onClick={() => fine()}>Non ora</Pulsante></div>
        </>
      ) : (
        <>
          <p className="text-[0.95rem] text-testo-2">Previsto alle {orario(domanda.daMin)}. Se è andata diversamente, cambia gli orari.</p>
          <FormPasto fascia={domanda.fascia} data={oggi} oggi={oggi} inizio={domanda} semplice testoAnnulla="Non ora" onFatto={() => fine()} onAnnulla={() => fine()} />
        </>
      )}
    </Foglio>
  );
}
