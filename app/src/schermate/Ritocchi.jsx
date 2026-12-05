// Cambio di materia su un blocco di oggi ("oggi preferisco studiare…", "ho studiato altro"). Ogni modifica
// ricalcola il piano con lo stesso motore. I pasti si correggono dal turno (componenti/Pasto.jsx).
import { useState } from 'react';
import { AnimatePresence } from 'motion/react';
import { modificaGiorno, togliScelta, aggiungiScelta, contaPer } from '@core/giorno.js';
import { nuoviRischi } from '@core/stato.js';
import { idBlocco } from '@core/oggi.js';
import { formatoDurata } from '@core/testi.js';
import { Pulsante } from '../componenti/base.jsx';
import { Foglio } from '../componenti/Foglio.jsx';
import { CHIAVI, leggi, scrivi } from '../dati/archivio.js';

function cambiaGiorno(oggi, fn) {
  const imp = leggi(CHIAVI.impostazioni, {});
  scrivi(CHIAVI.impostazioni, { ...imp, perGiorno: modificaGiorno(imp.perGiorno ?? {}, oggi, fn) });
}

// Foglio "Cambia materia" su un blocco di oggi.
export function CambiaMateria({ a, d, oggi, onChiudi }) {
  const nome = new Map(d.calcolo.esami.map((e) => [e.id, d.esami.find((r) => r.id === e.id)?.nome ?? e.id]));
  const candidati = d.calcolo.conData.filter((e) => e.data > oggi && e.id !== a.esameId).map((e) => ({ esameId: e.id, nome: nome.get(e.id) }));
  // "Oggi preferisco studiare…" vale per tutto il blocco; "ho studiato altro" per questa sessione.
  const minutiBlocco = d.calcolo.piano.blocchi.filter((b) => idBlocco(b) === (a.blocco ?? a.id)).reduce((t, b) => t + b.minuti, 0) || a.minuti;
  const effetto = (esameId) => {
    const rischi = nuoviRischi(d.calcolo.piano, d.calcolo.simula({ esameId, minuti: minutiBlocco }));
    if (!rischi.length) return 'Nessun esame va a rischio';
    return `Attenzione: così ${rischi.map((r) => `${nome.get(r.esameId)} va a rischio di ${formatoDurata(Math.round(r.mancantiMin / 15) * 15 || r.mancantiMin)}`).join(', ')}`;
  };
  const contato = d.fatti[a.id]?.esameId && d.fatti[a.id].esameId !== a.esameId ? nome.get(d.fatti[a.id].esameId) : null;
  const studiato = a.fatto ? [{ esameId: a.esameId, nome: a.esame }, ...candidati] : candidati;
  const Voce = ({ titolo, sotto, onClick }) => (
    <li><button type="button" onClick={onClick} className="grid min-h-14 w-full gap-0.5 rounded-2xl px-3 py-2 text-left hover:bg-superficie-2">
      <span className="font-bold">{titolo}</span><span className="text-dettaglio text-testo-3">{sotto}</span>
    </button></li>
  );
  return (
    <Foglio titolo={a.fatto ? (contato ? `Contato per ${contato}` : 'Ho studiato altro') : 'Cambia materia'} onChiudi={onChiudi}>
      <p className="text-dettaglio text-testo-3">{a.esame} · {a.etichetta} · {formatoDurata(a.minuti)} in questa sessione{minutiBlocco > a.minuti ? `, ${formatoDurata(minutiBlocco)} oggi in tutto` : ''}</p>
      {a.tipo === 'scelto' && !a.fatto && (
        <Pulsante variante="secondario" onClick={() => { cambiaGiorno(oggi, (g) => togliScelta(g, a.esameId)); onChiudi(); }}>Annulla la scelta</Pulsante>
      )}
      {!a.fatto && candidati.length > 0 && (
        <section className="grid gap-1">
          <h3 className="font-sans text-[0.95rem] font-bold tracking-normal">Oggi preferisco studiare</h3>
          <ul className="m-0 grid list-none p-0">
            {candidati.map((c) => <Voce key={c.esameId} titolo={c.nome} sotto={effetto(c.esameId)} onClick={() => { cambiaGiorno(oggi, (g) => aggiungiScelta(g, c.esameId, minutiBlocco)); onChiudi(); }} />)}
          </ul>
        </section>
      )}
      {studiato.length > 0 && (
        <section className="grid gap-1">
          <h3 className="font-sans text-[0.95rem] font-bold tracking-normal">{a.fatto ? 'In realtà ho studiato' : 'Ho già studiato altro'}</h3>
          <ul className="m-0 grid list-none p-0">
            {studiato.map((c) => <Voce key={c.esameId} titolo={c.nome} sotto={a.fatto ? 'Conta queste ore per questo esame' : 'Segna come fatto e conta le ore per questo esame'}
              onClick={() => { scrivi(CHIAVI.fatti, contaPer(leggi(CHIAVI.fatti, {}), a.id, c.esameId, d.fatti[a.id]?.minuti ?? a.minuti, oggi)); onChiudi(); }} />)}
          </ul>
        </section>
      )}
      {!candidati.length && <p className="text-[0.92rem] text-testo-2">Non ci sono altri esami in programma tra cui scegliere.</p>}
    </Foglio>
  );
}

export function useCambiaMateria() {
  const [blocco, setBlocco] = useState(null);
  const foglio = (d, oggi) => (
    <AnimatePresence>{blocco && <CambiaMateria key={blocco.id} a={blocco} d={d} oggi={oggi} onChiudi={() => setBlocco(null)} />}</AnimatePresence>
  );
  return { apri: setBlocco, foglio };
}
