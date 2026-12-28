// Stanze di studio insieme fuori da Focus: l'elenco delle stanze degli amici (Focus, Ospedale, Amici) e l'avviso
// "X ti invita nella sua stanza" che compare in qualunque pagina. "scuro" per Focus (sempre scuro).
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { voceStanza } from '@core/stanza.js';
import { curvaUscita, motoAvviso } from '@sistema/movimento.js';
import { Icona } from './Icona.jsx';
import { TastoChiudi } from './base.jsx';

// elenco: righe di stanze_per_me; onEntra(voce, azione) con azione 'entra' | 'chiedi'
export function ElencoStanze({ elenco = [], io = null, onEntra, onNuova, onRifiuta = null, scuro = false, titolo = 'Studia con gli amici', conNuova = true, nota = null }) {
  const altre = elenco.filter((s) => s.mio !== 'membro');
  const mia = elenco.find((s) => s.mio === 'membro');
  if (!conNuova && !elenco.length) return null;
  const tasto = (principale) => `inline-flex h-11 shrink-0 items-center gap-2 rounded-full px-4 text-[0.9rem] font-bold ${scuro
    ? (principale ? 'focus-premi bg-focus-accento text-[#0B1511]' : 'focus-premi bg-focus-elevata text-focus-testo shadow-[inset_0_0_0_1.5px_var(--focus-bordo-campo)]')
    : (principale ? 'bg-azione text-su-azione' : 'text-azione bordo-sottile')}`;
  const secondario = scuro ? 'text-focus-testo-2' : 'text-testo-3';
  return (
    <section aria-labelledby="stanze-titolo" className={`grid gap-3 rounded-scheda p-4 tablet:p-5 ${scuro ? 'focus-scheda rounded-foglio text-focus-testo' : 'bg-superficie shadow-scheda'}`}>
      <div className="grid gap-0.5">
        <h2 id="stanze-titolo" className={scuro ? 'font-sans text-[0.85rem] font-bold tracking-normal text-focus-testo-2' : 'text-sezione font-[650]'}>{titolo}</h2>
        {nota && <p className={`flex items-start gap-1.5 text-dettaglio font-semibold ${scuro ? 'text-focus-testo' : 'text-moneta-testo'}`}><Icona nome="stanza" size={14} className="mt-0.5 shrink-0" />{nota}</p>}
        {!altre.length && !mia && <p className={`text-[0.9rem] ${secondario}`}>Apri una stanza e invita chi vuoi: vedrete i vostri ospedali e studierete con lo stesso Focus, guidato da te.</p>}
      </div>
      {(mia || altre.length > 0) && (
        <ul className="m-0 grid list-none gap-2 p-0">
          {[...(mia ? [mia] : []), ...altre].map((s) => {
            const v = voceStanza(s);
            return (
              <li key={s.id} className={`flex flex-wrap items-center gap-x-3 gap-y-2 rounded-scheda p-2.5 pl-3.5 ${scuro ? 'bg-white/[0.05]' : 'bg-tenue'}`}>
                <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-full ${s.fase !== 'attesa' ? (scuro ? 'bg-focus-accento text-[#0B1511]' : 'bg-grafica text-su-azione') : (scuro ? 'bg-white/[0.08]' : 'bg-superficie')}`} aria-hidden="true">
                  <Icona nome="stanza" size={20} />
                </span>
                <span className="grid min-w-0 flex-1 basis-[11rem] leading-tight">
                  <span className="font-bold [overflow-wrap:anywhere]">{s.mio === 'membro' ? (s.host === io ? 'La tua stanza' : `Stanza di ${s.nome_host} · ci sei`) : `${s.nome_host} ha aperto una stanza`}</span>
                  <span className={`text-dettaglio ${secondario}`}>{v.stato} · {v.nota}</span>
                </span>
                <span className="ml-auto flex flex-wrap gap-2">
                {s.mio === 'invitato' && onRifiuta && <button type="button" className={tasto(false)} aria-label={`No, grazie: rifiuta l’invito nella stanza di ${s.nome_host}`} onClick={() => onRifiuta(s)}>No, grazie</button>}
                {v.azione && <button type="button" className={tasto(s.mio !== 'su_richiesta')} onClick={() => onEntra(s, v.azione.id)}>{v.azione.testo}</button>}
                </span>
              </li>
            );
          })}
        </ul>
      )}
      {conNuova && !mia && onNuova && (
        <div><button type="button" className={tasto(!altre.length)} onClick={onNuova}><Icona nome="piu" size={18} />Apri una stanza</button></div>
      )}
    </section>
  );
}

// "X ti invita nella sua stanza" / "Sei dentro": in alto, sopra tutto, finché non si risponde (o 30 s)
export function AvvisoStanza({ avviso, onEntra, onChiudi }) {
  const ridotto = useReducedMotion();
  return (
    <AnimatePresence>
      {avviso && (
        <motion.div key={avviso.quando} role="status" {...motoAvviso(ridotto, -1)}
          className="fixed inset-x-3 top-[max(10px,env(safe-area-inset-top))] z-[60] mx-auto flex max-w-[480px] items-center gap-3 rounded-scheda bg-azione p-2.5 pl-4 text-su-azione shadow-scheda">
          <Icona nome="stanza" size={22} className="shrink-0" />
          <span className="grid min-w-0 flex-1 leading-tight">
            <span className="line-clamp-2 font-bold [overflow-wrap:anywhere]">{avviso.tipo === 'accolto' ? `Sei nella stanza di ${avviso.voce.nome_host}` : `${avviso.voce.invitato_da ?? avviso.voce.nome_host} ti invita a studiare`}</span>
            <span className="text-dettaglio opacity-85">{avviso.tipo === 'accolto' ? 'Ti ha fatto entrare' : avviso.voce.fase === 'attesa' ? 'Si parte insieme' : 'Stanno già studiando'}</span>
          </span>
          <button type="button" onClick={onEntra} className="inline-flex h-11 shrink-0 items-center rounded-full bg-su-azione px-4 font-bold text-azione">{avviso.tipo === 'accolto' ? 'Apri' : 'Entra'}</button>
          <TastoChiudi onClick={onChiudi} etichetta="Chiudi l’avviso" tono="azione" size={18} />
        </motion.div>
      )}
    </AnimatePresence>
  );
}
