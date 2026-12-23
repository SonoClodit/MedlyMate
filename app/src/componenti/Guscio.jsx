// Guscio dell'app senza barra laterale (Figma "Esami · Top Header"): in alto un'intestazione da 56 px con il marchio,
// il Dock a pillola con le cinque voci (la pillola attiva scivola con layoutId) e, a destra, ▶ Focus, i MedlyPoints, il
// tema e l'avatar del Profilo. Sotto 744 px resta la barra in alto compatta (marchio, ▶ Focus, avatar) e le cinque
// voci passano nel dock flottante in basso.
import { useLayoutEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { molle } from '@sistema/movimento.js';
import { Icona, Monogramma } from './Icona.jsx';
import { Indicatore } from './Indicatore.jsx';
import { Saldo } from './Moneta.jsx';
import { CampanellaNovita } from './Novita.jsx';
import { CHIAVI, scrivi } from '../dati/archivio.js';

// Gli id restano quelli di sempre (#oggi, #planner = Piano, #ospedale, #amici = Community) più il nuovo #esami.
export const VOCI = [
  { id: 'oggi', nome: 'Oggi', icona: 'oggi' },
  { id: 'planner', nome: 'Piano', icona: 'planner' },
  { id: 'esami', nome: 'Esami', icona: 'esami' },
  { id: 'ospedale', nome: 'Ospedale', icona: 'ospedale' },
  { id: 'amici', nome: 'Community', icona: 'amici' },
];
export const SOLO_GIOCO = ['ospedale', 'amici'];

// Pillola del dock: si muove solo dentro la barra. x e larghezza vengono dalla voce attiva (offsetLeft e offsetWidth nel
// contenitore della barra), non dalle coordinate della finestra: lo scorrimento della pagina non la tocca mai.
// Niente layoutId (che misura rispetto al viewport e, su Safari, con barra fixed/sticky, la faceva saltare in verticale).
const MOLLA_PILLOLA = { type: 'spring', stiffness: 450, damping: 32 };
function usaPillola(chiave) {
  const barra = useRef(null);
  const [riquadro, setRiquadro] = useState(null); // ultimo riquadro misurato, { x, w }
  const [presente, setPresente] = useState(false);
  useLayoutEffect(() => {
    const el = barra.current;
    if (!el) return undefined;
    const misura = () => {
      const voce = el.querySelector('[aria-current="page"]');
      if (!voce || !el.offsetWidth) { setPresente(false); return; }
      setRiquadro((r) => (r && r.x === voce.offsetLeft && r.w === voce.offsetWidth ? r : { x: voce.offsetLeft, w: voce.offsetWidth }));
      setPresente(true);
    };
    misura();
    const osserva = typeof ResizeObserver === 'function' ? new ResizeObserver(misura) : null;
    osserva?.observe(el); el.querySelectorAll('a').forEach((a) => osserva?.observe(a));
    window.addEventListener('resize', misura);
    return () => { osserva?.disconnect(); window.removeEventListener('resize', misura); };
  }, [chiave]);
  return { barra, riquadro, presente };
}
function Pillola({ riquadro, presente, className, raggio = 9999, inset = 0 }) {
  const ridotto = useReducedMotion();
  if (!riquadro) return null;
  return (
    <motion.span aria-hidden="true" initial={false} animate={{ x: riquadro.x, width: riquadro.w, opacity: presente ? 1 : 0 }}
      transition={ridotto ? { duration: 0 } : MOLLA_PILLOLA}
      className={`pointer-events-none absolute left-0 ${className}`} style={{ top: inset, bottom: inset, borderRadius: raggio }} />
  );
}

export function Marchio() {
  return (
    <span className="inline-flex items-center gap-2 text-testo">
      <Monogramma size={26} className="text-grafica" />
      {/* Su telefono resta solo il monogramma; la scritta c'è per chi usa lo schermo con la voce. */}
      <span className="sr-only font-sans text-[0.95rem] font-semibold tracking-[0.08em] tablet:not-sr-only">MEDLY<span className="text-marchio">MATE</span></span>
    </span>
  );
}

const TEMI = ['auto', 'light', 'dark'];
const NOMI_TEMA = { auto: 'automatico', light: 'chiaro', dark: 'scuro' };
function useTema() {
  const [tema, setTema] = useState(() => document.documentElement.dataset.theme ?? 'auto');
  const imposta = (v) => { document.documentElement.dataset.theme = v; scrivi(CHIAVI.tema, v); setTema(v); };
  const scuro = tema === 'dark' || (tema === 'auto' && window.matchMedia?.('(prefers-color-scheme: dark)').matches);
  return { tema, imposta, scuro };
}

// Interruttore Chiaro / Scuro (computer e iPad orizzontale): due bersagli da 44 px, la pillola scivola da una all'altra.
function TemaSegmentato() {
  const { imposta, scuro } = useTema();
  const ridotto = useReducedMotion();
  return (
    <div role="group" aria-label="Tema" className="flex h-11 items-center rounded-full bg-superficie-2 p-0">
      {[['light', 'oggi', 'Chiaro', !scuro], ['dark', 'luna', 'Scuro', scuro]].map(([v, icona, nome, on]) => (
        <motion.button key={v} type="button" onClick={() => imposta(v)} aria-pressed={on} aria-label={`Tema ${nome.toLowerCase()}`}
          whileTap={ridotto ? undefined : { scale: 0.94 }} transition={molle.tocco}
          className={`relative grid h-11 w-11 place-items-center rounded-full transition-colors ${on ? 'text-azione' : 'text-testo-3'}`}>
          <Indicatore attivo={on} gruppo="tema-attivo" className="bg-superficie shadow-scheda" />
          <Icona nome={icona} size={18} className="relative" />
        </motion.button>
      ))}
    </div>
  );
}

// Su iPad verticale non c'è posto per due bersagli: un solo tasto che passa da automatico a chiaro a scuro.
function TemaCiclico() {
  const { tema, imposta } = useTema();
  const prossimo = TEMI[(TEMI.indexOf(tema) + 1) % TEMI.length];
  return (
    <button type="button" onClick={() => imposta(prossimo)} aria-label={`Tema ${NOMI_TEMA[tema]}: passa a ${NOMI_TEMA[prossimo]}`}
      className="grid h-11 w-11 place-items-center rounded-full bg-superficie-2 text-testo-2 hover:text-azione"><Icona nome="tema" /></button>
  );
}

// ▶ Focus compatto: da qui parte il cerchio che si allarga verso Focus (id usato da origineFocus in App.jsx).
function TastoFocusTesta({ attiva }) {
  const ridotto = useReducedMotion();
  return (
    <motion.a href="#focus" id="tasto-focus-laterale" aria-label={attiva ? 'Torna a Focus, sessione in corso' : 'Avvia Focus'}
      whileTap={ridotto ? undefined : { scale: 0.97 }} transition={molle.tocco}
      className="focus-premi relative inline-flex h-11 shrink-0 items-center gap-1.5 rounded-full bg-azione pl-3.5 pr-4 text-[0.92rem] font-bold text-su-azione no-underline">
      <Icona nome="avvia" size={15} />{attiva ? 'Torna a Focus' : 'Focus'}
      {attiva && <span className="absolute -right-0.5 -top-0.5 h-3 w-3 rounded-full bg-[#F4FBF8] shadow-[0_0_0_2px_var(--fondo)] focus-respiro" aria-hidden="true" />}
    </motion.a>
  );
}

// L'avatar apre il Profilo: l'iniziale del nome utente (o dell'email), mai altri dati.
export function Avatar({ iniziale, attivo }) {
  return (
    <a href="#profilo" aria-label="Profilo" aria-current={attivo ? 'page' : undefined}
      className={`grid h-11 w-11 shrink-0 place-items-center rounded-full bg-azione font-display text-[1.05rem] font-bold uppercase text-su-azione no-underline ${attivo ? 'shadow-[0_0_0_3px_var(--fondo),0_0_0_5px_var(--azione)]' : ''}`}>
      {iniziale}
    </a>
  );
}

export function Intestazione({ vista, gioco = true, saldo = null, focusAttiva = false, iniziale = '?', novita = null }) {
  const ridotto = useReducedMotion();
  const voci = gioco ? VOCI : VOCI.filter((v) => !SOLO_GIOCO.includes(v.id));
  const pillola = usaPillola(`${vista}|${voci.length}`);
  return (
    <header className="barra-alta sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-linea px-4 tablet:grid tablet:grid-cols-[1fr_auto_1fr] tablet:px-6">
      <div className="flex min-w-0 items-center"><Marchio /></div>
      <nav ref={pillola.barra} aria-label="Principale" className="relative hidden items-center gap-0.5 rounded-full bg-superficie-2 p-1 shadow-scheda bordo-sottile tablet:flex">
        <Pillola riquadro={pillola.riquadro} presente={pillola.presente} className="bg-azione" inset={4} />
        {voci.map((v) => {
          const on = vista === v.id;
          return (
            <motion.a key={v.id} href={`#${v.id}`} aria-current={on ? 'page' : undefined} aria-label={v.nome}
              whileTap={ridotto ? undefined : { scale: 0.97 }} transition={molle.tocco}
              className={`relative flex h-11 items-center gap-2 rounded-full px-3 text-[0.92rem] font-bold no-underline transition-colors desktop:px-4 ${on ? 'text-su-azione' : 'text-testo-2 hover:text-testo'}`}>
              <Icona nome={v.icona} size={18} className="relative shrink-0 desktop:hidden" />
              <span className={`relative ${on ? '' : 'sr-only desktop:not-sr-only'}`} aria-hidden={on ? undefined : 'true'}>{v.nome}</span>
            </motion.a>
          );
        })}
      </nav>
      <div className="flex items-center justify-end gap-2">
        <TastoFocusTesta attiva={focusAttiva} />
        {saldo !== null && <span className="tablet:hidden"><Saldo valore={saldo} compatto /></span>}
        {saldo !== null && <span className="hidden tablet:block"><Saldo valore={saldo} /></span>}
        <span className="hidden desktop:block"><TemaSegmentato /></span>
        <span className="hidden tablet:block desktop:hidden"><TemaCiclico /></span>
        {novita && <CampanellaNovita nonLette={novita.nonLette} aperta={novita.aperta} onClick={novita.onApri} />}
        <Avatar iniziale={iniziale} attivo={vista === 'profilo'} />
      </div>
    </header>
  );
}

// Sotto 744 px le cinque voci stanno nel dock flottante in basso (vetro qui; l'intestazione è opaca).
export function DockMobile({ vista, gioco = true }) {
  const ridotto = useReducedMotion();
  const voci = gioco ? VOCI : VOCI.filter((v) => !SOLO_GIOCO.includes(v.id));
  const pillola = usaPillola(`${vista}|${voci.length}`);
  return (
    <nav ref={pillola.barra} aria-label="Principale" className="vetro-dock bordo-sottile fixed inset-x-3 bottom-[max(12px,env(safe-area-inset-bottom))] z-20 mx-auto grid h-[68px] max-w-[460px] items-center rounded-foglio px-1.5 shadow-scheda tablet:hidden"
      style={{ gridTemplateColumns: `repeat(${voci.length}, minmax(0, 1fr))` }}>
      <Pillola riquadro={pillola.riquadro} presente={pillola.presente} className="bg-superficie-2" raggio={20} inset={6} />
      {voci.map((v) => (
        <motion.a key={v.id} href={`#${v.id}`} aria-current={vista === v.id ? 'page' : undefined} whileTap={ridotto ? undefined : { scale: 0.94 }} transition={molle.tocco}
          className={`relative mx-0.5 flex h-14 flex-col items-center justify-center gap-0.5 rounded-scheda text-[0.75rem] font-bold leading-[1.2] no-underline transition-colors ${vista === v.id ? 'text-azione' : 'text-testo-3'}`}>
          <Icona nome={v.icona} size={22} className="relative shrink-0" />
          <span className={`relative block ${v.nome.length > 8 ? 'text-[0.75rem] tracking-[-0.005em] max-[340px]:text-[0.75rem]' : ''}`}>{v.nome}</span>
        </motion.a>
      ))}
    </nav>
  );
}
