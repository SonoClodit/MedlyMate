// "Quante ore servono": la stima del Maximum Preparation Engine (src/core/mpe) dentro ogni esame della pagina Esami.
// Ore consigliate per una preparazione eccellente, già studiate e rimanenti, intervallo, affidabilità, perché e come
// dividere le ore tra le attività. Si apre a richiesta: la scheda dell'esame resta corta.
import { formatoDurata } from '@core/testi.js';
import { oreRimanenti } from '@core/mpe/index.js';
import { Icona } from './Icona.jsx';

const h = (ore) => formatoDurata(Math.max(0, Math.round(ore * 2) / 2) * 60);
const LIVELLI = { bassa: 1, limitata: 2, discreta: 3, buona: 4 };
const FRASE = {
  buona: 'molte risposte, con ore contate',
  discreta: 'abbastanza risposte, ma ore stimate a memoria',
  limitata: 'poche risposte, o da un altro corso',
  bassa: 'nessuna risposta su questo esame: stima dai CFU e dalle pagine',
};

function Affidabilita({ livello }) {
  const n = LIVELLI[livello] ?? 1;
  return (
    <span className="inline-flex items-center gap-2">
      <span className="flex gap-0.5" aria-hidden="true">
        {[1, 2, 3, 4].map((i) => <span key={i} className={`h-2.5 w-4 rounded-full ${i <= n ? 'bg-grafica' : 'bg-traccia'}`} />)}
      </span>
      <span><b className="text-testo">Affidabilità {livello}</b>: {FRASE[livello]}</span>
    </span>
  );
}

export function StimaOre({ stima, studiateMin = 0, fabbisognoMin = null, pagine = 0 }) {
  if (!stima) return null;
  const studiate = studiateMin / 60;
  // il residuo del piano tiene conto anche delle pagine già lette
  const restano = oreRimanenti((fabbisognoMin ?? stima.ore.consigliate * 60) / 60, studiate);
  return (
    <details className="group rounded-riga bordo-sottile">
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-2 px-3 text-[0.9rem] font-semibold text-testo-2">
        <span>Quante ore servono <span className="font-normal text-testo-3">· affidabilità {stima.affidabilita}</span></span>
        <Icona nome="freccia" size={16} className="rotate-90 transition-transform group-open:-rotate-90" />
      </summary>
      <div className="grid gap-3 border-t border-linea p-3">
        {pagine > 0 && (
          <p className="text-dettaglio font-semibold text-testo-2 numeri">
            Con {pagine} pagine: {h(stima.ore.consigliate)}{stima.fattorePagine ? ` (senza il numero di pagine: ${h(stima.oreSenzaPagine)})` : ' (la stima non cambia)'}.
          </p>
        )}
        <dl className="grid grid-cols-3 gap-2 text-center">
          {[['Consigliate', stima.ore.consigliate], ['Già studiate', studiate], [restano > 0 ? 'Rimangono' : 'Fatte tutte', restano]].map(([t, v]) => (
            <div key={t} className="grid gap-0.5 rounded-riga bg-superficie-2 px-1 py-2">
              <dt className="text-[0.78rem] font-semibold text-testo-3">{t}</dt>
              <dd className="font-display text-[1.25rem] font-semibold numeri">{h(v)}</dd>
            </div>
          ))}
        </dl>
        {restano === 0 && <p className="text-dettaglio text-testo-2">Hai raggiunto le ore consigliate: ora conta coprire tutto il programma e ripassarlo, non aggiungere ore.</p>}
        <p className="text-[0.9rem] text-testo-2">
          {stima.fonte === 'piano' ? 'Potrebbero servirne' : 'Di solito'} tra <b className="numeri text-testo">{h(stima.ore.basso)}</b> e <b className="numeri text-testo">{h(stima.ore.alto)}</b>
          {stima.fonte === 'piano' ? '.' : <>; metà degli studenti ne usa almeno <b className="numeri text-testo">{h(stima.ore.tipiche)}</b>.</>}{' '}
          Le consigliate puntano a una preparazione eccellente: non garantiscono un voto, decidi tu quanto investire.
        </p>
        <p className="text-dettaglio text-testo-2"><Affidabilita livello={stima.affidabilita} /></p>
        <p className="text-dettaglio text-testo-3">{stima.motivazione}</p>
        {stima.fattore !== 1 && (
          <p className="text-dettaglio text-testo-2">Il tuo profilo: dai tuoi esami già dati, le ore sono {stima.fattore > 1 ? 'aumentate' : 'ridotte'} del {Math.round(Math.abs(stima.fattore - 1) * 100)}%.</p>
        )}
        <section aria-label="Come dividere le ore" className="grid gap-1.5">
          <h4 className="font-sans text-[0.9rem] font-bold tracking-normal">Come dividere le ore</h4>
          <ul className="m-0 grid list-none gap-1.5 p-0">
            {stima.attivita.map((a) => (
              <li key={a.id} className="grid gap-1">
                <span className="flex items-baseline justify-between gap-2 text-dettaglio"><span className="text-testo-2">{a.nome}</span><b className="shrink-0 font-semibold numeri">{h((stima.ore.consigliate * a.quota) / 100)}</b></span>
                <span className="block h-1.5 overflow-hidden rounded-full bg-traccia" aria-hidden="true"><span className="block h-full rounded-full bg-grafica" style={{ width: `${a.quota}%` }} /></span>
              </li>
            ))}
          </ul>
          {!stima.modalita && <p className="text-dettaglio text-testo-3">La scheda UniTS non indica ancora la modalità d’esame: divisione generale.</p>}
        </section>
        <p className="text-[0.75rem] text-testo-3">Modello {stima.versione}. Fonti: questionario anonimo sul 1° anno di Medicina, piano di studi e schede ufficiali UniTS.</p>
      </div>
    </details>
  );
}
