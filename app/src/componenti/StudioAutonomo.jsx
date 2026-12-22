// "Ho studiato fuori da Focus": minuti su un esame.
// Riduce il carico residuo ma non dà MedlyPoints (i punti vengono solo dal tempo effettivo in Focus).
import { useRef, useState } from 'react';
import { registraStudioAutonomo, togliStudioAutonomo } from '@core/giorno.js';
import { creaSalvataggioAutonomo } from '@core/salvataggioautonomo.js';
import { formatoDurata, nomeLeggibile } from '@core/testi.js';
import { Pulsante } from './base.jsx';
import { Campo, Scelta, Esito } from './moduli.jsx';
import { Foglio } from './Foglio.jsx';
import { CHIAVI, leggi, scrivi } from '../dati/archivio.js';

export function FoglioStudioAutonomo({ d, oggi, onChiudi }) {
  const esami = d.calcolo.conData.filter((e) => e.data > oggi);
  const [esameId, setEsameId] = useState(esami[0]?.id ?? '');
  const [min, setMin] = useState('60');
  const [esito, setEsito] = useState(null);
  const salvataggio = useRef(null);
  salvataggio.current ??= creaSalvataggioAutonomo({ leggi: () => leggi(CHIAVI.fatti, {}), scrivi: (f) => { if (!scrivi(CHIAVI.fatti, f, { annullaSeFallisce: true })) throw new Error('salvataggio'); } });
  const [salvando, setSalvando] = useState(false);
  const registrati = Object.entries(d.fatti).filter(([id, f]) => f.autonomo && f.data === oggi);

  const salva = async (e) => {
    e.preventDefault();
    setSalvando(true);
    const r = await salvataggio.current.salva({ esameId, minuti: Number(min), oggi });
    setSalvando(false);
    if (r.stato === 'in-corso' || r.stato === 'gia') return;
    if (r.stato !== 'ok') { setEsito({ errore: r.errore }); return; }
    setEsito({ ok: `${formatoDurata(Number(min))} registrati: il piano si ricalcola` });
  };

  return (
    <Foglio titolo="Ho studiato fuori da Focus" onChiudi={onChiudi}>
      <p className="text-dettaglio text-testo-3">Riduce lo studio che resta da fare, ma non dà MedlyPoints: quelli arrivano solo dal tempo in Focus.</p>
      {!esami.length ? <p className="text-[0.92rem] text-testo-2">Scegli prima un appello in Piano › Esami.</p> : (
        <form onSubmit={salva} noValidate className="grid gap-3">
          <Scelta etichetta="Esame" valore={esameId} onCambia={setEsameId} opzioni={esami.map((e) => ({ valore: e.id, testo: nomeLeggibile(e.nome) }))} />
          <Campo etichetta="Minuti studiati" type="number" inputMode="numeric" min={5} step={5} value={min} onChange={(e) => setMin(e.target.value)} />
          <Esito esito={esito} />
          <Pulsante type="submit" disabled={salvando}>Registra</Pulsante>
        </form>
      )}
      {registrati.length > 0 && (
        <section className="grid gap-1" aria-label="Registrati oggi">
          <h3 className="font-sans text-[0.95rem] font-bold tracking-normal">Registrati oggi</h3>
          <ul className="m-0 grid list-none divide-y divide-linea p-0">
            {registrati.map(([id, f]) => (
              <li key={id} className="flex items-center justify-between gap-3 py-1.5">
                <span><b>{nomeLeggibile(d.calcolo.esami.find((e) => e.id === f.esameId)?.nome ?? f.esameId)}</b> <span className="text-testo-2 numeri">{formatoDurata(f.minuti)}</span></span>
                <Pulsante variante="testo" className="!h-11" aria-label={`Togli ${formatoDurata(f.minuti)} registrati`} onClick={() => scrivi(CHIAVI.fatti, togliStudioAutonomo(leggi(CHIAVI.fatti, {}), id))}>Togli</Pulsante>
              </li>
            ))}
          </ul>
        </section>
      )}
    </Foglio>
  );
}
