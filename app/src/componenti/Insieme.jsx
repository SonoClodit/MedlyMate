// Studiare insieme: amici in Focus adesso (Ospedale, Focus e Amici) e l'interruttore degli avvisi push.
// Le stanze di studio insieme sono in componenti/Stanze.jsx.
// "scuro" per Focus (sempre scuro). Solo se studi o sei in pausa e da quando: mai l'esame.
import { statoAmico } from '@core/insieme.js';
import { Icona } from './Icona.jsx';
import { useEffect, useState } from 'react';
import { AnimatePresence } from 'motion/react';
import { supporto, attive, attiva } from '../dati/notifiche.js';
import { FoglioInstalla } from './Installa.jsx';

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

// Stato delle notifiche su questo dispositivo: sono parte dell'app (componenti/Notifiche.jsx), qui solo si vedono
// e, se mancano, si attivano.
export function InterruttoreNotifiche() {
  const s = supporto();
  const [acceso, setAcceso] = useState(null);
  const [inCorso, setInCorso] = useState(false);
  const [errore, setErrore] = useState(null);
  const [guida, setGuida] = useState(false);
  useEffect(() => { attive().then(setAcceso); }, []);
  const accendi = async () => {
    setErrore(null); setInCorso(true);
    const r = await attiva(); setAcceso(r.ok); if (!r.ok) setErrore(r.errore);
    setInCorso(false);
  };
  return (
    <div className="grid gap-1">
      <div className="flex min-h-12 items-center justify-between gap-3">
        <span className="grid">
          <span className="text-[0.95rem]">Notifiche</span>
          <span className="text-dettaglio text-testo-3">Buongiorno, esami, amici e stanze, su questo dispositivo.</span>
        </span>
        {acceso ? <span className="inline-flex shrink-0 items-center gap-1.5 text-dettaglio font-bold text-grafica"><Icona nome="spunta" size={16} />Attive</span>
          : s === 'si' && acceso === false ? <button type="button" onClick={accendi} disabled={inCorso} className="inline-flex h-11 shrink-0 items-center rounded-full bg-azione px-4 text-[0.88rem] font-bold text-su-azione disabled:opacity-60">Attiva</button> : null}
      </div>
      {s === 'aggiungi-home' && (
        <div className="grid justify-items-start gap-1">
          <p className="text-dettaglio text-testo-3">Su iPhone e iPad le notifiche arrivano solo con MedlyMate aggiunta alla schermata Home: aprila da lì e attivale.</p>
          <button type="button" onClick={() => setGuida(true)} className="inline-flex h-11 items-center gap-2 rounded-full px-4 text-[0.9rem] font-bold text-azione bordo-sottile hover:bg-tenue"><Icona nome="aggiungiHome" size={18} />Come si aggiunge alla Home</button>
        </div>
      )}
      <AnimatePresence>{guida && <FoglioInstalla oggi={new Date().toLocaleDateString('sv')} conScelte={false} onChiudi={() => setGuida(false)} />}</AnimatePresence>
      {s === 'no' && <p className="text-dettaglio text-testo-3">Questo browser non riceve notifiche.</p>}
      {errore && <p role="alert" className="text-dettaglio font-semibold text-recupero">{errore}</p>}
    </div>
  );
}
