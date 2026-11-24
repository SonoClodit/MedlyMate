// Focus (PRD §7): un'altra stanza. Charcoal con la luce Emerald dall'alto, timer grande, pochi comandi,
// nessuna navigazione. Il tempo viene dai timestamp (src/core/focus.js), mai da un contatore.
import { useEffect, useState } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import { tempi, riepilogo, statoCiclo } from '@core/focus.js';
import { formatoDurata, orario } from '@core/testi.js';
import { luceFocus, molle } from '@sistema/movimento.js';
import { Icona } from '../componenti/Icona.jsx';
import { Pulsante } from '../componenti/base.jsx';
import { useOrologio } from '../dati/tempo.js';
import { prossimaAttivita } from './Oggi.jsx';

const due = (n) => String(n).padStart(2, '0');
export function cronometro(ms) {
  const s = Math.floor(ms / 1000);
  const h = Math.floor(s / 3600);
  return h ? `${h}:${due(Math.floor((s % 3600) / 60))}:${due(s % 60)}` : `${due(Math.floor(s / 60))}:${due(s % 60)}`;
}
const oraDi = (ms) => { const d = new Date(ms); return orario(d.getHours() * 60 + d.getMinutes()); };
const OBIETTIVI = [25, 50, 90];
const STUDIO_CICLO = [25, 45, 50, 90];
const PAUSA_CICLO = [5, 10, 15, 20];

function Chip({ attivo, onClick, children, etichetta }) {
  return (
    <button type="button" aria-pressed={attivo} aria-label={etichetta} onClick={onClick}
      className={`h-11 min-w-16 rounded-full px-4 font-display font-semibold numeri ${attivo ? 'bg-focus-accento text-[#10271F]' : 'text-focus-testo shadow-[inset_0_0_0_1px_rgba(238,243,239,0.16)]'}`}>
      {children}
    </button>
  );
}

// Lo schermo resta acceso durante la sessione, dove il browser lo permette.
function useSchermoAcceso(attivo) {
  useEffect(() => {
    if (!attivo || !('wakeLock' in navigator)) return;
    let blocco = null;
    const chiedi = () => navigator.wakeLock.request('screen').then((b) => { blocco = b; }).catch(() => {});
    chiedi();
    const visibile = () => { if (document.visibilityState === 'visible') chiedi(); };
    document.addEventListener('visibilitychange', visibile);
    return () => { document.removeEventListener('visibilitychange', visibile); blocco?.release().catch(() => {}); };
  }, [attivo]);
}

function TastoTondo({ etichetta, onClick, grande = false, children }) {
  const ridotto = useReducedMotion();
  return (
    <motion.button type="button" onClick={onClick} aria-label={etichetta} whileTap={ridotto ? undefined : { scale: 0.94 }} transition={molle.tasto}
      className={`grid place-items-center rounded-full ${grande ? 'h-[76px] w-[76px] bg-focus-accento text-[#10271F]' : 'h-14 w-14 bg-[var(--focus-tasto)] text-focus-testo shadow-[inset_0_0_0_1px_rgba(238,243,239,0.16)]'}`}>
      {children}
    </motion.button>
  );
}

function Timer({ sessione }) {
  const ora = useOrologio(1000);
  const t = tempi(sessione, ora);
  const obiettivoMs = sessione.obiettivoMin ? sessione.obiettivoMin * 60_000 : null;
  const ciclo = statoCiclo(sessione, ora);
  // Cicli: l'anello segue il tratto in corso (studio o pausa); altrimenti lo studio rispetto all'obiettivo.
  const quota = ciclo ? Math.min(1, ciclo.trascorsoMs / ciclo.durataMs) : obiettivoMs ? Math.min(1, t.studioMs / obiettivoMs) : null;
  const coloreAnello = ciclo?.fase === 'pausa' ? 'var(--focus-testo-2)' : 'var(--focus-accento)';
  const r = 116;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative mx-auto grid aspect-square w-full max-w-[280px] place-items-center">
      <svg viewBox="0 0 260 260" className="absolute inset-0 h-full w-full" aria-hidden="true">
        <circle cx="130" cy="130" r={r} fill="none" stroke="var(--focus-traccia)" strokeWidth="4" />
        {quota !== null && (
          <circle cx="130" cy="130" r={r} fill="none" stroke={coloreAnello} strokeWidth="4" strokeLinecap="round"
            strokeDasharray={c} strokeDashoffset={c * (1 - quota)} transform="rotate(-90 130 130)" style={{ transition: 'stroke-dashoffset 1s linear' }} />
        )}
      </svg>
      <div className="relative grid gap-2 text-center">
        <span className="font-display text-timer font-light leading-none tracking-[-0.03em] numeri [font-variation-settings:'opsz'_96]" role="timer" aria-live="off">
          {cronometro(t.studioMs)}
        </span>
        <span className="text-dettaglio font-semibold text-focus-testo-2 numeri">
          {ciclo
            ? `Ciclo ${ciclo.numero} · ${ciclo.fase === 'studio' ? 'studio' : 'pausa'} ${cronometro(ciclo.trascorsoMs)} di ${cronometro(ciclo.durataMs)}`
            : `${obiettivoMs ? `di ${cronometro(obiettivoMs)}` : 'Studio libero'} · pausa ${cronometro(t.pausaMs)}`}
        </span>
        {sessione.stato === 'pausa' && <span className="text-dettaglio font-bold text-focus-accento">In pausa</span>}
        {ciclo?.raggiunto && (
          <span role="status" className="mx-auto max-w-[24ch] text-dettaglio font-semibold text-focus-accento">
            {ciclo.fase === 'studio' ? 'Pausa prevista: la fai quando vuoi' : 'Pausa finita: riprendi quando vuoi'}
          </span>
        )}
      </div>
    </div>
  );
}

