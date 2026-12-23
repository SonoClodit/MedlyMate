// Andamento: le statistiche dello studio registrato (studio segnato a mano e Focus), terza scheda del Piano.
// Una sola serie per grafico, nel verde della grafica; i valori stanno nel testo, mai nel colore. Toccando o passando
// sopra una barra o un giorno, la riga di lettura sopra il grafico dice il valore preciso.
import { useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { settimane, ultimiGiorni, perEsame, fasceFocus, riassunto, lunediDi } from '@core/statistiche.js';
import { eRichiamo } from '@core/richiamo.js';
import { addDays } from '@core/dates.js';
import { formatoDurata, nomeLeggibile, dataLunga, giornoSettimana } from '@core/testi.js';
import { curvaUscita } from '@sistema/movimento.js';
import { CHIAVI, leggi } from '../dati/archivio.js';
import { PulsanteRiepilogo } from '../componenti/PulsanteRiepilogo.jsx';
import { PulsanteFocus } from '../componenti/AvvioFocus.jsx';

// Quanti minuti di ogni settimana vengono da sessioni Focus: i `fatti` di Focus hanno `|focus|` nell'id (src/core/focus.js, fattiDaSessione).
// Solo lettura dei dati già registrati, il motore non cambia: il resto è studio segnato a mano.
function conQuotaFocus(sett, fatti) {
  return sett.map((x) => {
    const fine = addDays(x.dal, 6);
    let focus = 0;
    for (const [id, f] of Object.entries(fatti)) if (id.includes('|focus|') && !f?.manuale && !eRichiamo(id, f) && f?.minuti > 0 && f.data >= x.dal && f.data <= fine) focus += f.minuti;
    return { ...x, focus: Math.min(focus, x.minuti) };
  });
}

const ore = (min) => (min === 0 ? '0 min' : formatoDurata(Math.round(min / 5) * 5));
const breve = (iso) => `${Number(iso.slice(8, 10))}/${Number(iso.slice(5, 7))}`;

// `className` porta la disposizione interna (griglia o colonna) e il posto nella pagina
function Scheda({ titolo, id, children, nota, className = 'grid content-start' }) {
  return (
    <section aria-labelledby={id} className={`gap-3 rounded-scheda bg-superficie p-4 shadow-scheda tablet:p-5 ${className}`}>
      <h2 id={id} className="text-[1.1rem] font-[650] leading-snug">{titolo}</h2>
      {children}
      {nota && <p className="text-dettaglio text-testo-3">{nota}</p>}
    </section>
  );
}

// Riga di lettura: il valore del punto toccato (o quello predefinito)
const Lettura = ({ children }) => <p aria-live="polite" className="min-h-[1.5em] text-[0.92rem] text-testo-2 numeri">{children}</p>;

function BarreSettimane({ dati }) {
  const ridotto = useReducedMotion();
  const [sel, setSel] = useState(dati.length - 1);
  const max = Math.max(60, ...dati.map((s) => s.minuti));
  const tetto = Math.ceil(max / 60); // ore della linea in alto
  const s = dati[sel];
  return (
    <div className="flex flex-1 flex-col gap-2">
      <Lettura>
        <b className="text-testo">{s.inCorso ? 'Questa settimana' : `Settimana dal ${dataLunga(s.dal)}`}</b>: {ore(s.minuti)}
        {s.giorni ? ` in ${s.giorni} ${s.giorni === 1 ? 'giorno' : 'giorni'}` : ''}
        {s.minuti > 0 && s.focus > 0 ? ` · ${ore(s.focus)} in Focus` : ''}
      </Lettura>
      {s.inCorso && s.minuti === 0 && (
        <div className="flex flex-wrap items-center gap-3 rounded-riga bg-tenue p-3 text-[0.92rem] text-testo-2">
          <span className="min-w-0 flex-1">Questa settimana sei a 0 h: la barra si riempie con lo studio.</span>
          <PulsanteFocus etichetta="Inizia una sessione Focus" />
        </div>
      )}
      {/* su telefono il grafico arriva ai bordi della scheda: 8 colonne da almeno 44 px */}
      <div className="relative flex flex-1 flex-col max-tablet:-mx-4">
        {/* linee di riferimento: massimo, metà scala e zero; la base resta visibile anche per le settimane a 0 h */}
        {/* il grafico prende l'altezza che avanza: accanto al calendario le due schede finiscono insieme */}
        <div className="relative min-h-[140px] flex-1">
        <div className="pointer-events-none absolute inset-0" aria-hidden="true">
          {[[0, `${tetto} h`], [50, `${Number.isInteger(tetto / 2) ? tetto / 2 : (tetto / 2).toFixed(1).replace(".", ",")} h`]].map(([top, et]) => (
            <div key={top} className="absolute inset-x-0 border-t border-dashed border-linea" style={{ top: `${top}%` }}>
              <span className="absolute right-0 -translate-y-1/2 bg-superficie pl-1 text-[0.75rem] text-testo-3 numeri max-tablet:left-4 max-tablet:right-auto max-tablet:translate-y-0">{et}</span>
            </div>
          ))}
          <span className="absolute bottom-0 right-0 translate-y-1/2 bg-superficie pl-1 text-[0.75rem] text-testo-3 numeri max-tablet:bottom-[3px] max-tablet:left-4 max-tablet:right-auto max-tablet:translate-y-0">0 h</span>
        </div>
        <div role="group" aria-label="Ore di studio per settimana" className="absolute inset-y-0 left-0 right-9 flex items-end border-b-2 border-testo-3/50 max-tablet:right-0" onMouseLeave={() => setSel(dati.length - 1)}>
          {dati.map((x, i) => (
            <button key={x.dal} type="button" onMouseEnter={() => setSel(i)} onFocus={() => setSel(i)} onClick={() => setSel(i)}
              aria-label={`${x.inCorso ? 'Questa settimana' : `Settimana dal ${dataLunga(x.dal)}`}: ${ore(x.minuti)}`}
              className="group relative flex h-full min-w-0 flex-1 items-end justify-center px-[3px] outline-none">
              <motion.span className={`flex w-full max-w-[44px] flex-col-reverse overflow-hidden rounded-t-[4px] ${sel === i ? '' : 'opacity-75 group-hover:opacity-100'}`}
                style={{ height: `${x.minuti ? Math.max(3, (x.minuti / (tetto * 60)) * 100) : 0}%`, transformOrigin: 'bottom' }}
                initial={ridotto ? false : { scaleY: 0 }} animate={{ scaleY: 1 }} transition={{ duration: 0.6, ease: curvaUscita, delay: ridotto ? 0 : i * 0.04 }}>
                {/* in basso lo studio in Focus (pieno), sopra lo studio segnato a mano (tratteggiato) */}
                <i className="block bg-grafica" style={{ height: `${x.minuti ? (x.focus / x.minuti) * 100 : 0}%` }} />
                <i className="tratteggio block flex-1 border-t border-grafica bg-tenue" />
              </motion.span>
              {!x.minuti && <span className="absolute inset-x-[3px] bottom-0 mx-auto h-[3px] max-w-[44px] rounded-full bg-testo-3/60" aria-hidden="true" />}
              <span className="pointer-events-none absolute inset-x-0 bottom-0 top-0 rounded-[6px] group-focus-visible:outline-2 group-focus-visible:outline-grafica" />
            </button>
          ))}
        </div>
        </div>
        <div className="mr-9 max-tablet:mr-0 mt-1 flex" aria-hidden="true">
          {dati.map((x, i) => <span key={x.dal} className={`min-w-0 flex-1 text-center text-[0.75rem] numeri ${i === sel ? 'font-bold text-testo' : 'text-testo-3'}`}>{x.inCorso ? 'ora' : breve(x.dal)}</span>)}
        </div>
        {dati.some((x) => x.focus > 0) && (
          <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[0.78rem] font-semibold text-testo-2" aria-hidden="true">
            <span className="inline-flex items-center gap-1.5"><i className="h-3 w-3 rounded-sm bg-grafica" />Studio in Focus</span>
            <span className="inline-flex items-center gap-1.5"><i className="tratteggio h-3 w-3 rounded-sm border border-grafica" />Studio segnato a mano</span>
          </p>
        )}
      </div>
    </div>
  );
}

// 4 settimane da lunedì: un quadratino per giorno, più scuro con più studio (una sola tinta)
const LIVELLI = [0, 35, 58, 80, 100];
const livello = (min) => (min <= 0 ? 0 : min < 60 ? 1 : min < 120 ? 2 : min < 180 ? 3 : 4);
const tinta = (l) => (l === 0 ? 'var(--superficie-2)' : `color-mix(in oklab, var(--grafica) ${LIVELLI[l]}%, var(--superficie))`);

function Calendario({ giorni, oggi }) {
  const mappa = new Map(giorni.map((g) => [g.data, g.minuti]));
  const ultime = [];
  for (let lun = lunediDi(addDays(oggi, -27)); lun <= oggi; lun = addDays(lun, 7)) ultime.push(Array.from({ length: 7 }, (_, i) => addDays(lun, i)));
  const [sel, setSel] = useState(oggi);
  return (
    <div className="mx-auto grid w-full max-w-[340px] gap-2">
      <Lettura><b className="text-testo">{sel === oggi ? 'Oggi' : `${giornoSettimana(sel)} ${dataLunga(sel)}`}</b>: {ore(mappa.get(sel) ?? 0)}</Lettura>
      <div className="grid grid-cols-7 text-center text-[0.75rem] text-testo-3" aria-hidden="true">{['L', 'M', 'M', 'G', 'V', 'S', 'D'].map((g, i) => <span key={i}>{g}</span>)}</div>
      <div role="group" aria-label="Studio negli ultimi 28 giorni" className="grid">
        {ultime.map((r) => (
          <div key={r[0]} className="grid grid-cols-7">
            {r.map((d) => {
              const futuro = d > oggi;
              const min = mappa.get(d) ?? 0;
              if (futuro) return <span key={d} aria-hidden="true" className="mx-auto aspect-square w-full max-w-[48px] p-[3px]"><span className="block h-full w-full rounded-[8px] bordo-sottile opacity-40" /></span>;
              return (
                <button key={d} type="button" onMouseEnter={() => setSel(d)} onFocus={() => setSel(d)} onClick={() => setSel(d)}
                  aria-label={`${giornoSettimana(d)} ${dataLunga(d)}: ${ore(min)}`}
                  className="group mx-auto aspect-square min-h-11 w-full max-w-[48px] p-[3px] outline-none">
                  <span className={`block h-full w-full rounded-[8px] group-focus-visible:outline-2 group-focus-visible:outline-offset-1 group-focus-visible:outline-grafica ${sel === d ? 'shadow-[0_0_0_2px_var(--testo)]' : ''} ${d === oggi ? 'shadow-[inset_0_0_0_1.5px_var(--testo-3)]' : ''}`}
                    style={{ background: tinta(livello(min)) }} />
                </button>
              );
            })}
          </div>
        ))}
      </div>
      <div className="flex items-center justify-end gap-1.5 text-[0.75rem] text-testo-3" aria-hidden="true">
        Meno {LIVELLI.map((_, l) => <span key={l} className="h-3 w-3 rounded-[3px]" style={{ background: tinta(l) }} />)} Più
        <span className="ml-1">(da 0 a 3 h e oltre)</span>
      </div>
    </div>
  );
}

// barre orizzontali: nome a sinistra, valore in testo, barra in verde
function Righe({ voci, etichetta, className = '' }) {
  const max = Math.max(1, ...voci.map((v) => v.minuti));
  return (
    <ul aria-label={etichetta} className={`m-0 grid list-none gap-2.5 p-0 ${className}`}>
      {voci.map((v) => (
        <li key={v.nome} className="grid gap-1">
          <span className="flex items-baseline justify-between gap-3 text-[0.9rem]">
            <span className="min-w-0 truncate">{v.nome}</span>
            <b className="shrink-0 font-semibold numeri">{ore(v.minuti)}</b>
          </span>
          <span className="block h-2 rounded-full bg-superficie-2" aria-hidden="true">
            <span className="block h-full rounded-full bg-grafica" style={{ width: `${v.minuti ? Math.max(2, (v.minuti / max) * 100) : 0}%` }} />
          </span>
        </li>
      ))}
    </ul>
  );
}

export function Andamento({ d, oggi }) {
  const fatti = leggi(CHIAVI.fatti, {});
  const sessioni = leggi(CHIAVI.sessioni, []);
  const sett = conQuotaFocus(settimane(fatti, oggi, 8), fatti);
  const giorni = ultimiGiorni(fatti, oggi, 28);
  const r = riassunto({ fatti, sessioni, oggi });
  const nomeDi = (id) => nomeLeggibile(d.calcolo.esami.find((e) => e.id === id)?.nome ?? id);
  const esami = perEsame(fatti, addDays(oggi, -27)).slice(0, 8).map((x) => ({ nome: nomeDi(x.esameId), minuti: x.minuti }));
  const fasce = fasceFocus(sessioni);
  const conFocus = fasce.some((f) => f.minuti > 0);

  if (!sett.some((s) => s.minuti > 0)) {
    return (
      <div className="grid gap-3 rounded-scheda bg-superficie p-5 shadow-scheda">
        <h2 className="text-[1.1rem] font-[650]">Ancora niente da mostrare</h2>
        <p className="max-w-[60ch] text-[0.95rem] text-testo-2">L’andamento si riempie con lo studio che segni in Oggi e con le sessioni di Focus. Le ore inserite a mano in Esami contano per il piano, non qui.</p>
        <div><PulsanteFocus etichetta="Inizia una sessione Focus" /></div>
      </div>
    );
  }

  const confronto = r.settimana === 0 ? 'Questa settimana non hai ancora studiato.'
    : `Questa settimana finora ${ore(r.settimana)}${r.scorsa ? `; la scorsa in tutto ${ore(r.scorsa)}` : ''}.`;
  const migliore = fasce.reduce((a, f) => (f.minuti > a.minuti ? f : a), { minuti: 0 });

  return (
    <div className="grid gap-4">
      <div className="grid gap-1 text-[0.95rem] text-testo-2">
        <p className="text-[1.05rem] font-semibold text-testo">{confronto}</p>
        <p>Hai studiato in {r.giorniUltimi28} degli ultimi 28 giorni{r.focusMedia ? `; in Focus una sessione dura in media ${ore(r.focusMedia)}` : ''}.</p>
        <div className="pt-1"><PulsanteRiepilogo oggi={oggi} /></div>
      </div>
      {/* Nessuna cella vuota: la prima riga sono due schede alte uguali, le altre stanno a tutta larghezza */}
      <div className="grid gap-4 tablet:grid-cols-2">
        <Scheda titolo="Ore per settimana" id="titolo-sett" className="flex flex-col" nota="Le ultime 8 settimane, da lunedì. Contano lo studio segnato a mano e il Focus; le ore inserite a mano in Esami no.">
          <BarreSettimane dati={sett} />
        </Scheda>
        <Scheda titolo="Ultime 4 settimane" id="titolo-cal">
          <Calendario giorni={giorni} oggi={oggi} />
        </Scheda>
        {esami.length > 0 && (
          <Scheda titolo="Per esame, ultimi 28 giorni" id="titolo-esami" className="grid content-start tablet:col-span-2">
            <Righe voci={esami} etichetta="Ore per esame negli ultimi 28 giorni" />
          </Scheda>
        )}
        {conFocus && (
          <Scheda titolo="Quando studi in Focus" id="titolo-fasce" className="grid content-start tablet:col-span-2" nota={`Dall’ora d’inizio delle sessioni: studi soprattutto ${({ Mattina: 'la mattina', Pomeriggio: 'il pomeriggio', Sera: 'la sera', Notte: 'di notte' })[migliore.nome]}.`}>
            <Righe voci={fasce} etichetta="Minuti di Focus per momento del giorno" className="tablet:grid-cols-4 tablet:gap-x-6" />
          </Scheda>
        )}
      </div>
    </div>
  );
}
