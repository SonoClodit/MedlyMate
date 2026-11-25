// Il quadrante di Focus: 60 tacche che si accendono con il progresso, un arco con la testa luminosa e il tempo
// di studio al centro. Il tempo viene sempre dai timestamp (tempi() di src/core/focus.js), ridisegnato ogni secondo.
import { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { tempi, statoCiclo, pausaInCorsoMs } from '@core/focus.js';
import { formatoDurata } from '@core/testi.js';
import { curvaUscita } from '@sistema/movimento.js';
import { useOrologio } from '../../dati/tempo.js';
import { cronometro } from './parti.jsx';

const R_TACCHE = 186;
const R_ARCO = 164;
const C = 2 * Math.PI * R_ARCO;

// Progresso mostrato dal quadrante: obiettivo, tratto del ciclo, oppure l'ora in corso nello studio libero.
export function letturaQuadrante(sessione, ora) {
  const t = tempi(sessione, ora);
  const ciclo = statoCiclo(sessione, ora);
  if (ciclo) return { t, ciclo, quota: Math.min(1, ciclo.trascorsoMs / ciclo.durataMs), raggiunto: ciclo.raggiunto };
  if (sessione.obiettivoMin) {
    const obiettivoMs = sessione.obiettivoMin * 60_000;
    return { t, obiettivoMs, quota: Math.min(1, t.studioMs / obiettivoMs), raggiunto: t.studioMs >= obiettivoMs };
  }
  const ore = Math.floor(t.studioMs / 3_600_000);
  return { t, ore, quota: (t.studioMs % 3_600_000) / 3_600_000, raggiunto: false };
}

export function Quadrante({ sessione }) {
  const ora = useOrologio(1000);
  const ridotto = useReducedMotion();
  const l = letturaQuadrante(sessione, ora);
  const inPausa = sessione.stato === 'pausa';
  const pausaOra = pausaInCorsoMs(sessione, ora);
  const accese = Math.round(l.quota * 60);
  const colore = inPausa ? 'var(--focus-testo-2)' : 'var(--focus-accento)';
  const testa = l.quota * 2 * Math.PI - Math.PI / 2;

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
  else if (l.obiettivoMs) sotto = l.raggiunto ? 'Obiettivo raggiunto · continua quanto vuoi' : `Obiettivo ${formatoDurata(sessione.obiettivoMin)}`;
  else sotto = l.ore ? `Studio libero · ${l.ore}ª ora completata` : 'Studio libero';

  return (
    <div className="relative grid aspect-square w-full place-items-center" data-stato={inPausa ? 'pausa' : 'attiva'}>
      <svg viewBox="0 0 400 400" className="absolute inset-0 h-full w-full" aria-hidden="true">
        <defs>
          <filter id="bagliore" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="6" /></filter>
        </defs>
        {Array.from({ length: 60 }, (_, i) => {
          const a = (i / 60) * 2 * Math.PI - Math.PI / 2;
          const lungo = i % 5 === 0;
          const r1 = R_TACCHE - (lungo ? 12 : 6);
          const accesa = i < accese;
          return (
            <line key={i} x1={200 + r1 * Math.cos(a)} y1={200 + r1 * Math.sin(a)} x2={200 + R_TACCHE * Math.cos(a)} y2={200 + R_TACCHE * Math.sin(a)}
              stroke={accesa ? colore : 'var(--focus-traccia)'} strokeWidth={lungo ? 2.4 : 1.6} strokeLinecap="round"
              style={{ opacity: accesa ? (inPausa ? 0.5 : 0.95) : 1, transition: 'stroke 500ms ease, opacity 500ms ease' }} />
          );
        })}
        <circle cx="200" cy="200" r={R_ARCO} fill="none" stroke="var(--focus-traccia)" strokeWidth="3" />
        <circle cx="200" cy="200" r={R_ARCO} fill="none" stroke={colore} strokeWidth="3" strokeLinecap="round" transform="rotate(-90 200 200)"
          strokeDasharray={C} strokeDashoffset={C * (1 - l.quota)}
          style={{ opacity: inPausa ? 0.45 : 1, transition: `stroke-dashoffset ${ridotto ? 0 : 1000}ms linear, stroke 500ms ease, opacity 500ms ease` }} />
        {l.quota > 0.005 && (
          <g style={{ opacity: inPausa ? 0.35 : 1, transition: 'opacity 500ms ease' }}>
            <circle cx={200 + R_ARCO * Math.cos(testa)} cy={200 + R_ARCO * Math.sin(testa)} r="9" fill={colore} filter="url(#bagliore)" opacity="0.8" />
            <circle cx={200 + R_ARCO * Math.cos(testa)} cy={200 + R_ARCO * Math.sin(testa)} r="4.5" fill={colore} />
          </g>
        )}
      </svg>
      {onda > 0 && !ridotto && (
        <motion.span key={onda} aria-hidden="true" className="pointer-events-none absolute inset-[9%] rounded-full shadow-[0_0_0_2px_var(--focus-accento)]"
          initial={{ opacity: 0.7, scale: 1 }} animate={{ opacity: 0, scale: 1.12 }} transition={{ duration: 1.4, ease: curvaUscita }} />
      )}
      <div className="relative grid justify-items-center gap-2 px-6 text-center">
        <span role="timer" aria-live="off" aria-label={`Studio ${cronometro(l.t.studioMs)}`}
          className={`font-display font-light leading-none tracking-[-0.035em] numeri transition-opacity duration-500 [font-variation-settings:'opsz'_96] ${inPausa ? 'opacity-55' : ''}`}
          style={{ fontSize: 'clamp(3.4rem, 16vw, 5.6rem)' }}>
          {cronometro(l.t.studioMs)}
        </span>
        <span className={`max-w-[22ch] text-[0.82rem] font-semibold numeri ${inPausa || l.raggiunto ? 'text-focus-accento' : 'text-focus-testo-2'}`}>{sotto}</span>
      </div>
    </div>
  );
}