function Foglio({ titolo, onChiudi, children }) {
  const ridotto = useReducedMotion();
  return (
    <motion.div className="fixed inset-0 z-40 grid items-end bg-black/50" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      onClick={onChiudi}>
      <motion.div role="dialog" aria-modal="true" aria-label={titolo} onClick={(e) => e.stopPropagation()}
        initial={ridotto ? { opacity: 0 } : { y: '100%' }} animate={ridotto ? { opacity: 1 } : { y: 0 }} exit={ridotto ? { opacity: 0 } : { y: '100%' }} transition={molle.foglio}
        className="mx-auto grid max-h-[80dvh] w-full max-w-[560px] gap-3 overflow-y-auto rounded-t-[28px] bg-[#1F2622] p-5 pb-[max(20px,env(safe-area-inset-bottom))] text-focus-testo">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-sezione font-[650]">{titolo}</h2>
          <button type="button" onClick={onChiudi} className="grid h-11 w-11 place-items-center rounded-full" aria-label="Chiudi"><Icona nome="chiudi" /></button>
        </div>
        {children}
      </motion.div>
    </motion.div>
  );
}

function ScegliAttivita({ opzioni, onScegli }) {
  return (
    <ul className="m-0 grid list-none gap-1 p-0">
      {opzioni.map((o) => (
        <li key={`${o.esameId}|${o.bloccoId ?? ''}`}>
          <button type="button" onClick={() => onScegli(o)} className="flex min-h-14 w-full items-center justify-between gap-3 rounded-2xl px-3 text-left hover:bg-white/5">
            <span className="grid">
              <span className="font-bold">{o.nome}</span>
              <span className="text-dettaglio text-focus-testo-2">{o.argomento}{o.minuti ? ` · ${formatoDurata(o.minuti)}` : ''}</span>
            </span>
            <Icona nome="freccia" size={18} className="text-focus-testo-2" />
          </button>
        </li>
      ))}
    </ul>
  );
}

// Attività tra cui scegliere: i blocchi aperti di oggi, poi gli esami in programma per una sessione libera.
export function opzioniAttivita(d) {
  const blocchi = d.g.daFare.filter((a) => !a.fatto).map((a) => ({ esameId: a.esameId, nome: a.esame, argomento: a.etichetta, bloccoId: a.id, minuti: a.minuti }));
  const esami = d.esami.filter((e) => e.stato === 'in-linea' || e.stato === 'a-rischio')
    .map((e) => ({ esameId: e.id, nome: e.nome, argomento: 'Sessione libera', bloccoId: null }));
  return [...blocchi, ...esami];
}

