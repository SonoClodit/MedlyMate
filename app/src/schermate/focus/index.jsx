// MedlyMate Focus, "il santuario dello studio": ambiente proprio (scuro in entrambi i temi), niente navigazione
// dell'app. Casa → sessione (attiva o in pausa) → riepilogo. La sessione vive nei dati, non nella schermata:
// uscire, ricaricare o chiudere l'app non la ferma (src/core/focus.js, app/src/dati/useFocus.js).
import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { formatoDurata } from '@core/testi.js';
import { curvaUscita } from '@sistema/movimento.js';
import { CHIAVI, leggi, useVersioneDati } from '../../dati/archivio.js';
import { Casa } from './Casa.jsx';
import { Attiva } from './Attiva.jsx';
import { Riepilogo } from './Riepilogo.jsx';
import { Stanza } from './Stanza.jsx';
import { Avviso, Conferma, oraDi } from './parti.jsx';

// stanza: la stanza di studio insieme in cui sono (App.jsx, app/src/dati/stanze.js); senza sessione aperta Focus
// mostra la sua sala d'attesa al posto della casa. avvisoEsterno: un messaggio dalla stanza (pausa decisa dall'host…).
export function Focus({ f, d, nomeDi, onEsci, insieme = null, stanza = null, avvisoEsterno = null }) {
  useVersioneDati();
  const ridotto = useReducedMotion();
  const storico = leggi(CHIAVI.sessioni, []);
  const [avviso, setAvviso] = useState(null);
  useEffect(() => {
    if (!avviso) return undefined;
    const t = setTimeout(() => setAvviso(null), 3200);
    return () => clearTimeout(t);
  }, [avviso]);

  useEffect(() => { if (avvisoEsterno) setAvviso(avvisoEsterno.testo); }, [avvisoEsterno?.quando]); // eslint-disable-line react-hooks/exhaustive-deps
  const vista = f.finita ? 'riepilogo' : f.sessione ? 'attiva' : stanza?.id ? 'stanza' : 'casa';
  const passaggio = ridotto
    ? { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 }, transition: { duration: 0.15 } }
    : { initial: { opacity: 0, scale: 0.985 }, animate: { opacity: 1, scale: 1 }, exit: { opacity: 0, scale: 1.01, transition: { duration: 0.18 } }, transition: { duration: 0.34, ease: curvaUscita } };

  return (
    <main className="focus-ambiente fixed inset-0 z-30 overflow-y-auto overflow-x-hidden text-focus-testo" aria-label="MedlyMate Focus">
      {/* Profondità: due anelli geometrici molto lenti, quasi invisibili. Niente decorazioni sopra il contenuto. */}
      <svg aria-hidden="true" viewBox="0 0 800 800" className="pointer-events-none fixed left-1/2 top-[38%] -z-0 w-[min(150vw,1200px)] -translate-x-1/2 -translate-y-1/2 opacity-40">
        <g className="focus-orbita-inversa" style={{ transformOrigin: '400px 400px' }}>
          <circle cx="400" cy="400" r="380" fill="none" stroke="var(--focus-linea)" strokeWidth="1" strokeDasharray="1 14" />
        </g>
        <circle cx="400" cy="400" r="300" fill="none" stroke="var(--focus-linea)" strokeWidth="1" opacity="0.6" />
      </svg>
      <AnimatePresence mode="wait" initial={!ridotto}>
        <motion.div key={vista} className="relative" {...passaggio}>
          {vista === 'casa' && <Casa d={d} storico={storico} insieme={insieme} stanza={stanza} onAvvia={(x) => { f.avvia(x); }} onEsci={onEsci} />}
          {vista === 'stanza' && (
            <Stanza stanza={stanza} d={d} storico={storico} nomeDi={nomeDi} io={stanza.io} attivita={stanza.attivita} onAttivita={stanza.scegliAttivita}
              onEsci={onEsci} onComanda={stanza.comanda} onEsciStanza={stanza.esci} onRientra={stanza.rientra} sessioneSola={Boolean(f.sessione)} />
          )}
          {vista === 'attiva' && <Attiva f={f} d={d} storico={storico} nomeDi={nomeDi} onEsci={onEsci} onCambiata={setAvviso} stanza={stanza} />}
          {vista === 'riepilogo' && <Riepilogo f={f} d={d} nomeDi={nomeDi} onFatto={setAvviso} />}
        </motion.div>
      </AnimatePresence>
      <AnimatePresence>{avviso && <Avviso key={avviso} testo={avviso} />}</AnimatePresence>
      <AnimatePresence>
        {f.assenza && f.sessione && (
          <Conferma titolo="Stavi studiando?" si="Sì, conta come studio" no="No, metti in pausa da allora"
            onSi={() => f.rispondiAssenza(true)} onNo={() => f.rispondiAssenza(false)}>
            L’app è rimasta chiusa per {formatoDurata(Math.round(f.assenza.assenzaMs / 60_000))}, dalle {oraDi(f.assenza.dalle)}. Il tempo non diventa studio da solo: dimmi tu.
          </Conferma>
        )}
      </AnimatePresence>
    </main>
  );
}
