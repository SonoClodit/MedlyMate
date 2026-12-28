// Sala d'attesa della stanza di studio insieme, dentro Focus. In alto l'ospedale 3D di chi è nella stanza (all'inizio
// quello dell'host; quando entra qualcuno si vede il suo per qualche secondo), sotto chi c'è. L'host sceglie se la
// stanza è aperta agli amici o solo su invito, accoglie le richieste e avvia Focus per tutti; invita chiunque sia dentro.
// Pezzi in comune con la sessione aperta: InStanza.jsx. Dati e comandi: app/src/dati/stanze.js; regole: supabase/stanze.sql.
import { terrenoAttivo } from '../../dati/terreno.js';
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { statoDaProfilo } from '@core/gioco.js';
import { vistaMembri, MAX_MEMBRI, studioStanzaMs } from '@core/stanza.js';
import { STADI } from '@core/ospedale.js';
import { curvaUscita } from '@sistema/movimento.js';
import { Icona } from '../../componenti/Icona.jsx';
import { supporto, attive, attiva } from '../../dati/notifiche.js';
import { useOrologio } from '../../dati/tempo.js';
import { FPulsante, MarchioFocus, TastoEsci, cronometro } from './parti.jsx';
import { Accesso, FoglioStanza, Richieste, UscitaStanza, Volto } from './InStanza.jsx';
import { SceltaAttivita } from './Attivita.jsx';

const Ospedale3D = lazy(() => import('../../ospedale3d/Ospedale3D.jsx'));
const NUOVO_MS = 6000;

