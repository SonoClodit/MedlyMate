// Il quadrante di Focus è una lampada scialitica: 12 lampade in corona che si accendono una dopo l'altra con il
// progresso (quella in corso per gradi), un arco con la testa luminosa e il tempo di studio al centro.
// In pausa la luce si abbassa. Il tempo viene sempre dai timestamp (tempi() di src/core/focus.js), ridisegnato ogni secondo.
import { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { tempi, statoCiclo, pausaInCorsoMs, studioCorrenteMs, frazioneLibero } from '@core/focus.js';
import { formatoDurata } from '@core/testi.js';
import { curvaUscita } from '@sistema/movimento.js';
import { useOrologio } from '../../dati/tempo.js';
import { Icona } from '../../componenti/Icona.jsx';
import { cronometro } from './parti.jsx';

const R_LAMPADE = 182;
const LAMPADE = 12;
const R_ARCO = 164;
const C = 2 * Math.PI * R_ARCO;

// Progresso mostrato dal quadrante, secondo la modalità:
// - cicli: il tratto di studio o di pausa in corso, nei tempi scelti;
// - obiettivo: il tempo dell'obiettivo;
// - libero con una materia (`materia` = quota di oggi, da Oggi): fino alla quota della materia, fatto più da fare;
//   cambiando materia si ricalcola sulla nuova;
// - libero senza materia nel piano: l'ora in corso.
export function letturaQuadrante(sessione, ora, materia = null) {
  const t = tempi(sessione, ora);
  const ciclo = statoCiclo(sessione, ora);
  if (ciclo) return { t, ciclo, quota: Math.min(1, ciclo.trascorsoMs / ciclo.durataMs), raggiunto: ciclo.raggiunto };
  if (sessione.obiettivoMin) {
    const obiettivoMs = sessione.obiettivoMin * 60_000;
    return { t, obiettivoMs, mancaMs: Math.max(0, obiettivoMs - t.studioMs), quota: Math.min(1, t.studioMs / obiettivoMs), raggiunto: t.studioMs >= obiettivoMs };
  }
  if (materia) {
    const f = frazioneLibero({ fattoMin: materia.fatto, quotaMin: materia.quota, studioMs: studioCorrenteMs(sessione, ora) });
    if (f) return { t, materia: true, obiettivoMs: f.obiettivoMs, mancaMs: f.mancaMs, quota: f.quota, raggiunto: f.raggiunto };
  }
  const ore = Math.floor(t.studioMs / 3_600_000);
  return { t, ore, quota: (t.studioMs % 3_600_000) / 3_600_000, raggiunto: false };
}

export function Quadrante({ sessione, materia = null }) {
  const ora = useOrologio(1000);
  const ridotto = useReducedMotion();
  const l = letturaQuadrante(sessione, ora, materia);
  const inPausa = sessione.stato === 'pausa';
  const pausaOra = pausaInCorsoMs(sessione, ora);
  const colore = inPausa ? 'var(--focus-testo-2)' : 'var(--focus-accento)';
  const testa = l.quota * 2 * Math.PI - Math.PI / 2;
  // Tocco sul numero: tempo trascorso o tempo che manca alla fine del ciclo / all'obiettivo (solo presentazione).
  const [rimanente, setRimanente] = useState(false);
  const mancaMs = l.ciclo ? Math.max(0, l.ciclo.durataMs - l.ciclo.trascorsoMs) : l.obiettivoMs ? l.mancaMs : null;
  const mostraManca = rimanente && mancaMs !== null;
  // in libero il cronometro è della materia in corso: riparte a ogni cambio (la materia lasciata è già nei fatti)
  const valore = cronometro(mostraManca ? mancaMs : sessione.modo === 'libero' ? studioCorrenteMs(sessione, ora) : l.t.studioMs);

  // Una sola volta, quando l'obiettivo (o il tratto del ciclo) si compie: un'onda leggera, senza fermare nulla.
  const prima = useRef(l.raggiunto);
  const [onda, setOnda] = useState(0);
  useEffect(() => {
    if (l.raggiunto && !prima.current) setOnda((n) => n + 1);
    prima.current = l.raggiunto;
  }, [l.raggiunto]);

  let sotto;
  if (inPausa) sotto = l.ciclo ? `In pausa da ${cronometro(pausaOra)} · prevista ${cronometro(sessione.ciclo.pausaMin * 60_000)}` : `In pausa da ${cronometro(pausaOra)}`;
  else if (l.ciclo) sotto = `Ciclo ${l.ciclo.numero} · studio ${cronometro(l.ciclo.trascorsoMs)} di ${cronometro(l.ciclo.durataMs)}`;
  else if (l.materia) sotto = l.raggiunto ? 'Quota di oggi completata' : 'Studio libero';
  else if (l.obiettivoMs) sotto = l.raggiunto ? 'Obiettivo raggiunto · continua quanto vuoi' : `Obiettivo ${formatoDurata(sessione.obiettivoMin)}`;
  else sotto = l.ore ? `Studio libero · ${l.ore}ª ora completata` : 'Studio libero';

  return (
    <div className="focus-quadrante relative grid aspect-square w-full place-items-center [container-type:inline-size]" data-stato={inPausa ? 'pausa' : 'attiva'}>
      <svg viewBox="0 0 400 400" className="absolute inset-0 h-full w-full overflow-visible" aria-hidden="true">
        {Array.from({ length: LAMPADE }, (_, i) => {
          const a = (i / LAMPADE) * 2 * Math.PI - Math.PI / 2;
          const x = 200 + R_LAMPADE * Math.cos(a);
          const y = 200 + R_LAMPADE * Math.sin(a);
          const accesa = Math.max(0, Math.min(1, l.quota * LAMPADE - i));
          const forza = inPausa ? accesa * 0.35 : accesa;
          return (
            <g key={i}>
              <circle cx={x} cy={y} r="12" fill="var(--focus-elevata)" stroke="var(--focus-testo-2)" strokeOpacity="0.6" strokeWidth="2" />
              <circle cx={x} cy={y} r="3" fill="var(--focus-testo-2)" opacity="0.4" />
              {/* alone di luce senza filtro SVG (più leggero su iPhone): due cerchi concentrici */}
              <circle cx={x} cy={y} r="18" fill={inPausa ? 'var(--focus-testo-2)' : '#E9FFF7'} style={{ opacity: forza * 0.22, transition: 'opacity 900ms ease' }} />
              <circle cx={x} cy={y} r="13" fill={inPausa ? 'var(--focus-testo-2)' : '#E9FFF7'} style={{ opacity: forza * 0.33, transition: 'opacity 900ms ease' }} />
              <circle cx={x} cy={y} r="9" fill={inPausa ? 'var(--focus-testo-2)' : '#F4FBF8'} style={{ opacity: forza, transition: 'opacity 900ms ease, fill 500ms ease' }} />
              <circle cx={x} cy={y} r="4" fill={inPausa ? 'var(--focus-testo-2)' : 'var(--focus-accento-2)'} style={{ opacity: forza, transition: 'opacity 900ms ease' }} />
            </g>
          );
        })}
        <circle cx="200" cy="200" r={R_ARCO} fill="none" stroke="var(--focus-traccia)" strokeWidth="4" />
        <circle cx="200" cy="200" r={R_ARCO} fill="none" stroke={colore} strokeWidth="4" strokeLinecap="round" transform="rotate(-90 200 200)"
          strokeDasharray={C} strokeDashoffset={C * (1 - l.quota)}
          style={{ opacity: inPausa ? 0.45 : 1, transition: `stroke-dashoffset ${ridotto ? 0 : 1000}ms linear, stroke 500ms ease, opacity 500ms ease` }} />
        {l.quota > 0.005 && (
          <g style={{ opacity: inPausa ? 0.35 : 1, transition: 'opacity 500ms ease' }}>
            <circle cx={200 + R_ARCO * Math.cos(testa)} cy={200 + R_ARCO * Math.sin(testa)} r="13" fill={colore} opacity="0.2" />
            <circle cx={200 + R_ARCO * Math.cos(testa)} cy={200 + R_ARCO * Math.sin(testa)} r="9" fill={colore} opacity="0.45" />
            <circle cx={200 + R_ARCO * Math.cos(testa)} cy={200 + R_ARCO * Math.sin(testa)} r="4.5" fill={colore} />
          </g>
        )}
      </svg>
      {onda > 0 && !ridotto && (
        <motion.span key={onda} aria-hidden="true" className="pointer-events-none absolute inset-[9%] rounded-full shadow-[0_0_0_2px_var(--focus-accento)]"
          initial={{ opacity: 0.7, scale: 1 }} animate={{ opacity: 0, scale: 1.12 }} transition={{ duration: 1.4, ease: curvaUscita }} />
      )}
      <div className="relative grid justify-items-center gap-2 px-6 text-center">
        {mancaMs !== null ? (
          <button type="button" onClick={() => setRimanente((v) => !v)} aria-pressed={rimanente}
            aria-label={mostraManca ? `Tempo rimanente ${valore}. Tocca per vedere il tempo trascorso` : `Tempo trascorso ${valore}. Tocca per vedere il tempo rimanente`}
            className="focus-premi grid min-h-11 min-w-11 justify-items-center gap-1 rounded-foglio px-3 py-1">
            <span role="timer" aria-live="off" className={`font-display font-light leading-none tracking-[-0.035em] numeri [transform:translateZ(0)] [backface-visibility:hidden] [font-variation-settings:'opsz'_96] ${inPausa ? 'opacity-55' : ''}`}
              style={{ fontSize: valore.length > 5 ? '13cqw' : '17cqw' }}>{valore}</span>
            <span className="inline-flex items-center gap-1 text-[0.75rem] font-semibold text-focus-testo-2"><Icona nome="scambia" size={12} />{mostraManca ? 'rimanente' : 'trascorso'}</span>
          </button>
        ) : (
          <span role="timer" aria-live="off" aria-label={`Studio ${valore}`}
            className={`font-display font-light leading-none tracking-[-0.035em] numeri [transform:translateZ(0)] [backface-visibility:hidden] [font-variation-settings:'opsz'_96] ${inPausa ? 'opacity-55' : ''}`}
            style={{ fontSize: valore.length > 5 ? '13cqw' : '17cqw' }}>{valore}</span>
        )}
        <span className={`max-w-[22ch] text-[0.82rem] font-semibold numeri ${inPausa || l.raggiunto ? 'text-focus-accento' : 'text-focus-testo-2'}`}>{sotto}</span>
      </div>
    </div>
  );
}
