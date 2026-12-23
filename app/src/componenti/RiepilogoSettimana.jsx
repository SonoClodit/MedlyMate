// Riepilogo della settimana: si apre da solo una volta (domenica dalle 17, oppure lunedì o martedì per la settimana
// appena finita) e si riapre da Piano › Andamento. Racconta, non giudica: una settimana vuota è "di pausa".
import { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { riepilogoSettimana, prossimiAppelli, settimanaDaRiepilogare } from '@core/riepilogo.js';
import { lunediDi } from '@core/statistiche.js';
import { eRichiamo } from '@core/richiamo.js';
import { addDays, daysBetween } from '@core/dates.js';
import { formatoDurata, nomeLeggibile, dataLunga, giornoSettimana } from '@core/testi.js';
import { curvaUscita } from '@sistema/movimento.js';
import { CHIAVI, leggi } from '../dati/archivio.js';
import { Foglio } from './Foglio.jsx';
import { Pulsante, Sigillo } from './base.jsx';
import { Moneta } from './Moneta.jsx';

const CHIAVE = 'medlymate.riepilogo'; // ultimo lunedì già riepilogato su questo dispositivo
const ore = (min) => (min === 0 ? '0 min' : formatoDurata(Math.round(min / 5) * 5));
const quando = (n) => (n === 0 ? 'oggi' : n === 1 ? 'domani' : `tra ${n} giorni`);

export function riepilogoDaAprire({ oggi, oraMin, configurato }) {
  if (!configurato) return null;
  const dal = settimanaDaRiepilogare(oggi, oraMin);
  if (!dal) return null;
  try { if (localStorage.getItem(CHIAVE) === dal) return null; } catch { return null; }
  const r = riepilogoSettimana({ fatti: leggi(CHIAVI.fatti, {}), sessioni: leggi(CHIAVI.sessioni, []), dal, imp: leggi(CHIAVI.impostazioni, {}) });
  return r.minuti > 0 || r.superati.length ? dal : null; // niente foglio automatico per una settimana senza nulla
}
export const segnaVisto = (dal) => { try { localStorage.setItem(CHIAVE, dal); } catch { /* solo per questa visita */ } };

// la settimana da mostrare a mano: quella in corso dalla domenica sera, altrimenti l'ultima finita
export const settimanaPerAndamento = (oggi, oraMin) => settimanaDaRiepilogare(oggi, oraMin) ?? lunediDi(addDays(oggi, -7));

function Giorni({ r }) {
  const ridotto = useReducedMotion();
  const giorni = Array.from({ length: 7 }, (_, i) => addDays(r.dal, i));
  const mappa = new Map();
  for (const [id, f] of Object.entries(leggi(CHIAVI.fatti, {}))) {
    if (f?.manuale || id.startsWith('manuale|') || eRichiamo(id, f) || !(f?.minuti > 0) || f.data < r.dal || f.data > r.al) continue;
    mappa.set(f.data, (mappa.get(f.data) ?? 0) + f.minuti);
  }
  const max = Math.max(60, ...mappa.values());
  return (
    <div className="grid gap-1" role="list" aria-label="Studio giorno per giorno">
      <div className="flex h-[88px] items-end gap-[2px] border-b border-linea">
        {giorni.map((d, i) => {
          const min = mappa.get(d) ?? 0;
          const top = r.migliore?.data === d;
          return (
            <div key={d} role="listitem" aria-label={`${giornoSettimana(d)}: ${ore(min)}`} className="flex h-full flex-1 items-end justify-center px-[3px]">
              <motion.span className={`block w-full max-w-[34px] rounded-t-[4px] ${top ? 'bg-grafica' : 'bg-grafica/60'}`}
                style={{ height: `${min ? Math.max(4, (min / max) * 100) : 0}%`, transformOrigin: 'bottom' }}
                initial={ridotto ? false : { scaleY: 0 }} animate={{ scaleY: 1 }} transition={{ duration: 0.6, ease: curvaUscita, delay: ridotto ? 0 : 0.15 + i * 0.05 }} />
            </div>
          );
        })}
      </div>
      <div className="flex gap-[2px] text-center text-[0.75rem] text-testo-3" aria-hidden="true">
        {giorni.map((d) => <span key={d} className={`flex-1 ${r.migliore?.data === d ? 'font-bold text-testo' : ''}`}>{giornoSettimana(d).slice(0, 3)}</span>)}
      </div>
    </div>
  );
}

export function FoglioRiepilogo({ dal, d, oggi, gioco, onChiudi }) {
  useEffect(() => { segnaVisto(dal); }, [dal]);
  const [r] = useState(() => riepilogoSettimana({ fatti: leggi(CHIAVI.fatti, {}), sessioni: leggi(CHIAVI.sessioni, []), dal, imp: leggi(CHIAVI.impostazioni, {}) }));
  const nomeDi = (id) => nomeLeggibile(d.calcolo.esami.find((e) => e.id === id)?.nome ?? id.split(' › ')[0]);
  const prossimi = prossimiAppelli(d.calcolo.esami, r.al < oggi ? addDays(oggi, -1) : r.al).filter((e) => e.data >= oggi).slice(0, 3);
  const finita = r.al < oggi;
  const inPiano = /^#(planner|piano)/.test(location.hash); // già nel Piano «Vai al piano» non serve
  const diff = r.minuti - r.prima;
  const titolo = `Dal ${r.dal.slice(5, 7) === r.al.slice(5, 7) ? Number(r.dal.slice(8)) : dataLunga(r.dal)} al ${dataLunga(r.al)}`;
  return (
    <Foglio titolo={finita ? 'La settimana scorsa' : 'La tua settimana'} onChiudi={onChiudi}>
      <p className="-mt-2 text-dettaglio font-semibold text-testo-3">{titolo}</p>

      {r.minuti > 0 ? (
        <section className="grid gap-3" aria-label="Quanto hai studiato">
          <p className="grid">
            <span className="font-display text-[2.4rem] font-semibold leading-none numeri">{ore(r.minuti)}</span>
            <span className="text-[0.95rem] text-testo-2">
              di studio in {r.giorni} {r.giorni === 1 ? 'giorno' : 'giorni'}
              {r.prima > 0 ? (diff === 0 ? ', come la settimana prima' : `, ${ore(Math.abs(diff))} ${diff > 0 ? 'in più' : 'in meno'} della settimana prima`) : ''}.
            </span>
          </p>
          <Giorni r={r} />
          {r.migliore && <p className="text-[0.92rem] text-testo-2">Il giorno più pieno: <b className="text-testo">{giornoSettimana(r.migliore.data).toLowerCase()}</b>, {ore(r.migliore.minuti)}.</p>}
        </section>
      ) : (
        <p className="text-[0.95rem] text-testo-2">Una settimana di pausa: nessuno studio segnato. Il piano ha già spostato le ore sui giorni che vengono.</p>
      )}

      {r.superati.length > 0 && (
        <div className="flex items-center gap-3 rounded-riga bg-tenue p-3">
          <span aria-hidden="true" className="shrink-0"><Sigillo size={36} /></span>
          <p className="text-[0.95rem]">Hai superato <b>{r.superati.map(nomeDi).join(', ')}</b>: {r.superati.length === 1 ? 'una foglia d’oro' : `${r.superati.length} foglie d’oro`} nella corona.</p>
        </div>
      )}

      {r.perEsame.length > 0 && (
        <section className="grid gap-2" aria-labelledby="riep-esami">
          <h3 id="riep-esami" className="font-sans text-[1rem] font-bold">Su cosa</h3>
          <ul className="m-0 grid list-none gap-1 p-0">
            {r.perEsame.slice(0, 4).map((x) => (
              <li key={x.esameId} className="flex items-baseline justify-between gap-3 text-[0.92rem]">
                <span className="min-w-0 truncate">{nomeDi(x.esameId)}</span><b className="shrink-0 font-semibold numeri">{ore(x.minuti)}</b>
              </li>
            ))}
          </ul>
          {r.focus.sessioni > 0 && <p className="text-dettaglio text-testo-3">Di cui {ore(r.focus.minuti)} in Focus, in {r.focus.sessioni} {r.focus.sessioni === 1 ? 'sessione' : 'sessioni'}.</p>}
        </section>
      )}

      {gioco && r.punti > 0 && (
        <p className="flex items-center gap-2 text-[0.95rem]"><Moneta size={22} /><span><b className="numeri">+{r.punti}</b> MedlyPoints guadagnati studiando</span></p>
      )}

      {prossimi.length > 0 && (
        <section className="grid gap-2 border-t border-linea pt-3" aria-labelledby="riep-prossimi">
          <h3 id="riep-prossimi" className="font-sans text-[1rem] font-bold">Nei prossimi giorni</h3>
          <ul className="m-0 grid list-none gap-1 p-0">
            {prossimi.map((e) => {
              const manca = Math.max(0, (e.fabbisognoMin ?? 0) - (e.fattiMin ?? 0));
              return (
                <li key={e.id} className="text-[0.92rem]">
                  <b>{nomeLeggibile(e.nome)}</b> {quando(daysBetween(oggi, e.data))}
                  <span className={e.stato === 'a-rischio' ? 'font-semibold text-recupero' : 'text-testo-3'}>{manca > 0 ? ` · mancano ${ore(manca)}` : ' · ore coperte'}{e.stato === 'a-rischio' ? ', a rischio' : ''}</span>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <div className="grid gap-2 pt-1">
        {!inPiano && <Pulsante onClick={() => { onChiudi(); location.hash = '#planner-settimana'; }}>Vai al piano</Pulsante>}
        {inPiano ? <Pulsante onClick={onChiudi}>Chiudi</Pulsante> : <Pulsante variante="testo" onClick={onChiudi}>Chiudi</Pulsante>}
      </div>
    </Foglio>
  );
}
