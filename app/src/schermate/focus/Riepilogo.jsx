// Session Summary: cosa è successo nella sessione e cosa ha fatto lo studente. Nulla viene dato per "padroneggiato":
// lo studente dice se un'attività è completata o fatta in parte; i minuti reali si registrano comunque.
import { Indicatore } from '../../componenti/Indicatore.jsx';
import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, animate, motion, useReducedMotion } from 'motion/react';
import { riepilogo } from '@core/focus.js';
import { conStudio } from '@core/avanzamento.js';
import { idBlocco, minutiFatti } from '@core/oggi.js';
import { PUNTI, FOCUS_MINIMO_MIN } from '@core/traguardi.js';
import { nuovoSistema, puntiSessioneFinita } from '../../dati/economia.js';
import { formatoDurata } from '@core/testi.js';
import { curvaUscita } from '@sistema/movimento.js';
import { Sigillo } from '../../componenti/base.jsx';
import { Moneta } from '../../componenti/Moneta.jsx';
import { Conferma, FPulsante, MarchioFocus, oraDi } from './parti.jsx';

// Numero che cresce da 0 al valore (animate di Motion, gratuito); con "riduci movimento" compare subito.
function Cresce({ minuti }) {
  const ridotto = useReducedMotion();
  const el = useRef(null);
  useEffect(() => {
    if (ridotto || !el.current) { if (el.current) el.current.textContent = formatoDurata(minuti); return undefined; }
    const c = animate(0, minuti, { duration: 0.9, ease: curvaUscita, onUpdate: (v) => { if (el.current) el.current.textContent = formatoDurata(Math.round(v)); } });
    return () => c.stop();
  }, [minuti, ridotto]);
  return <span ref={el}>{formatoDurata(minuti)}</span>;
}

function Segmentato({ valore, onCambia, etichetta }) {
  return (
    <div role="radiogroup" aria-label={etichetta} className="grid grid-cols-2 gap-1 rounded-full bg-[var(--focus-tasto)] p-1 shadow-[inset_0_0_0_1px_var(--focus-linea)]">
      {[['completata', 'Completata'], ['parziale', 'In parte']].map(([v, n]) => (
        <button key={v} type="button" role="radio" aria-checked={valore === v} onClick={() => onCambia(v)}
          className={`focus-premi relative h-11 rounded-full text-[0.88rem] font-bold transition-colors duration-200 ${valore === v ? 'text-[#0B1511]' : 'text-focus-testo-2'}`}>
          <Indicatore attivo={valore === v} gruppo={`seg-${etichetta}`} className="bg-focus-accento-2" /><span className="relative">{n}</span></button>
      ))}
    </div>
  );
}

