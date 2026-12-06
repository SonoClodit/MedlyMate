// Settimana nel Planner: lunedì–domenica giorno per giorno (lezioni, impegni, studio collocato) e totali per esame.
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
import { eventiCalendario, creaIcs } from '@core/ics.js';
import { CHIAVI, leggi } from '../dati/archivio.js';

// Le prossime due settimane di studio e gli appelli scelti in un file .ics: su iPhone e iPad si apre e si aggiunge
// al Calendario. È una copia: se il piano cambia, si esporta di nuovo.
function EsportaCalendario({ d, oggi }) {
  const [esito, setEsito] = useState(null);
  const esporta = async () => {
    const { calcolo } = d;
    const fatti = leggi(CHIAVI.fatti, {});
    const giorni = [0, 7].flatMap((k) => settimana({ dataRif: addDays(oggi, k), oggi, occupazioni: calcolo.occupazioni, pianificati: calcolo.pianificati, esami: calcolo.esami, opzioni: calcolo.opzioni }).giorni)
      .filter((g) => g.data >= oggi && g.data < addDays(oggi, 14))
      .map((g) => ({ ...g, daFare: g.daFare.map((a) => ({ ...a, fatto: a.fatto || Boolean(fatti[a.id]) || Boolean(fatti[a.blocco]) })) }));
    const eventi = eventiCalendario({ giorni, esami: calcolo.esami, oggi });
    if (!eventi.length) { setEsito('Niente da esportare: nel piano non ci sono sessioni né appelli scelti.'); return; }
    const file = new File([creaIcs(eventi)], 'medlymate-piano.ics', { type: 'text/calendar' });
    try {
      if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], title: 'Piano di studio MedlyMate' }); }
      else {
        const url = URL.createObjectURL(file);
        const a = Object.assign(document.createElement('a'), { href: url, download: file.name });
        document.body.append(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 10_000);
      }
      setEsito(`${eventi.length} ${eventi.length === 1 ? 'evento pronto' : 'eventi pronti'}: aprilo e aggiungili al calendario.`);
    } catch { /* condivisione chiusa dallo studente */ }
  };
  return (
    <section aria-labelledby="titolo-calendario" className="grid gap-3 rounded-scheda bg-superficie p-4 shadow-scheda tablet:p-5">
      <h2 id="titolo-calendario" className="text-sezione font-[650]">Nel calendario del telefono</h2>
      <p className="text-[0.92rem] text-testo-2">Le sessioni delle prossime due settimane e gli appelli scelti, da aggiungere al Calendario. È una copia: se il piano cambia, esporta di nuovo.</p>
      <div><Pulsante variante="secondario" onClick={esporta}><Icona nome="condividi" size={18} />Esporta nel calendario</Pulsante></div>
      {esito && <p role="status" className="text-dettaglio font-semibold text-testo-2">{esito}</p>}
    </section>
  );
}

function MiniBarra({ g, inizio, fine, etichetta, passato = false }) { // passato: solo la barra si attenua, il testo resta leggibile
  const span = Math.max(60, fine - inizio);
  const x = (m) => `${((Math.max(inizio, m) - inizio) / span) * 100}%`;
  const w = (a, b) => `${((Math.min(fine, b) - Math.max(inizio, a)) / span) * 100}%`;
  const segni = [
    ...g.impegni.map((o) => ({ ...o, colore: o.tipo === 'lezione' || o.tipo === 'tirocinio' ? 'bg-lezione' : 'bg-impegno' })),
    ...g.daFare.map((a) => ({ ...a, colore: a.tipo === 'recupero' ? 'bg-recupero' : a.fatto ? 'bg-grafica' : 'tratteggio opacity-75' })),
  ].filter((s) => s.aMin > inizio && s.daMin < fine);
  return (
    <div className={`relative h-3.5 rounded-full bg-traccia ${passato ? 'opacity-60' : ''}`} role="img" aria-label={etichetta}>
      {segni.map((s, i) => <span key={i} className={`absolute top-0 h-full rounded-full ${s.colore}`} style={{ left: x(s.daMin), width: `max(4px, calc(${w(s.daMin, s.aMin)} - 2px))` }} />)}
    </div>
  );
}

// Lezioni, impegni e sessioni di un giorno in ordine d'orario; ▶ Focus sulle sessioni ancora da fare (di oggi o di recupero).
const dettaglioGiorno = (g) => [
  ...g.lezioniElenco.map((o) => ({ k: `l${o.daMin}`, daMin: o.daMin, aMin: o.aMin, testo: o.titolo, tono: 'bg-lezione' })),
  ...g.daFare.map((a) => ({ k: a.id, daMin: a.daMin, aMin: a.aMin, testo: `${a.esame}${a.fatto ? ' · fatto' : ''}`, tono: a.tipo === 'recupero' ? 'bg-recupero' : a.fatto ? 'bg-grafica' : 'tratteggio', avvia: !a.fatto && (g.oggi || a.tipo === 'recupero') ? a : null })),
].sort((x, y) => x.daMin - y.daMin);

