// Settimana nel Planner: lunedì–domenica giorno per giorno (ore per materia, poi lezioni e impegni col loro orario)
// e totali per esame.
import { useEffect, useState } from 'react';
import { AnimatePresence } from 'motion/react';
import { Drawer } from '../componenti/Drawer.jsx';
import { PulsanteFocus } from '../componenti/AvvioFocus.jsx';
import { addDays } from '@core/dates.js';
import { settimana } from '@core/settimana.js';
import { formatoDurata, orario } from '@core/testi.js';
import { Pulsante } from '../componenti/base.jsx';
import { Icona } from '../componenti/Icona.jsx';
import { PulsanteRiepilogo } from '../componenti/PulsanteRiepilogo.jsx';


// Una barra per giorno, divisa per materia: stessa scala di ore tutti i giorni. Il fatto è pieno, il resto tratteggiato.
function MiniBarra({ materie, massimo, etichetta, passato = false }) { // passato: solo la barra si attenua, il testo resta leggibile
  return (
    <div className={`relative flex h-3.5 gap-0.5 overflow-hidden rounded-full bg-traccia ${passato ? 'opacity-60' : ''}`} role="img" aria-label={etichetta}>
      {materie.map((m) => (
        <span key={m.esameId} className="flex h-full overflow-hidden" style={{ width: `${(m.minuti / massimo) * 100}%` }}>
          {m.fatto > 0 && <i className="block h-full bg-grafica" style={{ width: `${(m.fatto / m.minuti) * 100}%` }} />}
          {m.resta > 0 && <i className="tratteggio block h-full flex-1 opacity-75" />}
        </span>
      ))}
    </div>
  );
}

// spazi che non vanno a capo dentro la durata: «1 h 30» resta un pezzo solo
const durataUnita = (min) => formatoDurata(min).replaceAll(' ', '\u00A0');
const oreMaterie = (materie) => materie.map((m) => `${m.esame}\u00A0${durataUnita(m.minuti)}`);

// Il dettaglio di un giorno: prima le ore per materia (Focus sulle materie di oggi ancora aperte), poi lezioni e
// impegni in ordine d'orario.
function dettaglioGiorno(g) {
  const studio = g.materie.map((m) => ({
    k: `m${m.esameId}`, testo: m.esame, sotto: `${formatoDurata(m.minuti)}${m.resta === 0 ? ' · fatto' : m.fatto > 0 ? ` · ancora ${formatoDurata(m.resta)}` : ''}`,
    tono: m.resta === 0 ? 'bg-grafica' : 'tratteggio',
    avvia: g.oggi && m.resta > 0 ? { m, blocco: m.blocchi.find((b) => !b.fatto) ?? m.blocchi[0] } : null,
  }));
  const richiami = g.richiami.map((m) => ({
    k: `r${m.esameId}`, testo: `Richiamo · ${m.esame}`, sotto: `${formatoDurata(m.minuti)}${m.resta === 0 ? ' · fatto' : ''}`,
    tono: m.resta === 0 ? 'bg-grafica' : 'tratteggio',
    avvia: g.oggi && m.resta > 0 ? { m, blocco: m.blocchi[0] } : null,
  }));
  const orari = [...g.lezioniElenco, ...g.impegni].sort((a, b) => a.daMin - b.daMin).map((o, i) => ({
    k: `o${i}`, testo: o.titolo, sotto: `${orario(o.daMin)}–${orario(o.aMin)}`, tono: o.tipo === 'lezione' || o.tipo === 'tirocinio' ? 'bg-lezione' : 'bg-impegno',
  }));
  return [...studio, ...richiami, ...orari];
}

