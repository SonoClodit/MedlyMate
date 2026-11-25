// Guscio dell'app: Ospedale, Oggi, Planner, Focus (PRD, note di adozione 6 e 9). Navigazione a hash.
// L'ospedale è la pagina iniziale; se lo studente spegne il gioco dal Profilo, si parte da Oggi.
import { useEffect, useState } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import { nomeLeggibile } from '@core/testi.js';
import { tempi } from '@core/focus.js';
import { schermata } from '@sistema/movimento.js';
import { useGiornata } from './dati/useGiornata.js';
import { useFocus } from './dati/useFocus.js';
import { oggiLocale, oraLocale, useOrologio } from './dati/tempo.js';
import { usePercorso } from './dati/percorso.js';
import { FestaPercorso } from './componenti/Percorso.jsx';
import { Saldo } from './componenti/Moneta.jsx';
import { Ospedale, useOspedale } from './schermate/Ospedale.jsx';
import { FoglioCheckin } from './componenti/Checkin.jsx';
import { serveCheckin } from '@core/giorno.js';
import { CHIAVI, leggi, scrivi } from './dati/archivio.js';
import { Icona, Monogramma } from './componenti/Icona.jsx';
import { Oggi } from './schermate/Oggi.jsx';
import { Pulsante } from './componenti/base.jsx';
import { Focus } from './schermate/focus/index.jsx';
import { cronometro } from './schermate/focus/parti.jsx';
import { Accesso, NuovaPassword } from './schermate/Accesso.jsx';
import { Configurazione } from './schermate/Configurazione.jsx';
import { Esami } from './schermate/Esami.jsx';
import { Profilo } from './schermate/Profilo.jsx';
import { Settimana } from './schermate/Settimana.jsx';
import { FoglioInstalla, PromemoriaInstalla, usaProposta } from './componenti/Installa.jsx';
import { account, entra, esci, ascoltaDispositivo } from './dati/sincronia.js';
import { aggiornaOrari, orariDaAggiornare } from './dati/orari.js';
import { tokenDaHash } from '@core/account.js';
import { serveConfigurazione } from '@core/sincronia.js';
import { IMPOSTAZIONI_INIZIALI } from '@core/impostazioni.js';

const VISTE = [
  { id: 'ospedale', nome: 'Ospedale', icona: 'ospedale' },
  { id: 'oggi', nome: 'Oggi', icona: 'oggi' },
  { id: 'planner', nome: 'Planner', icona: 'planner' },
  { id: 'focus', nome: 'Focus', icona: 'focus' },
];
// Profilo non è nella navigazione principale: ci si arriva dalla testata o dalla barra laterale (PRD §3.1).
const TUTTE = [...VISTE.map((v) => v.id), 'profilo'];
const vistaDa = (hash) => { const v = hash.slice(1).split('-')[0]; return TUTTE.includes(v) ? v : 'ospedale'; }; // #profilo-percorso apre il Profilo su quella sezione

function useVista() {
  const [vista, setVista] = useState(() => vistaDa(location.hash));
  useEffect(() => {
    const cambia = () => setVista(vistaDa(location.hash));
    window.addEventListener('hashchange', cambia);
    return () => window.removeEventListener('hashchange', cambia);
  }, []);
  return vista;
}

const TEMI = ['auto', 'light', 'dark'];
const NOMI_TEMA = { auto: 'automatico', light: 'chiaro', dark: 'scuro' };
function TastoTema() {
  const [tema, setTema] = useState(() => document.documentElement.dataset.theme ?? 'auto');
  const prossimo = TEMI[(TEMI.indexOf(tema) + 1) % TEMI.length];
  return (
    <button type="button" onClick={() => { document.documentElement.dataset.theme = prossimo; scrivi(CHIAVI.tema, prossimo); setTema(prossimo); }}
      className="grid h-11 w-11 place-items-center rounded-full text-testo-2 hover:bg-superficie-2" aria-label={`Tema ${NOMI_TEMA[tema]}: passa a ${NOMI_TEMA[prossimo]}`}>
      <Icona nome="tema" />
    </button>
  );
}

function Marchio() {
  return (
    <span className="inline-flex items-center gap-2 text-testo">
      <Monogramma size={26} className="text-grafica" />
      <span className="font-sans text-[0.95rem] font-semibold tracking-[0.06em]">MEDLY<span className="text-grafica">MATE</span></span>
    </span>
  );
}

