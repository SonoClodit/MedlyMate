// Studiare insieme: amici in Focus adesso (Ospedale, Focus e Amici) e l'interruttore degli avvisi push.
// Le stanze di studio insieme sono in componenti/Stanze.jsx.
// "scuro" per Focus (sempre scuro). Solo se studi o sei in pausa e da quando: mai l'esame.
import { statoAmico } from '@core/insieme.js';
import { Icona } from './Icona.jsx';
import { useEffect, useState } from 'react';
import { supporto, attive, attiva, disattiva } from '../dati/notifiche.js';

const BONUS = 'Studiando almeno 25 minuti insieme a un amico, la sessione vale il 10% in più.';

// Chi degli amici è in Focus adesso, con da quanto; il pallino verde respira (fermo con "riduci movimento")
export function ChiStudia({ amici = [], scuro = false, conBonus = true }) {
  const inStudio = amici.map((a) => ({ ...a, s: statoAmico(a) })).filter((a) => a.s);
  if (!inStudio.length) return null;
  return (
    <section aria-label="Amici in Focus adesso" className={`grid gap-2 rounded-scheda p-4 ${scuro ? 'focus-scheda text-focus-testo' : 'bg-superficie shadow-scheda'}`}>
      <p className="font-bold">{inStudio.length === 1 ? `${inStudio[0].nome_utente} sta studiando` : `${inStudio.length} amici stanno studiando`}</p>
      <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
        {inStudio.map((a) => (
          <li key={a.user_id} className={`inline-flex min-h-9 items-center gap-2 rounded-full px-3 text-[0.88rem] ${scuro ? 'bg-white/[0.06]' : 'bg-tenue'}`}>
            <span aria-hidden="true" className={`h-2.5 w-2.5 rounded-full ${a.s.inPausa ? 'bg-testo-3' : 'bg-[#36D995] focus-respiro'}`} />
            <span className="font-semibold">{a.nome_utente}</span>
            <span className={scuro ? 'text-focus-testo-2' : 'text-testo-3'}>{a.s.testo}</span>
          </li>
        ))}
      </ul>
      {conBonus && <p className={`text-dettaglio ${scuro ? 'text-focus-testo-2' : 'text-testo-3'}`}>{BONUS}</p>}
    </section>
  );
}

// "Avvisami quando un amico inizia a studiare": spento all'inizio, su questo dispositivo.
export function InterruttoreNotifiche() {
  const s = supporto();
  const [acceso, setAcceso] = useState(false);
  const [inCorso, setInCorso] = useState(false);
  const [errore, setErrore] = useState(null);
  useEffect(() => { attive().then(setAcceso); }, []);
  const cambia = async (v) => {
    setErrore(null); setInCorso(true);
    if (v) { const r = await attiva(); setAcceso(r.ok); if (!r.ok) setErrore(r.errore); } else { await disattiva(); setAcceso(false); }
    setInCorso(false);
  };
  return (
    <div className="grid gap-1">
      <label className={`flex min-h-12 items-center justify-between gap-3 ${s === 'si' ? 'cursor-pointer' : ''}`}>
        <span className="grid">
          <span className="text-[0.95rem]">Avvisi dello studio insieme</span>
          <span className="text-dettaglio text-testo-3">Su questo dispositivo: inviti nelle stanze, chi chiede di entrare nella tua e quando la sessione parte.</span>
        </span>
        <input type="checkbox" role="switch" checked={acceso} disabled={s !== 'si' || inCorso} onChange={(e) => cambia(e.target.checked)}
          className="h-6 w-11 shrink-0 cursor-pointer appearance-none rounded-full bg-[var(--traccia)] transition-colors duration-[250ms] before:block before:h-5 before:w-5 before:translate-x-0.5 before:translate-y-0.5 before:rounded-full before:bg-superficie before:shadow before:transition-transform before:duration-[250ms] checked:bg-grafica checked:before:translate-x-[22px] disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-grafica" />
      </label>
      {s === 'aggiungi-home' && <p className="text-dettaglio text-testo-3">Su iPhone e iPad le notifiche arrivano solo con MedlyMate aggiunta alla schermata Home: aprila da lì e attivale.</p>}
      {s === 'no' && <p className="text-dettaglio text-testo-3">Questo browser non riceve notifiche.</p>}
      {errore && <p role="alert" className="text-dettaglio font-semibold text-recupero">{errore}</p>}
    </div>
  );
}