export function Settimana({ d, oggi }) {
  const [scarto, setScarto] = useState(0);
  const [aperto, setAperto] = useState(null); // giorno di cui si vede il dettaglio
  useEffect(() => { const chiudi = () => { if (location.hash === '#focus') setAperto(null); }; window.addEventListener('hashchange', chiudi); return () => window.removeEventListener('hashchange', chiudi); }, []);
  const { calcolo } = d;
  const s = settimana({ dataRif: addDays(oggi, 7 * scarto), oggi, occupazioni: calcolo.occupazioni, pianificati: calcolo.pianificati, esami: calcolo.esami, avanzamento: d.avanzamento });
  const massimo = Math.max(1, ...s.perEsame.map((e) => e.minuti));
  // scala delle barre: le ore del giorno più pieno (almeno 4 h), con una tacca ogni 2 h (ogni 4 oltre le 8)
  const scala = Math.ceil(Math.max(240, ...s.giorni.map((g) => g.studioMin)) / 120) * 120;
  const tacche = [];
  for (let h = 0; h <= scala; h += scala > 480 ? 240 : 120) tacche.push(h);

  return (
    <div className="grid gap-4 tablet:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] tablet:items-start tablet:gap-5">
      <section aria-labelledby="titolo-settimana" className="grid gap-3 rounded-scheda bg-superficie p-4 shadow-scheda tablet:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="grid">
            <h2 id="titolo-settimana" className="text-sezione font-[650]">{s.titolo}</h2>
            <p className="text-dettaglio font-semibold text-testo-3 numeri">{s.studioMin ? `${formatoDurata(s.studioMin)} di studio in programma` : 'Nessuno studio in programma'}{s.richiamoMin > 0 && ` · Richiami ${formatoDurata(s.richiamoMin)}`}</p>
          </div>
          <nav aria-label="Cambia settimana" className="flex items-center gap-1">
            <button type="button" onClick={() => setScarto(scarto - 1)} className="grid h-11 w-11 place-items-center rounded-full text-testo-2 bordo-sottile" aria-label="Settimana precedente"><Icona nome="indietro" size={18} /></button>
            {scarto === 0
              ? <span aria-current="date" className="inline-flex h-11 items-center px-3 text-[0.9rem] font-semibold text-testo-2">Questa settimana</span>
              : <Pulsante variante="testo" className="!h-11" onClick={() => setScarto(0)}>Questa settimana</Pulsante>}
            <button type="button" onClick={() => setScarto(scarto + 1)} className="grid h-11 w-11 place-items-center rounded-full text-testo-2 bordo-sottile" aria-label="Settimana successiva"><Icona nome="freccia" size={18} /></button>
          </nav>
        </div>
        <div className="grid grid-cols-[52px_minmax(0,1fr)_20px] gap-x-3 pr-1">
          <span />
          <div className="relative h-4 whitespace-nowrap text-[0.75rem] font-semibold text-testo-3 numeri" aria-hidden="true">
            {tacche.map((h) => { const q = h / scala; return <span key={h} className="absolute" style={{ left: `${q * 100}%`, transform: `translateX(-${Math.round(q * 100)}%)` }}>{h / 60} h</span>; })}
          </div>
        </div>
        <div>
        <ul className="m-0 grid list-none divide-y divide-linea p-0">
          {s.giorni.map((g) => {
            const parti = [];
            if (g.tirocinio) parti.push('Tirocinio');
            if (g.lezioni) parti.push(`${g.lezioni} ${g.lezioni === 1 ? 'lezione' : 'lezioni'}`);
            if (g.passato) parti.push('passato');
            else if (g.studioMin) parti.push(...oreMaterie(g.materie));
            else parti.push('niente studio');
            if (!g.passato && g.richiamoMin) parti.push(`richiamo ${durataUnita(g.richiamoMin)}`);
            return (
              <li key={g.data}>
                <button type="button" aria-haspopup="dialog" onClick={() => setAperto(g.data)}
                  className="grid min-h-14 w-full grid-cols-[52px_minmax(0,1fr)_20px] items-center gap-x-3 rounded-riga py-2.5 pr-1 text-left transition-colors hover:bg-superficie-2 active:bg-superficie-2">
                  <span className={`grid h-12 place-content-center justify-items-center rounded-riga leading-none ${g.oggi ? 'bg-azione text-su-azione' : ''}`}>
                    <span className={`text-[0.75rem] font-bold ${g.oggi ? '' : 'text-testo-3'}`}>{g.breve}</span>
                    <span className="font-display text-[1.15rem] font-semibold numeri">{g.numero}</span>
                  </span>
                  <span className="grid min-w-0 gap-1.5">
                    {/* le tacche delle ore stanno solo dietro la barra, mai sul testo */}
                    <span className="relative block">
                    <span className="pointer-events-none absolute -inset-y-1 inset-x-0" aria-hidden="true">
                      {tacche.map((h) => <span key={h} className="absolute inset-y-0 w-px bg-testo/[0.12]" style={{ left: `${(h / scala) * 100}%` }} />)}
                    </span>
                    <MiniBarra materie={g.materie} massimo={scala} passato={g.passato} etichetta={`${g.giorno} ${g.numero}: ${parti.join(', ')}`} />
                    </span>
                    <span className="text-dettaglio text-testo-2 numeri">{g.oggi && <b className="text-testo">Oggi · </b>}{parti.join(' · ')}</span>
                  </span>
                  <Icona nome="freccia" size={16} className="text-testo-3" />
                </button>
              </li>
            );
          })}
        </ul>
        </div>
        <p className="flex flex-wrap gap-x-3 gap-y-1 text-[0.78rem] font-semibold text-testo-2" aria-hidden="true">
          {[['tratteggio', 'Studio da fare'], ['bg-grafica', 'Studio fatto']].map(([c, n]) => (
            <span key={n} className="inline-flex items-center gap-1.5 whitespace-nowrap"><i className={`h-3.5 w-5 rounded-full ${c} ${c === 'tratteggio' ? 'opacity-75' : ''}`} />{n}</span>
          ))}
        </p>
      </section>
      {/* su computer le due schede di destra stanno una sotto l'altra, in una colonna sola */}
      <div className="grid content-start gap-4">
      <section aria-labelledby="titolo-per-esame" className="grid gap-3 rounded-scheda bg-superficie p-4 shadow-scheda tablet:p-5">
        <h2 id="titolo-per-esame" className="text-sezione font-[650]">Per esame</h2>
        {s.perEsame.length ? (
          <ul className="m-0 grid list-none gap-3 p-0">
            {s.perEsame.map((e) => (
              <li key={e.esameId} className="grid gap-1.5">
                <div className="flex items-baseline justify-between gap-3 text-[0.92rem]"><span className="min-w-0 font-bold">{e.esame}</span><span className="shrink-0 whitespace-nowrap font-display font-semibold numeri">{formatoDurata(e.minuti)}</span></div>
                <div className="h-1.5 rounded-full bg-traccia" aria-hidden="true"><i className="block h-full rounded-full bg-grafica" style={{ width: `${(e.minuti / massimo) * 100}%` }} /></div>
              </li>
            ))}
          </ul>
        ) : <p className="text-[0.92rem] text-testo-3">Niente studio in questa settimana.</p>}
      </section>
      <section aria-labelledby="titolo-riepilogo" className="grid gap-3 rounded-scheda bg-superficie p-4 shadow-scheda tablet:p-5">
        <h2 id="titolo-riepilogo" className="text-sezione font-[650]">Com’è andata la settimana</h2>
        <p className="text-[0.92rem] text-testo-2">Ore, giorni di studio, esami e punti della settimana, con il confronto con la scorsa.</p>
        <div><PulsanteRiepilogo oggi={oggi} /></div>
      </section>
      </div>
      <AnimatePresence>
        {(() => {
          const g = s.giorni.find((x) => x.data === aperto);
          if (!g) return null;
          const righe = dettaglioGiorno(g);
          return (
            <Drawer key={g.data} titolo={`${g.giorno} ${g.numero}`} soprattitolo={g.oggi ? 'Oggi' : 'Giornata'} sottotitolo={g.studioMin ? `${formatoDurata(g.studioMin)} di studio` : 'Niente studio'} onChiudi={() => setAperto(null)}>
              <ul className="m-0 grid list-none gap-2 p-0">
                {righe.length ? righe.map((r) => (
                  <li key={r.k} className="flex min-h-12 items-center gap-3 rounded-riga bg-superficie-2 px-3 py-1.5">
                    <i className={`h-9 w-1.5 shrink-0 rounded-full ${r.tono}`} aria-hidden="true" />
                    <span className="grid min-w-0 flex-1">
                      <span className="truncate text-[0.95rem] font-semibold">{r.testo}</span>
                      <span className="text-dettaglio text-testo-3 numeri">{r.sotto}</span>
                    </span>
                    {r.avvia && <PulsanteFocus esameId={r.avvia.m.esameId} argomento={r.avvia.blocco.tipo === 'ripasso' ? 'Ripasso finale' : r.avvia.blocco.tipo === 'richiamo' ? 'Richiamo' : 'Studio'} bloccoId={r.avvia.blocco.id} minuti={r.avvia.m.resta} nome={r.avvia.m.esame} variante="discreto" />}
                  </li>
                )) : <li className="text-[0.95rem] text-testo-3">Niente in programma.</li>}
              </ul>
            </Drawer>
          );
        })()}
      </AnimatePresence>
    </div>
  );
}
