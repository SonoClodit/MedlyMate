// Session Summary: cosa è successo nella sessione e cosa ha fatto lo studente. Nulla viene dato per "padroneggiato":
// lo studente dice se un'attività è completata o fatta in parte; i minuti reali si registrano comunque.
import { Indicatore } from '../../componenti/Indicatore.jsx';
import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, animate, motion, useReducedMotion } from 'motion/react';
import { riepilogo } from '@core/focus.js';
import { conStudio } from '@core/avanzamento.js';
import { pagineDi } from '@core/pagine.js';
import { idBlocco, minutiFatti } from '@core/oggi.js';
import { FOCUS_MINIMO_MIN, MINUTI_PER_PUNTO } from '@core/puntifocus.js';
import { puntiSessioneFinita } from '../../dati/economia.js';
import { formatoDurata } from '@core/testi.js';
import { curvaUscita } from '@sistema/movimento.js';
import { Sigillo } from '../../componenti/base.jsx';
import { Icona } from '../../componenti/Icona.jsx';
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

const CAMPO = 'min-w-0 rounded-riga bg-white/[0.05] px-3.5 text-[1rem] text-focus-testo shadow-[inset_0_0_0_1.5px_var(--focus-bordo-campo)] outline-none placeholder:text-focus-testo-2/70 focus:shadow-[inset_0_0_0_2px_var(--focus-accento)]';

function Segmentato({ valore, onCambia, etichetta }) {
  return (
    <div role="radiogroup" aria-label={etichetta} className="grid grid-cols-2 gap-1 rounded-full bg-[var(--focus-tasto)] p-1 shadow-[inset_0_0_0_1px_var(--focus-linea)]">
      {[['completata', 'Completata'], ['parziale', 'In parte']].map(([v, n], i) => (
        <button key={v} type="button" role="radio" tabIndex={valore === v || (valore !== 'completata' && valore !== 'parziale' && i === 0) ? 0 : -1} aria-checked={valore === v} onClick={() => onCambia(v)}
          className={`focus-premi relative h-11 rounded-full text-[0.88rem] font-bold transition-colors duration-200 ${valore === v ? 'text-[#0B1511]' : 'text-focus-testo-2'}`}>
          <Indicatore attivo={valore === v} gruppo={`seg-${etichetta}`} className="bg-focus-accento-2" /><span className="relative">{n}</span></button>
      ))}
    </div>
  );
}

