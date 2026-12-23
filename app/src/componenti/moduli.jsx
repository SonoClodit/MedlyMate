// Controlli dei moduli: campi di testo, selettori nativi, scelte a segmenti, spunte. Bersagli ≥ 44 px.
import { useId, useState } from 'react';
import { Indicatore } from './Indicatore.jsx';
import { Icona } from './Icona.jsx';

export const CAMPO = 'campo h-12 w-full min-w-0 rounded-campo px-3.5 text-[1rem] outline-none transition-shadow focus:shadow-[inset_0_0_0_2px_var(--grafica)]';

export function Campo({ etichetta, aiuto, id, className = '', mostrabile = false, ...resto }) {
  const auto = useId();
  const i = id ?? auto;
  const [vista, setVista] = useState(false);
  if (aiuto) resto['aria-describedby'] = `${i}-aiuto`; // il suggerimento viene letto insieme al campo
  if (mostrabile) return (
    <div className={`grid min-w-0 gap-1.5 ${className}`}>
      <label htmlFor={i} className="text-[0.9rem] font-semibold text-testo-2">{etichetta}</label>
      <div className="relative min-w-0">
        <input id={i} className={`${CAMPO} pr-14`} {...resto} type={vista ? 'text' : 'password'} />
        <button type="button" onClick={() => setVista((v) => !v)} aria-pressed={vista} aria-label={vista ? 'Nascondi password' : 'Mostra password'}
          className="absolute right-1 top-1/2 h-11 -translate-y-1/2 rounded-full px-3 text-[0.85rem] font-bold text-azione">{vista ? 'Nascondi' : 'Mostra'}</button>
      </div>
    </div>
  );
  return (
    <div className={`grid min-w-0 gap-1.5 ${className}`}>
      <label htmlFor={i} className="text-[0.9rem] font-semibold text-testo-2">{etichetta}</label>
      {resto.type === 'date' || resto.type === 'time' ? (
        <div className="relative min-w-0">
          <input id={i} className={CAMPO} {...resto} />
          <Icona nome={resto.type === 'date' ? 'calendario' : 'orologio'} size={20} className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-testo-3" />
        </div>
      ) : <input id={i} className={CAMPO} {...resto} />}
      {aiuto && <p id={`${i}-aiuto`} className="text-dettaglio text-testo-3">{aiuto}</p>}
    </div>
  );
}

export function Scelta({ etichetta, valore, onCambia, opzioni, id, inRiga = false }) {
  const auto = useId();
  const i = id ?? auto;
  return (
    <div className={inRiga ? 'flex min-h-14 items-center justify-between gap-3' : 'grid gap-1.5'}>
      <label htmlFor={i} className={`text-[0.9rem] ${inRiga ? 'text-testo' : 'font-semibold text-testo-2'}`}>{etichetta}</label>
      <div className={`relative ${inRiga ? 'w-[180px] shrink-0' : ''}`}>
        <select id={i} value={valore} onChange={(e) => onCambia(e.target.value)} className={`${CAMPO} appearance-none pr-10`}>
          {opzioni.map((o) => <option key={o.valore} value={o.valore}>{o.testo}</option>)}
        </select>
        <Icona nome="freccia" size={16} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 rotate-90 text-testo-3" />
      </div>
    </div>
  );
}

export function Segmenti({ etichetta, valore, onCambia, opzioni }) {
  const id = useId();
  const gruppo = `seg-${id}`;
  return (
    <div role="radiogroup" aria-labelledby={id} className="grid gap-1.5">
      <span id={id} className="text-[0.9rem] font-semibold text-testo-2">{etichetta}</span>
      <div className="grid gap-1 rounded-full bg-superficie-2 p-1" style={{ gridTemplateColumns: `repeat(${opzioni.length}, minmax(0, 1fr))` }}>
        {opzioni.map((o, i) => (
          <button key={o.valore} type="button" role="radio" tabIndex={valore === o.valore || (!opzioni.some((x) => x.valore === valore) && i === 0) ? 0 : -1} aria-checked={valore === o.valore} onClick={() => onCambia(o.valore)}
            className={`relative h-11 rounded-full px-3 text-[0.9rem] font-bold transition-colors duration-200 ${valore === o.valore ? 'text-su-azione' : 'text-testo-2'}`}>
            <Indicatore attivo={valore === o.valore} gruppo={gruppo} className="bg-azione" />
            <span className="relative">{o.testo}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

export function Spunta({ etichetta, checked, onChange }) {
  return (
    <label className="flex min-h-12 cursor-pointer items-center gap-3 text-[0.95rem]">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="peer sr-only" />
      <span aria-hidden="true" className="grid h-6 w-6 shrink-0 place-items-center rounded-[7px] text-su-azione bordo-sottile peer-checked:bg-grafica transition-colors duration-200 peer-checked:shadow-none peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-grafica [&>svg]:scale-50 [&>svg]:opacity-0 [&>svg]:transition-[opacity,transform] [&>svg]:duration-200 [&>svg]:ease-[cubic-bezier(0.32,0.72,0,1)] peer-checked:[&>svg]:scale-100 peer-checked:[&>svg]:opacity-100">
        <Icona nome="spunta" size={16} />
      </span>
      <span>{etichetta}</span>
    </label>
  );
}

// Messaggio di esito di un modulo: annunciato ai lettori di schermo, rosso solo per gli errori.
export function Esito({ esito, id }) {
  return (
    <p id={id} role="status" aria-live="polite" className={`text-[0.9rem] ${!(esito?.errore || esito?.ok) ? 'sr-only' : esito?.errore ? 'font-semibold text-recupero' : 'text-testo-2'}`}>
      {esito?.errore ?? esito?.ok ?? ''}
    </p>
  );
}
