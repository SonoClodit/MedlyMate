// Programma dell'esame (pagina Esami): argomenti incollati dallo studente, uno per riga, con lo stato.
// Un tocco sull'argomento: da studiare → studiato → ripassato → da studiare.
import { useState } from 'react';
import { impostaArgomenti, argomentiDi, segnaArgomento, avanzamento } from '@core/argomenti.js';
import { CHIAVI, leggi, scrivi } from '../dati/archivio.js';
import { Pulsante } from './base.jsx';
import { Icona } from './Icona.jsx';

const PROSSIMO = { null: 'studiato', studiato: 'ripassato', ripassato: null };
const TESTO_STATO = { null: 'da studiare', studiato: 'studiato', ripassato: 'ripassato' };

export function Programma({ chiave, esame }) {
  const lista = argomentiDi(leggi(CHIAVI.impostazioni, {}), chiave, esame);
  const [modifica, setModifica] = useState(false);
  const [testo, setTesto] = useState('');
  const [errore, setErrore] = useState(null);
  const a = avanzamento(lista);
  const id = `prog-${esame.replace(/[^a-z0-9]+/gi, '-')}`;
  const apriModifica = () => { setTesto(lista.map((x) => x.titolo).join('\n')); setModifica(true); setErrore(null); };
  const salva = (ev) => {
    ev.preventDefault();
    const r = impostaArgomenti(leggi(CHIAVI.impostazioni, {}), chiave, esame, testo);
    if (r.errore) { setErrore(r.errore); return; }
    scrivi(CHIAVI.impostazioni, r.imp); setModifica(false);
  };
  const cambia = (x) => scrivi(CHIAVI.impostazioni, segnaArgomento(leggi(CHIAVI.impostazioni, {}), chiave, esame, x.id, PROSSIMO[x.stato]));
  const editor = modifica || !lista.length;
  return (
    <details className="group rounded-riga bordo-sottile" open={lista.length > 0 || undefined}>
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-2 px-3 text-[0.9rem] font-semibold text-testo-2">
        {lista.length ? <span>Programma <span className="font-normal text-testo-3 numeri">· {a.studiati} di {a.totale} studiati</span></span> : 'Programma: gli argomenti'}
        <Icona nome="freccia" size={16} className="rotate-90 transition-transform group-open:-rotate-90" />
      </summary>
      <div className="grid gap-3 border-t border-linea p-3">
        {editor ? (
          <form onSubmit={salva} noValidate className="grid gap-2">
            <label htmlFor={id} className="text-[0.9rem] font-semibold text-testo-2">Un argomento per riga</label>
            <p id={`${id}-aiuto`} className="text-dettaglio text-testo-3">Incolla il programma dal sito del corso o dal libro. Il piano resta in ore: gli argomenti ti dicono cosa fare in ogni sessione del turno.</p>
            <textarea id={id} value={testo} onChange={(e) => { setTesto(e.target.value); setErrore(null); }} rows={6} aria-describedby={`${id}-aiuto`}
              placeholder={'Immunità innata\nLinfociti T\nLinfociti B'} className="selezionabile min-h-[140px] rounded-campo bg-superficie p-3 text-[0.95rem] text-testo bordo-sottile outline-none focus:shadow-[inset_0_0_0_2px_var(--grafica)]" />
            {errore && <p role="alert" className="text-dettaglio font-semibold text-recupero">{errore}</p>}
            <div className="flex flex-wrap gap-2">
              <Pulsante type="submit" variante="secondario" className="!h-11" disabled={!testo.trim() && !lista.length}>Salva il programma</Pulsante>
              {lista.length > 0 && <Pulsante variante="testo" className="!h-11" onClick={() => setModifica(false)}>Annulla</Pulsante>}
            </div>
          </form>
        ) : (
          <>
            <div className="grid gap-1.5">
              <div className="flex h-2 overflow-hidden rounded-full bg-traccia" aria-hidden="true">
                <span className="h-full bg-grafica" style={{ width: `${(a.ripassati / a.totale) * 100}%` }} />
                <span className="h-full bg-grafica/55" style={{ width: `${((a.studiati - a.ripassati) / a.totale) * 100}%` }} />
              </div>
              <p className="text-dettaglio font-semibold text-testo-3 numeri">{a.studiati} studiati di {a.totale}{a.ripassati ? `, ${a.ripassati} già ripassati` : ''}. Tocca un argomento per cambiarne lo stato.</p>
            </div>
            <ol className="m-0 grid list-none gap-1 p-0">
              {lista.map((x) => (
                <li key={x.id}>
                  <button type="button" onClick={() => cambia(x)} aria-label={`${x.titolo}: ${TESTO_STATO[x.stato]}. Tocca per segnarlo ${TESTO_STATO[PROSSIMO[x.stato]]}`}
                    className="flex min-h-11 w-full items-center gap-3 rounded-riga px-2 py-1.5 text-left hover:bg-superficie-2">
                    <span aria-hidden="true" className={`grid h-6 w-6 shrink-0 place-items-center rounded-full ${x.stato === 'ripassato' ? 'bg-grafica text-[#fff]' : x.stato === 'studiato' ? 'bg-grafica/25 text-azione shadow-[inset_0_0_0_1.5px_var(--grafica)]' : 'shadow-[inset_0_0_0_1.5px_var(--testo-3)]'}`}>
                      {x.stato && <Icona nome="spunta" size={14} />}
                    </span>
                    <span className={`min-w-0 flex-1 text-[0.92rem] ${x.stato ? 'text-testo-2' : 'text-testo'}`}>{x.titolo}</span>
                    {x.stato && <span className="shrink-0 text-dettaglio font-semibold text-testo-3">{TESTO_STATO[x.stato]}</span>}
                  </button>
                </li>
              ))}
            </ol>
            <div><Pulsante variante="testo" className="!h-11 !px-2" onClick={apriModifica}>Modifica l’elenco</Pulsante></div>
          </>
        )}
      </div>
    </details>
  );
}