function Casa({ d, onAvvia }) {
  const a = prossimaAttivita(d.g, new Date().getHours() * 60 + new Date().getMinutes());
  const opzioni = opzioniAttivita(d);
  const iniziale = a ? opzioni.find((o) => o.bloccoId === a.id) : opzioni[0];
  const [scelta, setScelta] = useState(iniziale ?? null);
  const [modo, setModo] = useState(iniziale?.minuti ? 'programmato' : 'libero');
  const [obiettivo, setObiettivo] = useState(iniziale?.minuti ?? 50);
  const [ciclo, setCiclo] = useState({ studioMin: 50, pausaMin: 10 });
  const [foglio, setFoglio] = useState(false);
  const valori = [...new Set([...(scelta?.minuti ? [scelta.minuti] : []), ...OBIETTIVI])].sort((x, y) => x - y);

  if (!opzioni.length) {
    return (
      <div className="grid content-center gap-4 text-center">
        <h1 className="text-titolo font-[650]">Niente da studiare, per ora</h1>
        <p className="mx-auto max-w-[36ch] text-focus-testo-2">Focus parte dagli esami in programma. Scegli un appello e qui troverai la prossima attività.</p>
      </div>
    );
  }
  return (
    <div className="grid content-between gap-8">
      <div className="grid justify-items-center gap-2 pt-6 text-center">
        <h1 className="text-titolo font-[650] leading-tight">{scelta?.nome}</h1>
        <p className="text-focus-testo-2">
          <span className="font-semibold text-focus-accento">{scelta?.bloccoId ? 'Consigliata' : 'Libera'}</span>
          {' · '}{scelta?.argomento}{scelta?.minuti ? ` · ${formatoDurata(scelta.minuti)} nel piano` : ''}
        </p>
        <button type="button" onClick={() => setFoglio(true)} className="mt-1 inline-flex h-11 items-center gap-2 rounded-full px-4 text-[0.9rem] font-semibold text-focus-testo shadow-[inset_0_0_0_1px_rgba(238,243,239,0.16)]">
          <Icona nome="cambia" size={18} />Scegli un'altra attività
        </button>
      </div>

      <fieldset className="m-0 grid gap-3 border-0 p-0">
        <legend className="mb-3 text-center text-[0.9rem] font-semibold text-focus-testo-2">Come vuoi studiare?</legend>
        <div className="mx-auto grid w-full max-w-[400px] grid-cols-3 gap-1 rounded-full bg-[var(--focus-tasto)] p-1">
          {[['libero', 'Libero'], ['programmato', 'Obiettivo'], ['cicli', 'Cicli']].map(([v, n]) => (
            <button key={v} type="button" aria-pressed={modo === v} onClick={() => setModo(v)}
              className={`h-11 rounded-full text-[0.9rem] font-bold transition-colors ${modo === v ? 'bg-focus-testo text-[#171C19]' : 'text-focus-testo-2'}`}>{n}</button>
          ))}
        </div>
        <p className="text-center text-dettaglio text-focus-testo-2">
          {modo === 'libero' ? 'Nessuna durata e nessun ciclo: ti fermi quando vuoi.'
            : modo === 'cicli' ? 'Scegli tu studio e pausa. L’app ti avvisa, ma pausa e ripresa le decidi sempre tu.'
            : 'Raggiunto l’obiettivo il timer continua: decidi tu quando finire.'}
        </p>
        {modo === 'programmato' && (
          <div className="flex flex-wrap justify-center gap-2">
            {valori.map((m) => <Chip key={m} attivo={obiettivo === m} onClick={() => setObiettivo(m)}>{formatoDurata(m)}</Chip>)}
          </div>
        )}
        {modo === 'cicli' && (
          <div className="grid gap-3">
            {[['studioMin', 'Studio', STUDIO_CICLO], ['pausaMin', 'Pausa', PAUSA_CICLO]].map(([k, nome, valoriCiclo]) => (
              <div key={k} role="group" aria-label={`${nome} per ciclo`} className="grid justify-items-center gap-1.5">
                <span className="text-dettaglio font-semibold text-focus-testo-2">{nome}</span>
                <div className="flex flex-wrap justify-center gap-2">
                  {valoriCiclo.map((m) => <Chip key={m} attivo={ciclo[k] === m} etichetta={`${nome} ${formatoDurata(m)}`} onClick={() => setCiclo({ ...ciclo, [k]: m })}>{formatoDurata(m)}</Chip>)}
                </div>
              </div>
            ))}
          </div>
        )}
      </fieldset>

      <div className="grid justify-items-center gap-3 pb-2">
        <TastoTondo grande etichetta="Avvia Focus" onClick={() => onAvvia({ attivita: { esameId: scelta.esameId, argomento: scelta.argomento, bloccoId: scelta.bloccoId }, modo, obiettivoMin: modo === 'programmato' ? obiettivo : null, ciclo: modo === 'cicli' ? ciclo : null })}>
          <Icona nome="avvia" size={26} />
        </TastoTondo>
        <p className="text-dettaglio font-semibold text-focus-testo-2 numeri">Oggi hai già studiato {formatoDurata(d.registratoOggi)}</p>
      </div>

      <AnimatePresence>
        {foglio && (
          <Foglio titolo="Cosa studi?" onChiudi={() => setFoglio(false)}>
            <ScegliAttivita opzioni={opzioni} onScegli={(o) => { setScelta(o); if (o.minuti) setObiettivo(o.minuti); setFoglio(false); }} />
          </Foglio>
        )}
      </AnimatePresence>
    </div>
  );
}