export function Riepilogo({ f, d, nomeDi, onFatto }) {
  const s = f.finita;
  const r = riepilogo(s);
  const ridotto = useReducedMotion();
  const attivita = r.perAttivita.filter((a) => a.minuti > 0);
  // Quanto resta della quota di oggi di un'attività, contando questa sessione (non ancora registrata). null: fuori dal piano.
  const resta = (a) => {
    if (a.bloccoId?.endsWith('|richiamo')) {
      const blocco = d.calcolo.pianificati.find((b) => idBlocco(b) === a.bloccoId);
      return blocco ? Math.max(0, blocco.minuti - minutiFatti(d.fatti, a.bloccoId) - a.minuti) : null;
    }
    const m = d.avanzamento.materie.find((x) => x.esameId === a.esameId);
    return m ? conStudio(m, attivita.filter((x) => x.esameId === a.esameId && !x.bloccoId?.endsWith('|richiamo')).reduce((t, x) => t + x.minuti, 0)).resta : null;
  };
  // Proposta iniziale: completata solo se dell'attività del piano non resta niente.
  const [esiti, setEsiti] = useState(() => Object.fromEntries(attivita.map((a) => (
    [a.bloccoId ?? a.esameId, a.bloccoId && resta(a) === 0 ? 'completata' : 'parziale']
  ))));
  const [pagine, setPagine] = useState('');
  const [nota, setNota] = useState('');
  const [ripasso, setRipasso] = useState(false);
  const [annulla, setAnnulla] = useState(false);
  // Materie: dai tratti di studio, così con Segmenti ≥ 1 non esce 0 anche se i minuti per materia sono sotto il minuto
  const materie = [...new Set([...attivita.map((a) => a.esameId), ...s.segmenti.filter((x) => x.tipo === 'studio').map((x) => x.esameId)].filter(Boolean))];
  const obiettivo = s.obiettivoMin ? Math.min(100, Math.round((r.studioMin / s.obiettivoMin) * 100)) : null;
  const entra = (i) => (ridotto ? {} : { initial: { opacity: 0, y: 10 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.32, ease: curvaUscita, delay: 0.05 + i * 0.06 } });

  const completa = () => {
    const minuti = r.studioMin;
    f.completa({ esiti, pagine, nota, ripasso });
    onFatto(minuti > 0 ? `Sessione salvata: ${formatoDurata(minuti)} di studio registrati` : 'Sessione chiusa');
  };

  return (
    <div className="mx-auto grid min-h-dvh w-full max-w-[760px] content-start gap-7 pb-60 pt-[max(14px,env(safe-area-inset-top))] gutter">
      <header className="flex items-center justify-between"><MarchioFocus piccolo /><span className="text-[0.82rem] text-focus-testo-2 numeri">dalle {oraDi(s.inizio)} alle {oraDi(s.fine)}</span></header>

      <motion.div className="grid justify-items-center gap-3 pt-2 text-center" {...entra(0)}>
        {r.studioMin > 0 && <Sigillo size={64} className="!text-focus-accento" />}
        <h1 className="text-[clamp(1.9rem,6vw,2.6rem)] font-[650] leading-tight">{r.studioMin > 0 ? 'Sessione completata' : 'Sessione finita'}</h1>
        <p className="font-display text-[clamp(3rem,13vw,4.4rem)] font-light leading-none tracking-[-0.03em] text-focus-accento numeri"><Cresce minuti={r.studioMin} /></p>
        <p className="text-focus-testo-2">di studio effettivo</p>
        {d.imp.gamification !== false && (r.studioMin >= FOCUS_MINIMO_MIN
          ? (
            nuovoSistema()
              ? (
                <div className="mt-1 grid justify-items-center gap-1.5">
                  <p className="inline-flex items-center gap-2 rounded-full bg-focus-elevata py-1.5 pl-1.5 pr-4 font-display text-[1.05rem] font-bold text-moneta numeri" aria-label={`${puntiSessioneFinita({ id: s.id, inizio: s.inizio, fine: s.fine, studioMin: r.studioMin })} MedlyPoints per questa sessione`}>
                    <Moneta size={28} />+{puntiSessioneFinita({ id: s.id, inizio: s.inizio, fine: s.fine, studioMin: r.studioMin })} MedlyPoints dalla sessione
                  </p>
                  <p className="max-w-[34ch] text-[0.82rem] text-focus-testo-2">Un punto ogni 3 minuti di studio effettivo in Focus.</p>
                </div>
              )
              : (
            <div className="mt-1 grid justify-items-center gap-1.5">
                  <p className="inline-flex items-center gap-2 rounded-full bg-focus-elevata py-1.5 pl-1.5 pr-4 font-display text-[1.05rem] font-bold text-moneta numeri" aria-label={`${PUNTI.focus + (r.studioMin >= 90 ? PUNTI.focusProfondo : 0)} MedlyPoints per questa sessione`}>
                    <Moneta size={28} />+{PUNTI.focus + (r.studioMin >= 90 ? PUNTI.focusProfondo : 0)} MedlyPoints dalla sessione
                  </p>
                  {/* il bonus del giorno è un'altra voce del calcolo (traguardi.js, "Giorni con studio"): vale solo la prima volta in un giorno */}
                  <p className="max-w-[34ch] text-[0.82rem] text-focus-testo-2">Se è il tuo primo studio di oggi, il giorno con studio vale altri +{PUNTI.giorno}.</p>
                </div>
              )
          )
          : r.studioMin > 0 && <p className="text-[0.85rem] text-focus-testo-2">I MedlyPoints arrivano da {FOCUS_MINIMO_MIN} minuti di studio.</p>)}
      </motion.div>

      <motion.dl className="focus-scheda m-0 grid grid-cols-2 gap-x-4 gap-y-4 rounded-[24px] p-5 text-center tablet:grid-cols-4" {...entra(1)}>
        {[
          ['Pause', formatoDurata(r.pausaMin + r.interruzioniMin)],
          ['Segmenti', String(s.segmenti.length)],
          ['Materie', String(materie.length)],
          ['Obiettivo', obiettivo !== null ? `${obiettivo}% di ${formatoDurata(s.obiettivoMin)}` : s.ciclo ? `cicli ${s.ciclo.studioMin}+${s.ciclo.pausaMin}` : 'libero'],
        ].map(([k, v]) => (
          <div key={k} className="grid content-start justify-items-center gap-0.5"><dt className="text-[0.75rem] font-semibold text-focus-testo-2">{k}</dt><dd className="m-0 font-display text-[1.15rem] font-semibold numeri">{v}</dd></div>
        ))}
      </motion.dl>

      {attivita.length > 0 && (
        <motion.section aria-labelledby="fatto" className="grid gap-4" {...entra(2)}>
          <h2 id="fatto" className="text-sezione font-[650]">Cosa hai fatto?</h2>
          <ul className="m-0 grid list-none gap-3 p-0">
            {attivita.map((a) => {
              const k = a.bloccoId ?? a.esameId;
              return (
                <li key={k} className="focus-scheda grid gap-3 rounded-[22px] p-4">
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="grid"><span className="font-bold">{nomeDi(a.esameId)}</span><span className="text-dettaglio text-focus-testo-2">{a.argomento}</span></span>
                    <span className="font-display font-semibold numeri">{formatoDurata(a.minuti)}</span>
                  </div>
                  <Segmentato etichetta={`Esito di ${nomeDi(a.esameId)}`} valore={esiti[k]} onCambia={(v) => setEsiti({ ...esiti, [k]: v })} />
                  {resta(a) !== null && <p className="text-dettaglio text-focus-testo-2 numeri">Registrati {formatoDurata(a.minuti)} · {resta(a) > 0 ? `restano ${formatoDurata(resta(a))} di oggi` : 'per oggi è completata'}</p>}
                </li>
              );
            })}
          </ul>
          <div className="grid gap-4 tablet:grid-cols-[160px_minmax(0,1fr)]">
            <label className="grid min-w-0 gap-1.5 text-[0.85rem] font-semibold text-focus-testo-2">
              Pagine fatte
              <input inputMode="numeric" value={pagine} onChange={(e) => setPagine(e.target.value.replace(/[^\d]/g, '').slice(0, 4))} placeholder="facoltativo"
                className="h-12 w-full min-w-0 rounded-[14px] bg-white/[0.05] px-3.5 text-[1rem] font-normal text-focus-testo shadow-[inset_0_0_0_1.5px_var(--focus-bordo-campo)] outline-none placeholder:text-focus-testo-2/70 focus:shadow-[inset_0_0_0_2px_var(--focus-accento)] numeri" />
            </label>
            <label className="grid min-w-0 gap-1.5 text-[0.85rem] font-semibold text-focus-testo-2">
              Nota
              <textarea value={nota} onChange={(e) => setNota(e.target.value)} rows={2} placeholder="Per esempio: capitolo 4 fino a pagina 120"
                className="min-h-12 w-full min-w-0 resize-y rounded-[14px] bg-white/[0.05] px-3.5 py-3 text-[1rem] font-normal text-focus-testo shadow-[inset_0_0_0_1.5px_var(--focus-bordo-campo)] outline-none placeholder:text-focus-testo-2/70 focus:shadow-[inset_0_0_0_2px_var(--focus-accento)]" />
            </label>
          </div>
          <label className="flex min-h-12 cursor-pointer items-center gap-3 text-[0.95rem]">
            <input type="checkbox" checked={ripasso} onChange={(e) => setRipasso(e.target.checked)} className="h-5 w-5 accent-[var(--focus-accento)]" />
            Questo argomento va ripassato
          </label>
        </motion.section>
      )}

      {/* Azioni sempre visibili in basso: lo studente non deve scorrere fino in fondo per completare */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-[var(--focus-linea)] bg-[var(--focus-fondo)]/95 px-4 pb-[max(12px,env(safe-area-inset-bottom))] pt-3 backdrop-blur-md">
        <motion.div className="mx-auto grid w-full max-w-sm gap-2" {...entra(3)}>
          {r.studioMin > 0 ? (<>
            <FPulsante className="h-14 w-full text-[1rem]" onClick={completa}>Completa sessione</FPulsante>
            <FPulsante variante="testo" className="w-full" onClick={() => setAnnulla(true)}>Non registrare questa sessione</FPulsante>
          </>) : (<>
            <p className="text-center text-[0.92rem] text-focus-testo-2">Meno di un minuto di studio: la sessione non viene registrata.</p>
            <FPulsante className="h-14 w-full text-[1rem]" onClick={() => { f.scarta(); onFatto(null); }}>Chiudi</FPulsante>
          </>)}
        </motion.div>
      </div>

      <AnimatePresence>
        {annulla && (
          <Conferma titolo="Non registrare la sessione?" si="Sì, non registrare niente" no="Torna al riepilogo" pericolo
            onNo={() => setAnnulla(false)} onSi={() => { setAnnulla(false); f.scarta(); onFatto('Sessione non registrata'); }}>
            I {formatoDurata(r.studioMin)} di studio non verranno contati nel piano né nelle statistiche.
          </Conferma>
        )}
      </AnimatePresence>
    </div>
  );
}
