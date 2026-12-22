// Popup di una tappa di Focus con l'app aperta, su qualunque pagina: suono breve e lampeggio (con "riduci movimento"
// un colore fermo). Le pause le decide lo studente: il popup le propone, non le mette da solo.
import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import * as focus from '@core/focus.js';
import { dialogoObiettivo } from '@core/focus.js';
import { useOrologio } from '../dati/tempo.js';
import { preparaSuono, suona } from '../dati/segnale.js';
import { prenotaNotifica } from '../dati/tappeFocus.js';
import { CHIAVI, leggi } from '../dati/archivio.js';
import { Conferma } from '../schermate/focus/parti.jsx';
import { SceltaAttivita } from '../schermate/focus/Attivita.jsx';

function useVisibile() {
  const [visibile, setVisibile] = useState(() => document.visibilityState === 'visible');
  useEffect(() => {
    const cambia = () => setVisibile(document.visibilityState === 'visible');
    document.addEventListener('visibilitychange', cambia);
    return () => document.removeEventListener('visibilitychange', cambia);
  }, []);
  return visibile;
}

export function AvvisoTappa({ f, d, nomeDi }) {
  const ridotto = useReducedMotion();
  const visibile = useVisibile();
  useOrologio(1000);
  // obiettivo: a che passo è lo studente (vale solo per la tappa a cui si riferisce)
  const [avanti, setAvanti] = useState({ chiave: null, passo: 'raggiunto' });
  useEffect(preparaSuono, []);
  const s = f.sessione;
  const t = s && !f.assenza && visibile ? focus.tappaRaggiunta(s, Date.now(), { materie: d.avanzamento.materie, nome: nomeDi }) : null;
  const chiave = t ? `${s.id}|${t.chiave}` : null;
  useEffect(() => {
    if (!chiave) return;
    suona();
    prenotaNotifica(null); // visto qui: la notifica del server non serve più
  }, [chiave]);

  // quadrante e luce di Focus si fanno notare finché il messaggio dell'obiettivo è aperto (stile.css)
  const segnale = t?.tipo === 'obiettivo';
  useEffect(() => {
    if (!segnale) return undefined;
    document.documentElement.dataset.segnale = 'obiettivo';
    return () => { delete document.documentElement.dataset.segnale; };
  }, [segnale]);

  if (!t) return <AnimatePresence />;
  const ok = () => f.confermaTappa(t.chiave);
  const e = (azione) => () => { ok(); azione(); };
  const attiva = s.stato === 'attiva';
  const puoPausa = attiva && !s.stanza; // in stanza le pause le mette l'host
  const [si, onSi, no, onNo] = t.tipo === 'fine-studio' && puoPausa ? ['Metti in pausa', e(f.pausa), 'Continua a studiare', ok]
    : t.tipo === 'materia' && !s.stanza ? ['Sì, continuo', attiva ? ok : e(f.riprendi), attiva ? 'No, metti in pausa' : 'No, resto in pausa', attiva ? e(f.pausa) : ok]
    : ['Ho capito', ok, null, undefined];

  let messaggio = <Conferma key={chiave} titolo={t.titolo} si={si} onSi={onSi} no={no} onNo={onNo} onEsc={ok}>{t.testo}</Conferma>;
  if (t.tipo === 'obiettivo') {
    const corrente = [...s.segmenti].reverse().find((x) => x.tipo === 'studio');
    const passo = avanti.chiave === chiave ? avanti.passo : 'raggiunto';
    const vai = (p) => setAvanti({ chiave, passo: p });
    const materia = corrente.esameId ? nomeDi(corrente.esameId) : corrente.argomento ?? 'questa materia';
    const dialogo = dialogoObiettivo(passo, materia);
    const rispondi = ({ scelta }) => () => {
      if (scelta === 'continua') { vai('continua'); return; }
      if (scelta === 'cambia') { vai('scegli'); return; }
      f.sceltaObiettivo(scelta);
      if (scelta === 'termina') location.hash = '#focus'; // il riepilogo sta in Focus
    };
    messaggio = passo === 'scegli' ? (
      <SceltaAttivita titolo="Cambia materia" d={d} storico={leggi(CHIAVI.sessioni, [])} attuale={corrente} onChiudi={() => vai('continua')}
        onScegli={(o) => f.sceltaObiettivo('cambia', { esameId: o.esameId, argomento: o.argomento, bloccoId: o.bloccoId })} />
    ) : (
      <Conferma key={`${chiave}|${passo}`} basso titolo={dialogo.titolo} si={dialogo.si.testo} onSi={rispondi(dialogo.si)} no={dialogo.no.testo} onNo={rispondi(dialogo.no)}
        onEsc={rispondi(passo === 'continua' ? dialogo.si : dialogo.no)}>
        {passo === 'continua' ? 'Puoi andare avanti con la stessa materia o passare a un’altra: il tempo fatto finora resta dov’è.' : t.testo}
      </Conferma>
    );
  }

  return (
    <>
      <motion.div key={`luce-${chiave}`} aria-hidden="true" className="pointer-events-none fixed inset-0 z-[60] bg-focus-accento"
        initial={{ opacity: ridotto ? 0.14 : 0 }} animate={{ opacity: ridotto ? 0.14 : [0, 0.6, 0.08, 0.6, 0] }} transition={{ duration: ridotto ? 0 : 1.4 }} />
      {messaggio}
    </>
  );
}
