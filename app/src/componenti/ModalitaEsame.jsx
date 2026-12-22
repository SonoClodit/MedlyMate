// Modalità esame: conto alla rovescia nei giorni di ripasso prima di un appello (per CFU, src/core/modalitaesame.js).
import { modalitaEsame } from '@core/modalitaesame.js';
import { formatoDurata, nomeLeggibile, dataLunga } from '@core/testi.js';
import { Anello } from './base.jsx';

const ore = (min) => formatoDurata(Math.round(min / 15) * 15);

export function ModalitaEsame({ d, oggi }) {
  const vicini = modalitaEsame(d.esami.filter((e) => e.stato === 'in-linea' || e.stato === 'a-rischio'), oggi);
  if (!vicini.length) return null;
  const [e, ...altri] = vicini;
  const manca = Math.max(0, (e.fabbisognoMin ?? 0) - (e.fattiMin ?? 0));
  const quando = e.giorni === 1 ? 'domani' : `tra ${e.giorni} giorni`;
  return (
    <section aria-labelledby="titolo-modalita" className="grid gap-3 rounded-scheda bg-superficie p-4 shadow-scheda tablet:p-5">
      <div className="flex items-center gap-4">
        <Anello valore={e.giorni} totale={e.totale} size={76} spessore={8} colore={e.stato === 'a-rischio' ? 'var(--recupero)' : 'var(--grafica)'}
          etichetta={`${e.giorni === 1 ? 'Manca 1 giorno' : `Mancano ${e.giorni} giorni`} all’esame`}>
          <span className="font-display text-[1.7rem] font-semibold numeri">{e.giorni}</span>
          <span className="text-[0.68rem] font-semibold text-testo-3">{e.giorni === 1 ? 'giorno' : 'giorni'}</span>
        </Anello>
        <div className="grid min-w-0 gap-0.5">
          <p className="text-dettaglio font-bold text-azione">Modalità esame</p>
          <h2 id="titolo-modalita" className="text-[1.15rem] font-[650] leading-snug">{nomeLeggibile(e.nome)}</h2>
          <p className="text-dettaglio text-testo-3">Appello {quando === 'domani' ? 'domani' : `il ${dataLunga(e.data)}`} · {manca > 0 ? <>mancano <span className="whitespace-nowrap">{ore(manca)}</span> di studio</> : 'ore di studio coperte'}</p>
        </div>
      </div>
      <p className="text-[0.92rem] text-testo-2">{e.stato === 'a-rischio'
        ? 'Sei in ritardo: in questi giorni chiudi gli argomenti più importanti e ripassa man mano. Tieni l’ultimo giorno solo per il ripasso.'
        : manca > 0 ? 'Chiudi prima lo studio che manca, poi ripassa: nel piano di oggi il ripasso si chiama “Ripasso finale”.'
        : 'Da qui all’esame solo ripasso: niente argomenti nuovi. Ripeti, rifai gli schemi e prova le domande d’esame ad alta voce. Nel piano di oggi lo trovi come “Ripasso finale”.'}</p>
      {altri.length > 0 && (
        <p className="text-dettaglio text-testo-3">Anche {altri.map((x) => `${nomeLeggibile(x.nome)} ${x.giorni === 1 ? 'domani' : `tra ${x.giorni} giorni`}`).join(', ')}.</p>
      )}
    </section>
  );
}