function Palco({ membri, scelto, onScegli, nuovo }) {
  const ridotto = useReducedMotion();
  const m = membri.find((x) => x.user_id === scelto) ?? membri[0];
  if (!m) return null;
  const stato = statoDaProfilo(m, { terreno: terrenoAttivo() });
  return (
    <section aria-label="Gli ospedali della stanza" className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-3">
      <div className="focus-scheda relative h-[min(30dvh,300px)] min-h-[210px] tablet:h-[min(40dvh,460px)] overflow-hidden rounded-foglio desktop:h-[min(58dvh,560px)]">
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-2/3 bg-[radial-gradient(ellipse_at_50%_0%,rgba(255,255,255,0.10),transparent_70%)]" />
        <Suspense fallback={null}>
          <Ospedale3D key={m.user_id} stato={stato} etichetta={`${stato.nome}, l’ospedale di ${m.nome_utente}: ${STADI[stato.indiceStadio].nome.toLowerCase()} con ${stato.reparti.length} reparti`} />
        </Suspense>
        <AnimatePresence>
          {nuovo === m.user_id && (
            <motion.p role="status" initial={ridotto ? { opacity: 0 } : { opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.3, ease: curvaUscita }}
              className="absolute left-4 top-4 inline-flex items-center gap-2 rounded-full bg-focus-accento px-3.5 py-1.5 text-[0.85rem] font-bold text-[#0B1511]">
              <Icona nome="amici" size={16} />{m.nome_utente} è entrato
            </motion.p>
          )}
        </AnimatePresence>
        <div className="pointer-events-none absolute inset-x-0 bottom-0 grid gap-0.5 bg-gradient-to-t from-[rgba(4,16,16,0.85)] to-transparent px-5 pb-4 pt-12">
          <p className="truncate text-[1.15rem] font-[650]">{stato.nome}</p>
          <p className="text-[0.85rem] text-focus-testo-2">di {m.nome_utente}{m.livello ? ` · livello ${m.livello}` : ''} · {STADI[stato.indiceStadio].nome}</p>
        </div>
      </div>
      <ul className="m-0 flex list-none gap-2 overflow-x-auto p-0 pb-1" aria-label="Chi è nella stanza">
        {membri.map((x) => (
          <li key={x.user_id} className="shrink-0">
            <button type="button" aria-pressed={x.user_id === m.user_id} onClick={() => onScegli(x.user_id)}
              aria-label={`${x.nome_utente}, ${x.stato.toLowerCase()}: mostra il suo ospedale`}
              className={`focus-premi flex h-14 items-center gap-2.5 rounded-full pl-1.5 pr-4 transition-colors ${x.user_id === m.user_id ? 'bg-white/[0.10] shadow-[inset_0_0_0_1px_var(--focus-accento)]' : 'shadow-[inset_0_0_0_1px_var(--focus-linea)] hover:bg-white/5'}`}>
              <Volto m={x} size={42} selezionato={x.user_id === m.user_id} />
              <span className="grid text-left leading-tight">
                <span className="text-[0.92rem] font-bold">{x.nome_utente}</span>
                <span className="text-[0.75rem] text-focus-testo-2">{x.stato}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

// Avvisi push: chi non li ha accesi non sa quando lo invitano o quando la stanza parte
function Notifiche() {
  const s = supporto();
  const [accese, setAccese] = useState(true);
  const [errore, setErrore] = useState(null);
  useEffect(() => { attive().then(setAccese); }, []);
  if (accese) return null;
  return (
    <div className="grid gap-2 rounded-scheda bg-white/[0.05] p-4">
      <p className="flex gap-2 text-[0.88rem] text-focus-testo-2"><Icona nome="info" size={16} className="mt-0.5 shrink-0 text-focus-accento-2" />
        <span>{s === 'aggiungi-home' ? 'Su iPhone e iPad gli avvisi arrivano solo con MedlyMate aggiunta alla schermata Home: aprila da lì e attivali.'
          : s === 'no' ? 'Questo browser non riceve avvisi: tieni aperta l’app per sapere quando si parte.'
          : 'Attiva gli avvisi: saprai quando ti invitano, quando qualcuno chiede di entrare e quando la sessione parte.'}</span></p>
      {s === 'si' && <div><FPulsante variante="secondario" className="!h-11" onClick={async () => { const r = await attiva(); setAccese(r.ok); setErrore(r.ok ? null : r.errore); r.pronto?.then((f) => { if (!f.ok) { setAccese(false); setErrore(f.errore); } }); }}><Icona nome="campana" size={16} />Attiva gli avvisi</FPulsante></div>}
      {errore && <p role="alert" className="text-[0.85rem] font-semibold text-[#FF8F5E]">{errore}</p>}
    </div>
  );
}

export function Stanza({ stanza, d, storico, nomeDi, io, attivita, onAttivita, onEsci, onComanda, onEsciStanza, onRientra, onDetto }) {
  const ridotto = useReducedMotion();
  const ora = useOrologio(1000);
  const s = stanza.stato;
  const adesso = ora + (stanza.scarto ?? 0);
  const membri = vistaMembri(s?.membri ?? [], adesso);
  const host = membri.find((m) => m.host);
  const sonoHost = s?.io === 'host';
  const [scelto, setScelto] = useState(null);
  const [nuovo, setNuovo] = useState(null);
  const [foglio, setFoglio] = useState(false);
  const [foglioStanza, setFoglioStanza] = useState(false);
  const [uscita, setUscita] = useState(false);
  const [inCorso, setInCorso] = useState(false);
  const [errore, setErrore] = useState(null);

  // chi entra: si mostra il suo ospedale per qualche secondo, poi si torna a quello scelto prima
  const prima = useRef(null);
  const ids = membri.map((m) => m.user_id).join(',');
  useEffect(() => {
    const ora2 = new Set(membri.map((m) => m.user_id));
    if (prima.current) {
      const arrivato = membri.find((m) => !prima.current.has(m.user_id) && m.user_id !== io);
      if (arrivato) {
        setNuovo(arrivato.user_id);
        const t = setTimeout(() => setNuovo(null), NUOVO_MS);
        prima.current = ora2;
        return () => clearTimeout(t);
      }
    }
    prima.current = ora2;
    return undefined;
  }, [ids]); // eslint-disable-line react-hooks/exhaustive-deps
  const mostrato = nuovo ?? (membri.some((m) => m.user_id === scelto) ? scelto : host?.user_id);

  const comanda = async (fn) => {
    setErrore(null); setInCorso(true);
    try { await fn(); } catch (e) { setErrore(e?.message ?? 'Non riesco a raggiungere la stanza: riprova'); }
    setInCorso(false);
  };

  if (!s) {
    return (
      <div className="mx-auto grid min-h-dvh w-full max-w-[1180px] content-start gap-6 pb-[max(20px,env(safe-area-inset-bottom))] pt-[max(14px,env(safe-area-inset-top))] gutter">
        <header className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3"><div className="min-w-0"><MarchioFocus /></div><div className="col-start-3 flex justify-end"><TastoEsci onClick={onEsci} /></div></header>
        <div className="grid gap-3 pt-8" aria-busy={!stanza.chiusa}>
          <h1 className="text-[clamp(1.8rem,5vw,2.6rem)] font-[650] leading-tight" role="status">{stanza.chiusa ? 'La stanza è chiusa' : 'Entro nella stanza…'}</h1>
          {stanza.chiusa && <><p className="text-focus-testo-2">È stata chiusa o non ci sei più dentro. Puoi aprirne una tua e invitare chi vuoi.</p><div><FPulsante onClick={onEsciStanza}>Torna a Focus</FPulsante></div></>}
        </div>
      </div>
    );
  }

  const inStudio = s.fase === 'studio' || s.fase === 'pausa';
  const solo = membri.length === 1;
  const avvia = (className) => (
    <FPulsante variante={solo ? 'secondario' : 'principale'} className={`h-14 w-full text-[1rem] ${className}`} disabled={inCorso} onClick={() => comanda(() => onComanda('avvia'))}>
      <Icona nome="avvia" size={18} />{solo ? 'Inizia da solo' : 'Inizia per tutti'}
    </FPulsante>
  );
  const entra = (i) => (ridotto ? {} : { initial: { opacity: 0, y: 10 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.32, ease: curvaUscita, delay: [0.04, 0.1, 0.16, 0.22][i] } });

  return (
    <div className="mx-auto grid min-h-dvh w-full max-w-[1180px] grid-cols-[minmax(0,1fr)] grid-rows-[auto_1fr] gap-5 pb-[max(20px,env(safe-area-inset-bottom))] pt-[max(14px,env(safe-area-inset-top))] gutter">
      <header className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3">
        <div className="min-w-0"><MarchioFocus piccolo /></div>
        <span className={`inline-flex h-8 items-center gap-2 whitespace-nowrap rounded-full px-3 text-[0.75rem] font-bold shadow-[inset_0_0_0_1px_var(--focus-linea)] ${stanza.collegato ? 'text-focus-accento' : 'text-focus-testo-2'}`}
          title={stanza.collegato ? 'Collegata in tempo reale' : 'Si aggiorna ogni pochi secondi'}>
          <span className={`h-2 w-2 rounded-full ${stanza.collegato ? 'bg-focus-accento focus-respiro' : 'bg-focus-testo-2'}`} aria-hidden="true" />
          {stanza.collegato ? 'In diretta' : 'Collegamento…'}
        </span>
        <div className="col-start-3 flex justify-end"><TastoEsci onClick={onEsci} sessione resta="resti nella stanza" /></div>
      </header>

      <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-6 desktop:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] desktop:items-start desktop:gap-10">
        <motion.div className="min-w-0" {...entra(0)}>
          <Palco membri={membri} scelto={mostrato} onScegli={(id) => { setScelto(id); setNuovo(null); }} nuovo={nuovo} />
        </motion.div>

        <div className="grid min-w-0 content-start gap-5">
          <motion.div className="grid gap-1" {...entra(1)}>
            <h1 className="text-[clamp(1.8rem,5vw,2.5rem)] font-[650] leading-[1.08]">{sonoHost ? 'La tua stanza' : `La stanza di ${host?.nome_utente ?? ''}`}</h1>
            <p className="text-focus-testo-2 numeri" role="status">
              {inStudio ? `${s.fase === 'pausa' ? 'In pausa' : 'Si studia'} da ${cronometro(studioStanzaMs(s, adesso))}` : 'Sala d’attesa'} · {membri.length} di {MAX_MEMBRI}
            </p>
            <div className="grid grid-cols-2 gap-2.5 pt-2.5">
              <FPulsante variante={solo ? 'principale' : 'secondario'} className="w-full !px-3" onClick={() => setFoglioStanza(true)}><Icona nome="piu" size={18} />Invita amici</FPulsante>
              <FPulsante variante="secondario" className="w-full !px-3" onClick={() => setUscita(true)}><Icona nome="esci" size={18} />Esci<span className="sr-only"> dalla stanza</span></FPulsante>
            </div>
          </motion.div>

          {sonoHost && <Richieste richieste={s.richieste ?? []} onRispondi={(u, si) => comanda(() => stanza.rispondi(u, si))} />}

          <motion.section {...entra(2)} aria-labelledby="cosa-studi" className="focus-scheda grid gap-3 rounded-foglio p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="grid min-w-0 gap-0.5">
                <h2 id="cosa-studi" className="font-sans text-[0.85rem] font-bold tracking-normal text-focus-testo-2">Tu studi</h2>
                <p className="line-clamp-2 text-[1.15rem] font-[650] leading-tight">{attivita?.esameId ? nomeDi(attivita.esameId) : 'Scegli cosa studiare'}</p>
                {attivita?.argomento && <p className="truncate text-[0.88rem] text-focus-testo-2">{attivita.argomento}</p>}
              </div>
              <FPulsante variante="secondario" className="!h-11 shrink-0 !px-4" onClick={() => setFoglio(true)}><Icona nome="cambia" size={16} />Cambia</FPulsante>
            </div>
            <p className="text-[0.82rem] text-focus-testo-2">Ognuno sceglie la sua materia, anche diversa dagli altri: in comune ci sono il tempo, le pause e la fine.</p>

            {sonoHost && !inStudio && avvia('max-desktop:hidden')}
            {!sonoHost && !inStudio && (
              <p className="flex items-center gap-2.5 rounded-scheda bg-white/[0.05] px-4 py-3 text-[0.92rem]">
                <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-focus-accento focus-respiro" aria-hidden="true" />
                <span>Si parte quando {host?.nome_utente} avvia la sessione: inizierete tutti insieme.</span>
              </p>
            )}
            {inStudio && (
              <div className="grid gap-2.5">
                <p className="text-[0.92rem] text-focus-testo-2">Hai già chiuso la tua parte di questo turno. Se rientri, conta da adesso.</p>
                <FPulsante className="w-full" onClick={onRientra}><Icona nome="avvia" size={18} />Rientra nel turno</FPulsante>
                {/* la guida è passata a chi aveva già finito: qualcuno deve poter fermare il turno */}
                {sonoHost && <FPulsante variante="secondario" className="w-full" disabled={inCorso} onClick={() => comanda(() => onComanda('termina'))}><Icona nome="ferma" size={18} />Termina il turno per tutti</FPulsante>}
              </div>
            )}
            {errore && <p role="alert" className="text-[0.88rem] font-semibold text-[#FF8F5E]">{errore}</p>}
          </motion.section>

          {sonoHost && (
            <motion.div {...entra(3)} className="focus-scheda grid gap-6 rounded-foglio p-5">
              <Accesso valore={s.accesso} onCambia={(v) => comanda(() => stanza.accesso(v))} />
            </motion.div>
          )}
          <Notifiche />

        </div>
      </div>

      {/* telefono e iPad: l'avvio resta sotto il pollice mentre si scorre */}
      {sonoHost && !inStudio && (
        <div className="sticky bottom-0 z-20 -mx-4 bg-[linear-gradient(to_top,var(--focus-fondo)_72%,transparent)] px-4 pb-[max(8px,env(safe-area-inset-bottom))] pt-6 desktop:hidden">
          <div className="mx-auto max-w-[560px]">{avvia('')}</div>
        </div>
      )}

      <AnimatePresence>
        {foglio && (
          <SceltaAttivita titolo="Cosa studi?" d={d} storico={storico} attuale={attivita} onChiudi={() => setFoglio(false)}
            onScegli={(o) => { onAttivita({ esameId: o.esameId, argomento: o.argomento, bloccoId: o.bloccoId }); setFoglio(false); }} />
        )}
        {foglioStanza && <FoglioStanza stanza={stanza} membri={membri} onChiudi={() => setFoglioStanza(false)} onEsci={() => { setFoglioStanza(false); setUscita(true); }} />}
        {uscita && <UscitaStanza stanza={stanza} membri={membri} adesso={adesso} onChiudi={() => setUscita(false)} onUscito={(t) => t && onDetto?.(t)} />}
      </AnimatePresence>
    </div>
  );
}
