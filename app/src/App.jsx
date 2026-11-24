// Guscio dell'app: Oggi, Planner, Focus (PRD, Note di adozione 6). Navigazione a hash.
import { useEffect, useState } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import { nomeLeggibile } from '@core/testi.js';
import { tempi } from '@core/focus.js';
import { schermata } from '@sistema/movimento.js';
import { useGiornata } from './dati/useGiornata.js';
import { useFocus } from './dati/useFocus.js';
import { oggiLocale, oraLocale, useOrologio } from './dati/tempo.js';
import { CHIAVI, leggi, scrivi } from './dati/archivio.js';
import { APP_ATTUALE } from './dati/config.js';
import { Icona, Monogramma } from './componenti/Icona.jsx';
import { Oggi, Libretto } from './schermate/Oggi.jsx';
import { Focus, cronometro } from './schermate/Focus.jsx';

const VISTE = [
  { id: 'oggi', nome: 'Oggi', icona: 'oggi' },
  { id: 'planner', nome: 'Planner', icona: 'planner' },
  { id: 'focus', nome: 'Focus', icona: 'focus' },
];
const vistaDa = (hash) => (VISTE.some((v) => v.id === hash.slice(1)) ? hash.slice(1) : 'oggi');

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

function Navigazione({ vista }) {
  return (
    <>
      <nav aria-label="Principale" className="vetro bordo-sottile fixed inset-x-3.5 bottom-[max(14px,env(safe-area-inset-bottom))] z-20 mx-auto grid h-16 max-w-[420px] grid-cols-3 rounded-full p-1.5 shadow-scheda desktop:hidden">
        {VISTE.map((v) => (
          <a key={v.id} href={`#${v.id}`} aria-current={vista === v.id ? 'page' : undefined}
            className={`grid place-content-center justify-items-center gap-0.5 rounded-full text-[0.7rem] font-bold no-underline ${vista === v.id ? 'bg-superficie-2 text-azione' : 'text-testo-3'}`}>
            <Icona nome={v.icona} size={20} />{v.nome}
          </a>
        ))}
      </nav>
      <nav aria-label="Principale" className="hidden desktop:sticky desktop:top-0 desktop:flex desktop:h-dvh desktop:w-60 desktop:shrink-0 desktop:flex-col desktop:gap-1 desktop:border-r desktop:border-linea desktop:p-5">
        <div className="mb-6 px-2 py-1"><Marchio /></div>
        {VISTE.map((v) => (
          <a key={v.id} href={`#${v.id}`} aria-current={vista === v.id ? 'page' : undefined}
            className={`flex h-11 items-center gap-3 rounded-full px-4 text-[0.95rem] font-semibold no-underline ${vista === v.id ? 'bg-superficie-2 text-azione' : 'text-testo-2 hover:bg-superficie'}`}>
            <Icona nome={v.icona} size={20} />{v.nome}
          </a>
        ))}
        <div className="mt-auto flex items-center justify-between px-2">
          <a href={`${APP_ATTUALE}#profilo`} className="text-dettaglio font-semibold">Profilo</a>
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

function Planner({ d }) {
  return (
    <div className="grid gap-4">
      <header className="grid gap-1 pt-2">
        <h1 className="text-titolo font-[650]">Planner</h1>
        <p className="max-w-[60ch] text-[0.95rem] text-testo-2">
          Tutti gli esami del tuo anno con le ore fatte, quelle già nel piano e quelle che mancano. Calendario, programmi e attività arrivano qui nei prossimi passi; per ora appelli e impostazioni si cambiano nell'app attuale.
        </p>
        <p className="flex flex-wrap gap-x-4 pt-1 text-[0.9rem] font-semibold">
          <a href={`${APP_ATTUALE}#esami`}>Appelli ed esami</a><a href={`${APP_ATTUALE}#settimana`}>Settimana</a><a href={`${APP_ATTUALE}#profilo`}>Profilo</a>
        </p>
      </header>
      <Libretto esami={d.esami} />
    </div>
  );
}

export default function App() {
  const vista = useVista();
  const ora = useOrologio(60_000);
  const oggi = oggiLocale(new Date(ora));
  const oraMin = oraLocale(new Date(ora));
  const d = useGiornata(oggi);
  const f = useFocus();
  const ridotto = useReducedMotion();
  const nomeDi = (id) => nomeLeggibile(d.calcolo.esami.find((e) => e.id === id)?.nome ?? id ?? 'Studio');

  useEffect(() => { document.title = `${VISTE.find((v) => v.id === vista).nome} · MedlyMate`; }, [vista]);

  // "Avvia Focus" da Oggi: la sessione parte subito sul blocco scelto, con il suo tempo come obiettivo.
  const avviaDaOggi = ({ esameId, argomento, bloccoId, minuti }) => {
    if (!leggi(CHIAVI.focus, null)) f.avvia({ attivita: { esameId, argomento, bloccoId }, modo: 'programmato', obiettivoMin: minuti });
    location.hash = '#focus';
  };

  if (vista === 'focus') return <Focus f={f} d={d} nomeDi={nomeDi} onEsci={() => { location.hash = '#oggi'; }} />;

  return (
    <div className="min-h-dvh desktop:flex">
      <Navigazione vista={vista} />
      <div className="min-w-0 flex-1">
        <div className="gutter flex h-14 items-center justify-between desktop:hidden">
          <Marchio /><TastoTema />
        </div>
        <AnimatePresence mode="wait" initial={false}>
          <motion.main key={vista} id="contenuto" tabIndex={-1}
            initial={ridotto ? schermata.ridotto : schermata.iniziale} animate={ridotto ? schermata.ridotto : schermata.visibile} exit={{ opacity: 0, transition: { duration: 0.12 } }}
            className="gutter mx-auto w-full max-w-[1080px] pb-[calc(120px+env(safe-area-inset-bottom))] outline-none desktop:pt-8 desktop:pb-16">
            {vista === 'oggi' ? <Oggi d={d} oggi={oggi} oraMin={oraMin} onAvvia={avviaDaOggi} inCorso={Boolean(f.sessione)} /> : <Planner d={d} />}
          </motion.main>
        </AnimatePresence>
      </div>
      {f.sessione && <PillolaFocus sessione={f.sessione} nomeDi={nomeDi} />}
    </div>
  );
}
