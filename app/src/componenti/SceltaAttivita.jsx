// Attività a scelta del piano: lo studente segna quelle che farà (anche di un altro corso). Le segnate sono esami
// del piano come gli altri: appelli, ore e Focus (src/core/attivitaScelta.js).
import { nomeAnno } from '@core/testi.js';
import { elencoAttivita, sceltaAttivita } from '@core/attivitaScelta.js';
import { CHIAVI, leggi, scrivi } from '../dati/archivio.js';
import { Spunta } from './moduli.jsx';

const NOME_CORSO = { medicina: 'Medicina', odontoiatria: 'Odontoiatria' };

export function SceltaAttivita({ imp }) {
  const scelte = imp.attivitaScelte ?? [];
  const gruppi = [...elencoAttivita().reduce((m, v) => {
    const k = `${v.corso}|${v.anno}`;
    if (!m.has(k)) m.set(k, { corso: v.corso, anno: v.anno, voci: [] });
    m.get(k).voci.push(v);
    return m;
  }, new Map()).values()];

  const cambia = (codice, attiva) => {
    const salvate = leggi(CHIAVI.impostazioni, {});
    scrivi(CHIAVI.impostazioni, { ...salvate, attivitaScelte: sceltaAttivita(salvate.attivitaScelte ?? [], codice, imp.anno, attiva) });
  };

  return (
    <section aria-labelledby="titolo-attivita-scelta" className="grid w-full gap-4 rounded-scheda bg-superficie p-5">
      <div className="grid gap-1">
        <h2 id="titolo-attivita-scelta" className="text-sezione font-[650]">Attività a scelta</h2>
        <p className="m-0 text-dettaglio text-testo-3">Segna quelle che farai, anche di un altro corso. Entrano nel piano come gli altri esami: appelli e ore di studio.</p>
      </div>
      {gruppi.map((g) => (
        <div key={`${g.corso}|${g.anno}`} className="grid gap-1">
          <h3 className="m-0 text-dettaglio font-semibold text-testo-2">{NOME_CORSO[g.corso]} · {nomeAnno(g.anno)}</h3>
          {g.voci.map((v) => (
            <Spunta key={v.codice} etichetta={`${v.nome} · ${v.cfu} CFU`}
              checked={scelte.some((s) => s.codice === v.codice)}
              onChange={(attiva) => cambia(v.codice, attiva)} />
          ))}
        </div>
      ))}
    </section>
  );
}