function Navigazione({ vista, gioco = true, saldo = null }) {
  const viste = gioco ? VISTE : VISTE.filter((v) => v.id !== 'ospedale');
  return (
    <>
      <nav aria-label="Principale" className="vetro bordo-sottile fixed inset-x-3.5 bottom-[max(14px,env(safe-area-inset-bottom))] z-20 mx-auto grid h-16 max-w-[440px] rounded-full p-1.5 shadow-scheda desktop:hidden" style={{ gridTemplateColumns: `repeat(${viste.length}, minmax(0, 1fr))` }}>
        {viste.map((v) => (
          <a key={v.id} href={`#${v.id}`} aria-current={vista === v.id ? 'page' : undefined}
            className={`grid place-content-center justify-items-center gap-0.5 rounded-full text-[0.7rem] font-bold no-underline ${vista === v.id ? 'bg-superficie-2 text-azione' : 'text-testo-3'}`}>
            <Icona nome={v.icona} size={20} />{v.nome}
          </a>
        ))}
      </nav>
      <nav aria-label="Principale" className="hidden desktop:sticky desktop:top-0 desktop:flex desktop:h-dvh desktop:w-60 desktop:shrink-0 desktop:flex-col desktop:gap-1 desktop:border-r desktop:border-linea desktop:p-5">
        <div className="mb-4 px-2 py-1"><Marchio /></div>
        {saldo !== null && <div className="mb-4 px-1"><Saldo valore={saldo} /></div>}
        {viste.map((v) => (
          <a key={v.id} href={`#${v.id}`} aria-current={vista === v.id ? 'page' : undefined}
            className={`flex h-11 items-center gap-3 rounded-full px-4 text-[0.95rem] font-semibold no-underline ${vista === v.id ? 'bg-superficie-2 text-azione' : 'text-testo-2 hover:bg-superficie'}`}>
            <Icona nome={v.icona} size={20} />{v.nome}
          </a>
        ))}
        <div className="mt-auto flex items-center justify-between px-2">
          <a href="#profilo" aria-current={vista === 'profilo' ? 'page' : undefined}
            className={`flex h-11 items-center gap-2 rounded-full px-3 text-[0.95rem] font-semibold no-underline ${vista === 'profilo' ? 'bg-superficie-2 text-azione' : 'text-testo-2 hover:bg-superficie'}`}>
            <Icona nome="profilo" size={20} />Profilo
          </a>
          <TastoTema />
        </div>
      </nav>
    </>
  );
}