export function Settimana({ d, oggi }) {
  const [scarto, setScarto] = useState(0);
  const [aperto, setAperto] = useState(null); // giorno di cui si vede il dettaglio
  useEffect(() => { const chiudi = () => { if (location.hash === '#focus') setAperto(null); }; window.addEventListener('hashchange', chiudi); return () => window.removeEventListener('hashchange', chiudi); }, []);
  const { calcolo } = d;
  const s = settimana({ dataRif: addDays(oggi, 7 * scarto), oggi, occupazioni: calcolo.occupazioni, pianificati: calcolo.pianificati, esami: calcolo.esami, opzioni: calcolo.opzioni });
  const inizio = calcolo.opzioni.inizioMin ?? 480;
  const fine = calcolo.opzioni.fineMin ?? 1320;
  const massimo = Math.max(1, ...s.perEsame.map((e) => e.minuti));
  const tacche = [];
  for (let h = Math.ceil(inizio / 60) * 60; h <= fine; h += 240) tacche.push(h);

  return (
    <div className="grid gap-4 tablet:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] tablet:items-start tablet:gap-5">
      <section aria-labelledby="titolo-settimana" className="grid gap-3 rounded-scheda bg-superficie p-4 shadow-scheda tablet:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="grid">
            <h2 id="titolo-settimana" className="text-sezione font-[650]">{s.titolo}</h2>
            <p className="text-dettaglio font-semibold text-testo-3 numeri">{s.studioMin ? `${formatoDurata(s.studioMin)} di studio in programma` : 'Nessuno studio in programma'}</p>
          </div>
          <nav aria-label="Cambia settimana" className="flex items-center gap-1">
            <button type="button" onClick={() => setScarto(scarto - 1)} className="grid h-11 w-11 place-items-center rounded-full text-testo-2 bordo-sottile" aria-label="Settimana precedente"><Icona nome="indietro" size={18} /></button>
            <Pulsante variante="testo" className="!h-11" disabled={scarto === 0} onClick={() => setScarto(0)}>Questa settimana</Pulsante>
            <button type="button" onClick={() => setScarto(scarto + 1)} className="grid h-11 w-11 place-items-center rounded-full text-testo-2 bordo-sottile" aria-label="Settimana successiva"><Icona nome="freccia" size={18} /></button>
          </nav>
        </div>
        <div className="grid grid-cols-[52px_minmax(0,1fr)] gap-x-3">
          <span />
          <div className="relative h-4 text-[0.66rem] font-semibold text-testo-3 numeri" aria-hidden="true">
            {tacche.map((h) => { const q = (h - inizio) / (fine - inizio); return <span key={h} className="absolute" style={{ left: `${q * 100}%`, transform: `translateX(-${Math.round(q * 100)}%)` }}>{orario(h)}</span>; })}
          </div>
        </div>
        <div className="relative">
        {/* guide verticali agli stessi orari della scala sopra: la colonna dei giorni è larga 52 px più 12 di spazio */}
        <div className="pointer-events-none absolute inset-y-0 left-[64px] right-0" aria-hidden="true">
          {tacche.map((h) => <span key={h} className="absolute inset-y-0 w-px bg-testo/[0.08]" style={{ left: `${((h - inizio) / (fine - inizio)) * 100}%` }} />)}
        </div>
        <ul className="relative m-0 grid list-none divide-y divide-linea p-0">
          {s.giorni.map((g) => {
            const parti = [];
            if (g.tirocinio) parti.push('Tirocinio');
            if (g.lezioni) parti.push(`${g.lezioni} ${g.lezioni === 1 ? 'lezione' : 'lezioni'}`);
            if (g.passato) parti.push('passato');
            else if (g.studioMin) parti.push(`${formatoDurata(g.studioMin)} di studio${g.recuperoMin ? `, di cui ${formatoDurata(g.recuperoMin)} di recupero` : ''}`);
            else parti.push('niente studio');
            return (
              <li key={g.data}>
                <button type="button" aria-haspopup="dialog" onClick={() => setAperto(g.data)}
                  className="grid min-h-14 w-full grid-cols-[52px_minmax(0,1fr)_20px] items-center gap-x-3 rounded-2xl py-2.5 pr-1 text-left transition-colors hover:bg-superficie-2 active:bg-superficie-2">
                  <span className={`grid h-12 place-content-center justify-items-center rounded-2xl leading-none ${g.oggi ? 'bg-azione text-su-azione' : ''}`}>
                    <span className={`text-[0.7rem] font-bold ${g.oggi ? '' : 'text-testo-3'}`}>{g.breve}</span>
                    <span className="font-display text-[1.15rem] font-semibold numeri">{g.numero}</span>
                  </span>
                  <span className="grid min-w-0 gap-1.5">
                    <MiniBarra g={g} passato={g.passato} inizio={inizio} fine={fine} etichetta={`${g.giorno} ${g.numero}: ${parti.join(', ')}`} />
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
          {[['bg-lezione', 'Lezioni e tirocini'], ['bg-impegno', 'Impegni'], ['tratteggio', 'Studio da fare'], ['bg-grafica', 'Studio fatto'], ['bg-recupero', 'Recupero']].map(([c, n]) => (
            <span key={n} className="inline-flex items-center gap-1.5"><i className={`h-3 w-5 rounded-full ${c} ${c === 'tratteggio' ? 'opacity-75' : ''}`} />{n}</span>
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
      <EsportaCalendario d={d} oggi={oggi} />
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
                      <span className="text-dettaglio text-testo-3 numeri">{orario(r.daMin)}–{orario(r.aMin)}</span>
                    </span>
                    {r.avvia && <PulsanteFocus esameId={r.avvia.esameId} argomento={r.avvia.etichetta} bloccoId={r.avvia.id} minuti={r.avvia.minuti} nome={r.avvia.esame} variante="discreto" />}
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