function Attiva({ f, d, nomeDi }) {
  const s = f.sessione;
  const corrente = [...s.segmenti].reverse().find((x) => x.tipo === 'studio');
  const [foglio, setFoglio] = useState(false);
  useSchermoAcceso(s.stato === 'attiva');
  return (
    <div className="grid content-between gap-6">
      <div className="grid justify-items-center gap-1 pt-6 text-center">
        <h1 className="text-sezione font-[650] leading-snug">{nomeDi(corrente.esameId)}</h1>
        <p className="text-[0.9rem] text-focus-testo-2">
          <span className="font-semibold text-focus-accento">{corrente.argomento || 'Studio'}</span>
          {' · '}{s.ciclo ? `cicli ${formatoDurata(s.ciclo.studioMin)} + ${formatoDurata(s.ciclo.pausaMin)}` : s.obiettivoMin ? `obiettivo ${formatoDurata(s.obiettivoMin)}` : 'studio libero'} · dalle {oraDi(s.inizio)}
        </p>
      </div>
      <Timer sessione={s} />
      <div className="grid gap-5">
        <div className="flex items-center justify-center gap-4">
          <TastoTondo etichetta="Cambia attività" onClick={() => setFoglio(true)}><Icona nome="cambia" /></TastoTondo>
          {s.stato === 'attiva'
            ? <TastoTondo grande etichetta="Pausa" onClick={f.pausa}><Icona nome="pausa" size={26} /></TastoTondo>
            : <TastoTondo grande etichetta="Riprendi" onClick={f.riprendi}><Icona nome="avvia" size={26} /></TastoTondo>}
          <TastoTondo etichetta="Termina sessione" onClick={f.termina}><Icona nome="ferma" size={18} /></TastoTondo>
        </div>
        <p className="text-center text-dettaglio font-semibold text-focus-testo-2 numeri">
          Salvata sul dispositivo alle {oraDi(s.ultimoSegno)}{s.cambi ? ` · ${s.cambi} ${s.cambi === 1 ? 'cambio' : 'cambi'} di attività` : ''}
        </p>
      </div>
      <AnimatePresence>
        {foglio && (
          <Foglio titolo="Passa a un'altra attività" onChiudi={() => setFoglio(false)}>
            <p className="text-dettaglio text-focus-testo-2">Il tempo fatto finora resta registrato su {nomeDi(corrente.esameId)}.</p>
            <ScegliAttivita opzioni={opzioniAttivita(d)} onScegli={(o) => { f.cambia({ esameId: o.esameId, argomento: o.argomento, bloccoId: o.bloccoId }); setFoglio(false); }} />
          </Foglio>
        )}
      </AnimatePresence>
    </div>
  );
}

function Assenza({ assenza, onRisposta }) {
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4">
      <div role="alertdialog" aria-modal="true" aria-labelledby="assenza-titolo" className="grid w-full max-w-[420px] gap-4 rounded-[28px] bg-[#1F2622] p-6 text-focus-testo">
        <h2 id="assenza-titolo" className="text-sezione font-[650]">Stavi studiando?</h2>
        <p className="text-focus-testo-2">
          L'app è rimasta chiusa per {formatoDurata(Math.round(assenza.assenzaMs / 60_000))}, dalle {oraDi(assenza.dalle)}. Il tempo non diventa studio da solo: dimmi tu.
        </p>
        <div className="grid gap-2">
          <Pulsante className="!bg-focus-accento !text-[#10271F]" onClick={() => onRisposta(true)}>Sì, conta come studio</Pulsante>
          <Pulsante variante="secondario" className="!text-focus-testo" onClick={() => onRisposta(false)}>No, metti in pausa da allora</Pulsante>
        </div>
      </div>
    </div>
  );
}

