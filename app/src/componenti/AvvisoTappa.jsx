// Popup di una tappa di Focus con l'app aperta, su qualunque pagina: suono breve e lampeggio (con "riduci movimento"
// un colore fermo). Le pause le decide lo studente: il popup le propone, non le mette da solo.
import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import * as focus from '@core/focus.js';
import { useOrologio } from '../dati/tempo.js';
import { preparaSuono, suona } from '../dati/segnale.js';
import { prenotaNotifica } from '../dati/tappeFocus.js';
import { Conferma } from '../schermate/focus/parti.jsx';

function useVisibile() {
  const [visibile, setVisibile] = useState(() => document.visibilityState === 'visible');
  useEffect(() => {
    const cambia = () => setVisibile(document.visibilityState === 'visible');
    document.addEventListener('visibilitychange', cambia);
    return () => document.removeEventListener('visibilitychange', cambia);
  }, []);
  return visibile;
}

export function AvvisoTappa({ f, materie, nomeDi }) {
  const ridotto = useReducedMotion();
  const visibile = useVisibile();
  useOrologio(1000);
  useEffect(preparaSuono, []);
  const s = f.sessione;
  const t = s && !f.assenza && visibile ? focus.tappaRaggiunta(s, Date.now(), { materie, nome: nomeDi }) : null;
  const chiave = t ? `${s.id}|${t.chiave}` : null;
  useEffect(() => {
    if (!chiave) return;
    suona();
    prenotaNotifica(null); // visto qui: la notifica del server non serve più
  }, [chiave]);

  if (!t) return <AnimatePresence />;
  const ok = () => f.confermaTappa(t.chiave);
  const e = (azione) => () => { ok(); azione(); };
  const attiva = s.stato === 'attiva';
  const puoPausa = attiva && !s.stanza; // in stanza le pause le mette l'host
  const [si, onSi, no, onNo] = t.tipo === 'fine-studio' && puoPausa ? ['Metti in pausa', e(f.pausa), 'Continua a studiare', ok]
    : t.tipo === 'obiettivo' && puoPausa ? ['Continua a studiare', ok, 'Metti in pausa', e(f.pausa)]
    : t.tipo === 'materia' && !s.stanza ? ['Sì, continuo', attiva ? ok : e(f.riprendi), attiva ? 'No, metti in pausa' : 'No, resto in pausa', attiva ? e(f.pausa) : ok]
    : ['Ho capito', ok, null, undefined];

  return (
    <>
      <motion.div key={`luce-${chiave}`} aria-hidden="true" className="pointer-events-none fixed inset-0 z-[60] bg-focus-accento"
        initial={{ opacity: ridotto ? 0.14 : 0 }} animate={{ opacity: ridotto ? 0.14 : [0, 0.6, 0.08, 0.6, 0] }} transition={{ duration: ridotto ? 0 : 1.4 }} />
      <Conferma key={chiave} titolo={t.titolo} si={si} onSi={onSi} no={no} onNo={onNo} onEsc={ok}>{t.testo}</Conferma>
    </>
  );
}
