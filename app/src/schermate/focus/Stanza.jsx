// Sala d'attesa della stanza di studio insieme, dentro Focus. In alto l'ospedale 3D di chi è nella stanza (all'inizio
// quello dell'host; quando entra qualcuno si vede il suo per qualche secondo), sotto chi c'è. L'host sceglie se la
// stanza è aperta agli amici o solo su invito, accoglie le richieste, invita e avvia Focus per tutti.
// Dati e comandi: app/src/dati/stanze.js; regole: supabase/stanze.sql.
import { terrenoAttivo } from '../../dati/terreno.js';
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { statoDaProfilo } from '@core/gioco.js';
import { vistaMembri, MAX_MEMBRI, studioStanzaMs } from '@core/stanza.js';
import { STADI } from '@core/ospedale.js';
import { curvaUscita } from '@sistema/movimento.js';
import { Icona } from '../../componenti/Icona.jsx';
import { leMieAmicizie } from '../../dati/gioco.js';
import { supporto, attive, attiva } from '../../dati/notifiche.js';
import { useOrologio } from '../../dati/tempo.js';
import { FPulsante, MarchioFocus, TastoEsci, Conferma, cronometro } from './parti.jsx';
import { SceltaAttivita } from './Attivita.jsx';

const Ospedale3D = lazy(() => import('../../ospedale3d/Ospedale3D.jsx'));
const NUOVO_MS = 6000;

export const iniziale = (nome = '?') => nome.trim().charAt(0).toUpperCase() || '?';

// Cerchio con l'iniziale; il puntino dice se ha l'app aperta adesso
export function Volto({ m, size = 40, selezionato = false }) {
  return (
    <span className={`relative grid shrink-0 place-items-center rounded-full font-display font-semibold ${selezionato ? 'bg-focus-accento text-[#0B1511]' : 'bg-white/[0.08] text-focus-testo'} ${m.finito && !selezionato ? 'opacity-55' : ''}`}
      style={{ width: size, height: size, fontSize: size * 0.42 }} aria-hidden="true">
      {iniziale(m.nome_utente)}
      <span className={`absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-[var(--focus-fondo,#071A1A)] ${m.collegato && !m.finito ? 'bg-focus-accento' : 'bg-focus-testo-2/60'}`} />
    </span>
  );
}