function Riepilogo({ f, nomeDi }) {
  const s = f.finita;
  const r = riepilogo(s);
  const blocchi = r.perAttivita.filter((a) => a.bloccoId && a.minuti > 0);
  const [completati, setCompletati] = useState(() => blocchi.map((a) => a.bloccoId));
  const [conferma, setConferma] = useState(false);
  return (
    <div className="grid content-center gap-6">
      <div className="grid gap-1 pt-6 text-center">
        <h1 className="text-titolo font-[650]">Sessione finita</h1>
        <p className="text-focus-testo-2 numeri">dalle {oraDi(s.inizio)} alle {oraDi(s.fine)}</p>
      </div>
      <dl className="mx-auto grid w-full max-w-[420px] grid-cols-2 gap-3">
        <div className="grid gap-1 rounded-3xl bg-[var(--focus-tasto)] p-4">
          <dt className="text-dettaglio font-semibold text-focus-testo-2">Studio</dt>
          <dd className="m-0 font-display text-[2rem] font-semibold leading-none numeri">{formatoDurata(r.studioMin)}</dd>
        </div>
        <div className="grid gap-1 rounded-3xl bg-[var(--focus-tasto)] p-4">
          <dt className="text-dettaglio font-semibold text-focus-testo-2">{r.interruzioniMin ? 'Pause e assenze' : 'Pause'}</dt>
          <dd className="m-0 font-display text-[2rem] font-semibold leading-none numeri">{formatoDurata(r.pausaMin + r.interruzioniMin)}</dd>
        </div>
      </dl>
      <div className="mx-auto grid w-full max-w-[420px] gap-2">
        <h2 className="font-sans text-[0.95rem] font-bold tracking-normal">Su cosa</h2>
        <ul className="m-0 grid list-none divide-y divide-white/10 p-0">
          {r.perAttivita.filter((a) => a.minuti > 0).map((a, i) => (
            <li key={i} className="flex items-center justify-between gap-3 py-2.5">
              <span className="grid"><span className="font-bold">{nomeDi(a.esameId)}</span><span className="text-dettaglio text-focus-testo-2">{a.argomento}</span></span>
              <span className="font-display font-semibold numeri">{formatoDurata(a.minuti)}</span>
            </li>
          ))}
        </ul>
        {blocchi.length > 0 && (
          <fieldset className="m-0 grid gap-1 border-0 p-0 pt-2">
            <legend className="pb-1 text-dettaglio text-focus-testo-2">Blocchi del piano finiti (i minuti contano comunque)</legend>
            {blocchi.map((a) => (
              <label key={a.bloccoId} className="flex min-h-11 items-center gap-3">
                <input type="checkbox" className="h-5 w-5 accent-[var(--focus-accento)]" checked={completati.includes(a.bloccoId)}
                  onChange={(e) => setCompletati((c) => (e.target.checked ? [...c, a.bloccoId] : c.filter((x) => x !== a.bloccoId)))} />
                <span>{nomeDi(a.esameId)} · {a.argomento}</span>
              </label>
            ))}
          </fieldset>
        )}
      </div>
      <div className="mx-auto grid w-full max-w-[420px] gap-2 pb-2">
        <Pulsante className="!bg-focus-accento !text-[#10271F]" onClick={() => f.registra(completati)}>
          {r.studioMin > 0 ? `Registra ${formatoDurata(r.studioMin)} di studio` : 'Chiudi'}
        </Pulsante>
        {r.studioMin > 0 && (conferma
          ? <Pulsante variante="secondario" className="!text-recupero" onClick={f.scarta}>Sì, non registrare niente</Pulsante>
          : <Pulsante variante="testo" className="!text-focus-testo-2" onClick={() => setConferma(true)}>Non registrare</Pulsante>)}
      </div>
    </div>
  );
}

export function Focus({ f, d, nomeDi, onEsci }) {
  const ridotto = useReducedMotion();
  return (
    <main className="fixed inset-0 z-30 grid grid-rows-[auto_1fr] overflow-y-auto bg-focus-fondo pb-[max(16px,env(safe-area-inset-bottom))] pt-[env(safe-area-inset-top)] text-focus-testo" aria-label="Focus">
      {/* Entrando in Focus si accende la luce della sala lettura; il contenuto è visibile da subito. */}
      <motion.div aria-hidden="true" className="sala-lettura pointer-events-none fixed inset-0 -z-10"
        variants={luceFocus} initial={ridotto ? false : 'iniziale'} animate="visibile" />
      <div className="gutter flex h-14 items-center">
        <button type="button" onClick={onEsci} className="inline-flex h-11 items-center gap-1 rounded-full pr-3 text-[0.9rem] font-semibold text-focus-testo-2">
          <Icona nome="indietro" size={20} />{f.sessione ? 'Oggi · la sessione continua' : 'Oggi'}
        </button>
      </div>
      <div className="gutter mx-auto grid w-full max-w-[560px]">
        {f.finita ? <Riepilogo f={f} nomeDi={nomeDi} />
          : f.sessione ? <Attiva f={f} d={d} nomeDi={nomeDi} />
          : <Casa d={d} onAvvia={f.avvia} />}
      </div>
      {f.assenza && f.sessione && <Assenza assenza={f.assenza} onRisposta={f.rispondiAssenza} />}
    </main>
  );
}
