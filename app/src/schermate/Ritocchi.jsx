// Cambio di materia sulle ore di oggi ("oggi preferisco studiare…", "ho studiato altro"). Ogni modifica
// ricalcola il piano con lo stesso motore.
import { effettoSceltaOggi } from '@core/effettoScelta.js';
import { useState } from 'react';
import { AnimatePresence } from 'motion/react';
import { modificaGiorno, togliScelta, aggiungiScelta, studiatoAltro } from '@core/giorno.js';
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

// Foglio "Cambia materia" su una materia di oggi: `a.blocco` il blocco, `a.minuti` quanto resta (o quanto è stato spuntato).
export function CambiaMateria({ a, d, oggi, onChiudi }) {
  const nome = new Map(d.calcolo.esami.map((e) => [e.id, d.esami.find((r) => r.id === e.id)?.nome ?? e.id]));
  const candidati = d.calcolo.conData.filter((e) => e.data > oggi && e.id !== a.esameId).map((e) => ({ esameId: e.id, nome: nome.get(e.id) }));
  // "Oggi preferisco studiare…" vale per tutto il blocco; "ho studiato altro" per i minuti della materia.
  const minutiBlocco = d.calcolo.piano.blocchi.filter((b) => idBlocco(b) === a.blocco).reduce((t, b) => t + b.minuti, 0) || a.minuti;
  // U-14: prima dice cosa cambia oggi (sostituisce o aggiunge), poi il rischio sugli esami
  const effetto = (esameId) => {
    const dopo = d.calcolo.simula({ esameId, minuti: minutiBlocco });
    const cambio = effettoSceltaOggi({ prima: d.calcolo.piano, dopo, oggi, daEsame: a.esameId, aEsame: esameId });
    const oggiTesto = cambio?.tipo === 'sostituisce' ? `Oggi al posto di ${nome.get(a.esameId) ?? a.esame}`
      : cambio ? `Oggi in più: ${nome.get(a.esameId) ?? a.esame} resta con ${formatoDurata(cambio.daMin)}` : '';
    const rischi = nuoviRischi(d.calcolo.piano, dopo);
    const rischioTesto = !rischi.length ? 'Nessun esame va a rischio'
      : `Attenzione: così ${rischi.map((r) => `${nome.get(r.esameId)} va a rischio di ${formatoDurata(Math.round(r.mancantiMin / 15) * 15 || r.mancantiMin)}`).join(', ')}`;
    return [oggiTesto, rischioTesto].filter(Boolean).join(' · ');
  };
  const Voce = ({ titolo, sotto, onClick }) => (
    <li><button type="button" onClick={onClick} className="grid min-h-14 w-full gap-0.5 rounded-riga px-3 py-2 text-left hover:bg-superficie-2">
      <span className="font-bold">{titolo}</span><span className="text-dettaglio text-testo-3">{sotto}</span>
    </button></li>
  );
  return (
    <Foglio titolo={a.fatto ? 'Ho studiato altro' : 'Cambia materia'} onChiudi={onChiudi}>
      <p className="text-dettaglio text-testo-3">{a.esame} · {a.etichetta} · {formatoDurata(a.minuti)}</p>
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
      {candidati.length > 0 && (
        <section className="grid gap-1">
          <h3 className="font-sans text-[0.95rem] font-bold tracking-normal">{a.fatto ? 'In realtà ho studiato' : 'Ho già studiato altro'}</h3>
          <ul className="m-0 grid list-none p-0">
            {candidati.map((c) => <Voce key={c.esameId} titolo={c.nome} sotto="Conta queste ore per questo esame"
              onClick={() => { scrivi(CHIAVI.fatti, studiatoAltro(leggi(CHIAVI.fatti, {}), { blocco: a.blocco, chiavi: a.fatto ? a.chiavi : [], esameId: c.esameId, minuti: a.minuti, oggi })); onChiudi(); }} />)}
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