function Palco({ membri, scelto, onScegli, nuovo }) {
  const ridotto = useReducedMotion();
  const m = membri.find((x) => x.user_id === scelto) ?? membri[0];
  if (!m) return null;
  const stato = statoDaProfilo(m, { terreno: terrenoAttivo() });
  return (
    <section aria-label="Gli ospedali della stanza" className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-3">
      <div className="focus-scheda relative h-[min(46dvh,460px)] min-h-[260px] overflow-hidden rounded-foglio desktop:h-[min(58dvh,560px)]">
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

// Aperta / solo su invito (solo l'host)
function Accesso({ valore, onCambia }) {
  const voci = [['libero', 'Aperta agli amici', 'I tuoi amici la vedono ed entrano quando vogliono.'], ['inviti', 'Solo su invito', 'Entra chi inviti; gli altri amici chiedono e decidi tu.']];
  return (
    <fieldset className="m-0 grid gap-2.5 border-0 p-0">
      <legend className="mb-2.5 text-[0.85rem] font-bold text-focus-testo-2">Chi può entrare</legend>
      <div className="grid grid-cols-2 gap-1 rounded-full bg-[var(--focus-tasto)] p-1 shadow-[inset_0_0_0_1px_var(--focus-linea)]">
        {voci.map(([v, n]) => (
          <button key={v} type="button" aria-pressed={valore === v} onClick={() => valore !== v && onCambia(v)}
            className={`focus-premi h-11 rounded-full px-2 text-[0.88rem] font-bold transition-colors ${valore === v ? 'bg-focus-testo text-[#0B1511]' : 'text-focus-testo-2 hover:text-focus-testo'}`}>{n}</button>
        ))}
      </div>
      <p className="text-[0.85rem] text-focus-testo-2">{voci.find(([v]) => v === valore)?.[2]}</p>
    </fieldset>
  );
}

function Richieste({ richieste, onRispondi }) {
  if (!richieste.length) return null;
  return (
    <section aria-labelledby="richieste-stanza" className="grid gap-2">
      <h2 id="richieste-stanza" className="font-sans text-[0.85rem] font-bold tracking-normal text-focus-testo-2">Vogliono entrare</h2>
      <ul className="m-0 grid list-none gap-2 p-0">
        {richieste.map((r) => (
          <li key={r.user_id} className="flex items-center gap-3 rounded-scheda bg-white/[0.05] p-2 pl-3">
            <Volto m={{ ...r, collegato: true }} size={36} />
            <span className="min-w-0 flex-1 truncate font-bold">{r.nome_utente}</span>
            <FPulsante variante="testo" className="!h-11 !px-3" onClick={() => onRispondi(r.user_id, false)} aria-label={`Non far entrare ${r.nome_utente}`}>No</FPulsante>
            <FPulsante className="!h-11 !px-4" onClick={() => onRispondi(r.user_id, true)} aria-label={`Fai entrare ${r.nome_utente}`}>Fai entrare</FPulsante>
          </li>
        ))}
      </ul>
    </section>
  );
}

// Amici da invitare (solo l'host): chi è già dentro non compare; chi è invitato ha la spunta
function Invita({ dentro, invitati, onInvita }) {
  const [amici, setAmici] = useState(null);
  const [inviati, setInviati] = useState({});
  useEffect(() => { leMieAmicizie().then((r) => setAmici((r ?? []).filter((x) => x.stato === 'accettata'))).catch(() => setAmici([])); }, []);
  const lista = (amici ?? []).filter((a) => !dentro.has(a.user_id));
  return (
    <section aria-labelledby="invita-stanza" className="grid gap-2">
      <h2 id="invita-stanza" className="font-sans text-[0.85rem] font-bold tracking-normal text-focus-testo-2">Invita</h2>
      {amici === null ? <p className="text-[0.88rem] text-focus-testo-2">Carico i tuoi amici…</p>
        : !lista.length ? <p className="text-[0.88rem] text-focus-testo-2">{amici.length ? 'Tutti i tuoi amici sono già qui.' : 'Non hai ancora amici: aggiungili da Community.'}</p>
        : (
          <ul className="m-0 grid list-none gap-1 p-0">
            {lista.map((a) => {
              const fatto = invitati.includes(a.user_id) || inviati[a.user_id] === 'invitato';
              return (
                <li key={a.user_id} className="flex min-h-12 items-center gap-3">
                  <Volto m={{ ...a, collegato: false }} size={34} />
                  <span className="min-w-0 flex-1 truncate font-semibold">{a.nome_utente}</span>
                  <FPulsante variante={fatto ? 'testo' : 'secondario'} className="!h-11 !px-4" disabled={fatto || inviati[a.user_id] === 'invio'}
                    aria-label={fatto ? `${a.nome_utente} è invitato` : `Invita ${a.nome_utente}`}
                    onClick={() => { setInviati((x) => ({ ...x, [a.user_id]: 'invio' })); onInvita(a.user_id).then((r) => setInviati((x) => ({ ...x, [a.user_id]: r }))).catch(() => setInviati((x) => ({ ...x, [a.user_id]: null }))); }}>
                    {fatto ? <><Icona nome="spunta" size={16} />Invitato</> : 'Invita'}
                  </FPulsante>
                </li>
              );
            })}
          </ul>
        )}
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

export function Stanza({ stanza, d, storico, nomeDi, io, attivita, onAttivita, onEsci, onComanda, onEsciStanza, onRientra, sessioneSola }) {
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
          <h1 className="text-[clamp(1.8rem,5vw,2.6rem)] font-[650] leading-tight">{stanza.chiusa ? 'La stanza è chiusa' : 'Entro nella stanza…'}</h1>
          {stanza.chiusa && <><p className="text-focus-testo-2">Chi l’aveva aperta è uscito. Puoi aprirne una tua e invitare chi vuoi.</p><div><FPulsante onClick={onEsciStanza}>Torna a Focus</FPulsante></div></>}
        </div>
      </div>
    );
  }

  const inStudio = s.fase === 'studio' || s.fase === 'pausa';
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
        <div className="col-start-3 flex justify-end"><TastoEsci onClick={onEsci} /></div>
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
            {/* uscita ben visibile, con il bottone: non è più un testo in fondo alla pagina */}
            <div className="pt-2"><FPulsante variante="secondario" className="h-11" onClick={() => setUscita(true)}><Icona nome="esci" size={16} />Esci dalla stanza</FPulsante></div>
          </motion.div>

          <motion.section {...entra(2)} aria-labelledby="cosa-studi" className="focus-scheda grid gap-3 rounded-foglio p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="grid min-w-0 gap-0.5">
                <h2 id="cosa-studi" className="font-sans text-[0.85rem] font-bold tracking-normal text-focus-testo-2">Tu studi</h2>
                <p className="truncate text-[1.2rem] font-[650]">{attivita?.esameId ? nomeDi(attivita.esameId) : 'Scegli cosa studiare'}</p>
                {attivita?.argomento && <p className="truncate text-[0.88rem] text-focus-testo-2">{attivita.argomento}</p>}
              </div>
              <FPulsante variante="secondario" className="!h-11 shrink-0 !px-4" onClick={() => setFoglio(true)}><Icona nome="cambia" size={16} />Cambia</FPulsante>
            </div>
            <p className="text-[0.82rem] text-focus-testo-2">Ognuno sceglie la sua materia, anche diversa dagli altri: in comune ci sono il tempo, le pause e la fine.</p>

            {sonoHost && !inStudio && (
              <FPulsante className="h-14 w-full text-[1rem]" disabled={inCorso} onClick={() => comanda(() => onComanda('avvia'))}>
                <Icona nome="avvia" size={18} />Inizia per tutti
              </FPulsante>
            )}
            {!sonoHost && !inStudio && (
              <p className="flex items-center gap-2.5 rounded-scheda bg-white/[0.05] px-4 py-3 text-[0.92rem]">
                <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-focus-accento focus-respiro" aria-hidden="true" />
                <span>Si parte quando {host?.nome_utente} avvia la sessione: inizierete tutti insieme.</span>
              </p>
            )}
            {inStudio && sessioneSola && (
              <p className="text-[0.92rem] text-focus-testo-2">Hai una sessione da solo ancora aperta: chiudila per seguire la stanza.</p>
            )}
            {inStudio && !sessioneSola && (
              <div className="grid gap-2">
                <p className="text-[0.92rem] text-focus-testo-2">Questo turno l’hai già chiuso. Puoi rientrare: conta da adesso.</p>
                <div><FPulsante onClick={onRientra}><Icona nome="avvia" size={16} />Rientra nel turno</FPulsante></div>
              </div>
            )}
            {errore && <p role="alert" className="text-[0.88rem] font-semibold text-[#FF8F5E]">{errore}</p>}
          </motion.section>

          {sonoHost && (
            <motion.div {...entra(3)} className="focus-scheda grid gap-6 rounded-foglio p-5">
              <Richieste richieste={s.richieste ?? []} onRispondi={(u, si) => comanda(() => stanza.rispondi(u, si))} />
              <Accesso valore={s.accesso} onCambia={(v) => comanda(() => stanza.accesso(v))} />
              <Invita dentro={new Set(membri.map((m) => m.user_id))} invitati={s.invitati ?? []} onInvita={stanza.invita} />
            </motion.div>
          )}
          <Notifiche />

        </div>
      </div>

      <AnimatePresence>
        {foglio && (
          <SceltaAttivita titolo="Cosa studi?" d={d} storico={storico} attuale={attivita} onChiudi={() => setFoglio(false)}
            onScegli={(o) => { onAttivita({ esameId: o.esameId, argomento: o.argomento, bloccoId: o.bloccoId }); setFoglio(false); }} />
        )}
        {uscita && (
          <Conferma titolo="Uscire dalla stanza?" si="Esci" no="Resta" onNo={() => setUscita(false)} onSi={() => { setUscita(false); onEsciStanza(); }}>
            {sonoHost && membri.length > 1 ? `La guida passa a ${membri.find((m) => !m.host)?.nome_utente}.` : sonoHost ? 'Sei l’ultimo: la stanza si chiude.' : 'Potrai rientrare se la stanza è aperta o se ti invitano di nuovo.'}
          </Conferma>
        )}
      </AnimatePresence>
    </div>
  );
}