export function Riepilogo({ f, d, nomeDi, onFatto, stanza = null }) {
  const s = f.finita;
  const inStanza = Boolean(stanza?.stato && ['host', 'membro'].includes(stanza.stato.io));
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
  const [pagine, setPagine] = useState({}); // per esame
  const [nota, setNota] = useState('');
  const [annulla, setAnnulla] = useState(false);
  // Materie: solo quelle registrate (almeno un minuto), come le righe qui sotto e i fatti salvati
  const materie = [...new Set(attivita.map((a) => a.esameId).filter(Boolean))];
  // "Pagine lette": un campo per ogni esame studiato, nella prima attività di quell'esame
  const conPagine = new Map();
  for (const a of attivita) if (!conPagine.has(a.esameId) && d.calcolo.esami.some((e) => e.id === a.esameId)) conPagine.set(a.esameId, a);
  const punti = puntiSessioneFinita({ id: s.id, inizio: s.inizio, fine: s.fine, studioMin: r.studioMin });
  const obiettivo = s.obiettivoMin ? Math.min(100, Math.round((r.studioMin / s.obiettivoMin) * 100)) : null;
  const entra = (i) => (ridotto ? {} : { initial: { opacity: 0, y: 10 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.32, ease: curvaUscita, delay: 0.05 + i * 0.06 } });

  // in una stanza si sceglie qui se restare per il prossimo turno o uscire: niente altro giro dopo il riepilogo
  const esciDallaStanza = () => stanza.esci().catch(() => onFatto('Salvata, ma non riesco a uscire dalla stanza: riprova'));
  const completa = () => {
    const minuti = r.studioMin;
    f.completa({ esiti, pagine, chiavePiano: d.chiave, nota });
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
            <div className="mt-1 grid justify-items-center gap-1.5">
              <p className="inline-flex items-center gap-2 rounded-full bg-focus-elevata py-1.5 pl-1.5 pr-4 font-display text-[1.05rem] font-bold text-moneta numeri">
                <Moneta size={28} />+{punti} MedlyPoints dalla sessione
              </p>
              <p className="max-w-[34ch] text-[0.82rem] text-focus-testo-2">Un punto ogni {MINUTI_PER_PUNTO} minuti di studio effettivo in Focus.</p>
            </div>
          )
          : r.studioMin > 0 && <p className="text-[0.85rem] text-focus-testo-2">I MedlyPoints arrivano da {FOCUS_MINIMO_MIN} minuti di studio.</p>)}
      </motion.div>

      <motion.dl className="focus-scheda m-0 grid grid-cols-2 gap-x-4 gap-y-4 rounded-scheda p-5 text-center tablet:grid-cols-4" {...entra(1)}>
        {[
          ['Pause', formatoDurata(r.pausaMin + r.interruzioniMin)],
          ['Tratti di studio', String(s.segmenti.filter((x) => x.tipo === 'studio').length)],
          ['Materie', String(materie.length)],
          ['Obiettivo', obiettivo !== null ? `${obiettivo}% di ${formatoDurata(s.obiettivoMin)}` : s.ciclo ? `cicli ${s.ciclo.studioMin}+${s.ciclo.pausaMin}` : 'libero'],
        ].map(([k, v]) => (
          <div key={k} className="grid content-start justify-items-center gap-0.5"><dt className="text-[0.75rem] font-semibold text-focus-testo-2">{k}</dt><dd className="m-0 font-display text-[1.15rem] font-semibold numeri">{v}</dd></div>
        ))}
      </motion.dl>

      {attivita.length > 0 && (
        <motion.section aria-labelledby="fatto" className="grid gap-4" {...entra(2)}>
          <div className="grid gap-1">
            <h2 id="fatto" className="text-sezione font-[650]">Cosa hai fatto?</h2>
            {conPagine.size > 0 && <p id="aiuto-pagine" className="text-dettaglio text-focus-testo-2">Le pagine aiutano a calcolare meglio le ore che restano. Il campo è facoltativo.</p>}
          </div>
          <ul className="m-0 grid list-none gap-3 p-0">
            {attivita.map((a) => {
              const k = a.bloccoId ?? a.esameId;
              return (
                <li key={k} className="focus-scheda grid gap-3 rounded-scheda p-4">
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="grid"><span className="font-bold">{nomeDi(a.esameId)}</span><span className="text-dettaglio text-focus-testo-2">{a.argomento}</span></span>
                    <span className="font-display font-semibold numeri">{formatoDurata(a.minuti)}</span>
                  </div>
                  <Segmentato etichetta={`Esito di ${nomeDi(a.esameId)}`} valore={esiti[k]} onCambia={(v) => setEsiti({ ...esiti, [k]: v })} />
                  {resta(a) !== null && <p className="text-dettaglio text-focus-testo-2 numeri">Registrati {formatoDurata(a.minuti)} · {resta(a) > 0 ? `restano ${formatoDurata(resta(a))} di oggi` : 'per oggi è completata'}</p>}
                  {conPagine.get(a.esameId) === a && (
                    <div className="grid gap-1.5">
                      <label className="flex items-center justify-between gap-3 text-[0.9rem] font-semibold">
                        <span>Pagine lette<span className="sr-only"> di {nomeDi(a.esameId)}</span></span>
                        <input inputMode="numeric" value={pagine[a.esameId] ?? ''} aria-describedby="aiuto-pagine" placeholder="quante?"
                          onChange={(e) => setPagine({ ...pagine, [a.esameId]: e.target.value.replace(/[^\d]/g, '').slice(0, 5) })}
                          className={`${CAMPO} h-12 w-32 numeri`} />
                      </label>
                      {!pagineDi(d.imp, d.chiave, a.esameId) && (
                        <p className="text-dettaglio text-focus-testo-2">
                          Per questo esame non hai indicato le pagine di materiale.
                          <a href="#esami" className="flex w-fit min-h-11 items-center font-bold text-focus-accento underline underline-offset-4">Indicale nella pagina Esami</a>
                        </p>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
          <label className="grid min-w-0 gap-1.5 text-[0.85rem] font-semibold text-focus-testo-2">
            Nota
            <textarea value={nota} onChange={(e) => setNota(e.target.value)} rows={2} placeholder="Per esempio: fatto il capitolo 4, da rivedere gli schemi"
              className={`${CAMPO} min-h-12 w-full resize-y py-3 font-normal`} />
          </label>
        </motion.section>
      )}

      {/* Azioni sempre visibili in basso: lo studente non deve scorrere fino in fondo per completare */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-[var(--focus-linea)] bg-[var(--focus-fondo)]/95 px-4 pb-[max(12px,env(safe-area-inset-bottom))] pt-3 backdrop-blur-md">
        <motion.div className="mx-auto grid w-full max-w-sm gap-2" {...entra(3)}>
          {r.studioMin > 0 ? (<>
            <FPulsante className="h-14 w-full text-[1rem]" onClick={completa}>{inStanza ? 'Salva e resta nella stanza' : 'Salva la sessione'}</FPulsante>
            {inStanza && <FPulsante variante="secondario" className="w-full" onClick={() => { completa(); esciDallaStanza(); }}><Icona nome="esci" size={18} />Salva ed esci dalla stanza</FPulsante>}
            <FPulsante variante="testo" className="!h-11 w-full" onClick={() => setAnnulla(true)}>Non registrare questa sessione</FPulsante>
          </>) : (<>
            <p className="text-center text-[0.92rem] text-focus-testo-2">Meno di un minuto di studio: la sessione non viene registrata.</p>
            <FPulsante className="h-14 w-full text-[1rem]" onClick={() => { f.scarta(); onFatto(null); }}>{inStanza ? 'Resta nella stanza' : 'Chiudi'}</FPulsante>
            {inStanza && <FPulsante variante="secondario" className="w-full" onClick={() => { f.scarta(); esciDallaStanza(); }}><Icona nome="esci" size={18} />Esci dalla stanza</FPulsante>}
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