// Una sessione Focus aperta resta raggiungibile da ogni pagina (PRD §3.2).
function PillolaFocus({ sessione, nomeDi }) {
  const ora = useOrologio(1000);
  const ridotto = useReducedMotion();
  const corrente = [...sessione.segmenti].reverse().find((x) => x.tipo === 'studio');
  return (
    <motion.a href="#focus" initial={ridotto ? false : { y: 24, opacity: 0 }} animate={{ y: 0, opacity: 1 }}
      className="vetro bordo-sottile fixed inset-x-3.5 bottom-[calc(max(14px,env(safe-area-inset-bottom))+72px)] z-20 mx-auto flex h-12 max-w-[420px] items-center gap-3 rounded-full pl-4 pr-2 text-testo no-underline shadow-scheda desktop:bottom-6 desktop:left-auto desktop:right-6 desktop:mx-0 desktop:w-[340px]">
      <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${sessione.stato === 'attiva' ? 'bg-grafica' : 'bg-testo-3'}`} />
      <span className="min-w-0 flex-1 truncate text-[0.9rem] font-bold">{nomeDi(corrente.esameId)}{sessione.stato === 'pausa' ? ' · in pausa' : ''}</span>
      <span className="font-display font-semibold numeri">{cronometro(tempi(sessione, ora).studioMs)}</span>
      <span className="grid h-9 w-9 place-items-center rounded-full bg-azione text-su-azione"><Icona nome="freccia" size={16} /></span>
    </motion.a>
  );
}

const SCHEDE_PLANNER = [['settimana', 'Settimana'], ['esami', 'Esami']];
function Planner({ d, oggi }) {
  const [scheda, setScheda] = useState(() => { try { return localStorage.getItem('medlymate.schedaPlanner') === 'esami' ? 'esami' : 'settimana'; } catch { return 'settimana'; } });
  const scegli = (v) => { setScheda(v); try { localStorage.setItem('medlymate.schedaPlanner', v); } catch { /* solo per questa visita */ } };
  return (
    <div className="grid gap-5">
      <header className="flex flex-wrap items-end justify-between gap-3 pt-2">
        <h1 className="text-titolo font-[650]">Planner</h1>
        <div role="tablist" aria-label="Sezioni del Planner" className="grid grid-cols-2 gap-1 rounded-full bg-superficie-2 p-1">
          {SCHEDE_PLANNER.map(([v, n]) => (
            <button key={v} type="button" role="tab" id={`tab-${v}`} aria-selected={scheda === v} aria-controls={`pannello-${v}`} onClick={() => scegli(v)}
              className={`h-11 rounded-full px-5 text-[0.9rem] font-bold ${scheda === v ? 'bg-azione text-su-azione' : 'text-testo-2'}`}>{n}</button>
          ))}
        </div>
      </header>
      <div role="tabpanel" id={`pannello-${scheda}`} aria-labelledby={`tab-${scheda}`}>
        {scheda === 'settimana' ? <Settimana d={d} oggi={oggi} /> : <Esami d={d} oggi={oggi} />}
      </div>
    </div>
  );
}

function AppPrincipale({ onEsci }) {
  const vista = useVista();
  // vista 'ospedale' a gioco spento = Oggi
  const ora = useOrologio(60_000);
  const oggi = oggiLocale(new Date(ora));
  const oraMin = oraLocale(new Date(ora));
  const d = useGiornata(oggi);
  const f = useFocus();
  const ridotto = useReducedMotion();
  const nomeDi = (id) => nomeLeggibile(d.calcolo.esami.find((e) => e.id === id)?.nome ?? id ?? 'Studio');
  const percorso = usePercorso(d, oggi);
  const gioco = percorso.attivo;
  const ospedale = useOspedale(percorso);

  // Aggiungere alla Home: la prima volta (dopo accesso e configurazione) il foglio con le istruzioni si apre
  // da solo, poco dopo l'arrivo in Oggi; poi solo promemoria discreti in Oggi (regole in src/core/installa.js).
  const proposta = usaProposta({ configurato: Boolean(d.imp.configurato), oggi });
  const [foglioHome, setFoglioHome] = useState(null); // null | 'proposta' | 'profilo'
  // Check-in del mattino: si apre da solo la prima volta nel giorno (dopo la configurazione e con un appello),
  // prima delle 22; poi si cambia dal turno.
  const [checkin, setCheckin] = useState(false);
  const daChiedere = Boolean(d.imp.configurato) && d.conAppelli && oraMin < 22 * 60 && serveCheckin(d.imp.perGiorno, oggi);
  useEffect(() => {
    if (!daChiedere || vista === 'focus' || foglioHome) return undefined;
    const t = setTimeout(() => setCheckin(true), 600);
    return () => clearTimeout(t);
  }, [daChiedere, vista, foglioHome]);
  useEffect(() => {
    if (proposta.proposta !== 'primo' || vista !== 'oggi' || foglioHome) return undefined;
    const t = setTimeout(() => setFoglioHome('proposta'), 1200);
    return () => clearTimeout(t);
  }, [proposta.proposta, vista, foglioHome]);

  useEffect(() => { document.title = `${VISTE.find((v) => v.id === vista)?.nome ?? 'Profilo'} · MedlyMate`; }, [vista]);

  // "Avvia Focus" da Oggi: la sessione parte subito sul blocco scelto, con il suo tempo come obiettivo.
  const avviaDaOggi = ({ esameId, argomento, bloccoId, minuti }) => {
    if (!leggi(CHIAVI.focus, null)) f.avvia({ attivita: { esameId, argomento, bloccoId }, modo: 'programmato', obiettivoMin: minuti });
    location.hash = '#focus';
  };

  if (vista === 'focus') return <Focus f={f} d={d} nomeDi={nomeDi} onEsci={() => { location.hash = gioco ? '#ospedale' : '#oggi'; }} />;

  return (
    <div className="min-h-dvh desktop:flex">
      <Navigazione vista={vista} gioco={gioco} saldo={gioco ? ospedale.saldo : null} />
      <div className="min-w-0 flex-1">
        <div className="gutter flex h-14 items-center justify-between desktop:hidden">
          <Marchio />
          <span className="flex items-center gap-1">
            {gioco ? <Saldo valore={ospedale.saldo} /> : <TastoTema />}
            <a href="#profilo" aria-label="Profilo e impostazioni" aria-current={vista === 'profilo' ? 'page' : undefined}
              className={`grid h-11 w-11 place-items-center rounded-full ${vista === 'profilo' ? 'bg-superficie-2 text-azione' : 'text-testo-2 hover:bg-superficie-2'}`}>
              <Icona nome="profilo" size={22} />
            </a>
          </span>
        </div>
        <AnimatePresence mode="wait" initial={false}>
          <motion.main key={vista} id="contenuto" tabIndex={-1}
            initial={ridotto ? schermata.ridotto : schermata.iniziale} animate={ridotto ? schermata.ridotto : schermata.visibile} exit={{ opacity: 0, transition: { duration: 0.12 } }}
            className="gutter mx-auto w-full max-w-[1080px] pb-[calc(120px+env(safe-area-inset-bottom))] outline-none desktop:pt-8 desktop:pb-16">
            {vista === 'ospedale' && gioco ? (
              <Ospedale d={d} oggi={oggi} oraMin={oraMin} percorso={percorso} onCheckin={() => setCheckin(true)} onAvvia={(a) => avviaDaOggi({ esameId: a.esameId, argomento: a.etichetta, bloccoId: a.id, minuti: a.minuti })} />
            ) : vista === 'oggi' || vista === 'ospedale' ? (
              <div className="grid gap-4">
                {proposta.proposta === 'promemoria' && <div className="pt-2"><PromemoriaInstalla oggi={oggi} onApri={() => setFoglioHome('proposta')} /></div>}
                <Oggi d={d} oggi={oggi} oraMin={oraMin} onAvvia={avviaDaOggi} inCorso={Boolean(f.sessione)} percorso={percorso} onCheckin={() => setCheckin(true)} />
              </div>
            ) : vista === 'profilo' ? <Profilo onEsci={onEsci} installata={proposta.installata} onIstruzioniHome={() => setFoglioHome('profilo')} percorso={percorso} oggi={oggi} /> : <Planner d={d} oggi={oggi} />}
          </motion.main>
        </AnimatePresence>
      </div>
      {f.sessione && <PillolaFocus sessione={f.sessione} nomeDi={nomeDi} />}
      <FestaPercorso p={percorso} nomeDi={nomeDi} />
      <AnimatePresence>{checkin && !foglioHome && <FoglioCheckin d={d} oggi={oggi} onChiudi={() => setCheckin(false)} />}</AnimatePresence>
      <AnimatePresence>{foglioHome && <FoglioInstalla oggi={oggi} conScelte={foglioHome === 'proposta'} onChiudi={() => setFoglioHome(null)} />}</AnimatePresence>
    </div>
  );
}

// Fasi dell'app: caricamento → accesso | nuova password | configurazione | app.
export default function App() {
  const [fase, setFase] = useState('caricamento');
  const [esitoAccesso, setEsitoAccesso] = useState(null);

  const dopoAccesso = async () => {
    setFase('caricamento');
    const r = await entra();
    if (!r.ok) { setEsitoAccesso({ errore: r.errore }); setFase('accesso'); return; }
    const imp = { ...IMPOSTAZIONI_INIZIALI, ...leggi(CHIAVI.impostazioni, {}) };
    setFase(serveConfigurazione(imp) ? 'configurazione' : 'app');
    if (orariDaAggiornare()) aggiornaOrari({ silenzioso: true });
  };

  // Avvio: link dalle email di Supabase (#access_token=…), sessione salvata, oppure accesso.
  useEffect(() => {
    const avvia = async () => {
      const daLink = tokenDaHash(location.hash);
      if (daLink) {
        history.replaceState(null, '', `${location.pathname}${location.search}`);
        if (daLink.errore) { setEsitoAccesso({ errore: daLink.errore }); setFase('accesso'); return; }
        try { await account.sessioneDaLink(daLink); } catch (e) { setEsitoAccesso({ errore: e.message }); setFase('accesso'); return; }
        if (daLink.type === 'recovery') { setFase('nuova-password'); return; }
      }
      if (!account.utente()) { setFase('accesso'); return; }
      await dopoAccesso();
    };
    avvia();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Con l'app aperta: sincronizzazione continua con l'account (src/dati/sincronia.js) e orari ogni 6 ore.
  useEffect(() => {
    if (fase !== 'app') return undefined;
    const smetti = ascoltaDispositivo();
    const visibile = () => { if (document.visibilityState === 'visible' && orariDaAggiornare()) aggiornaOrari({ silenzioso: true }); };
    document.addEventListener('visibilitychange', visibile);
    return () => { smetti(); document.removeEventListener('visibilitychange', visibile); };
  }, [fase]);

  const onEsci = async () => {
    await esci();
    setEsitoAccesso({ ok: 'Sei uscito. I tuoi dati restano nel tuo account' });
    history.replaceState(null, '', `${location.pathname}${location.search}`);
    setFase('accesso');
  };

  if (fase === 'caricamento') {
    return (
      <main className="grid min-h-dvh place-items-center" aria-busy="true" aria-label="Caricamento">
        <Monogramma size={56} className="text-grafica" />
      </main>
    );
  }
  if (fase === 'accesso') return <Accesso esitoIniziale={esitoAccesso} onEntrato={() => { setEsitoAccesso(null); dopoAccesso(); }} />;
  if (fase === 'nuova-password') return <NuovaPassword onFatto={() => dopoAccesso()} />;
  if (fase === 'configurazione') return <Configurazione onFinita={() => { location.hash = '#oggi'; setFase('app'); }} />;
  return <AppPrincipale onEsci={onEsci} />;
}
