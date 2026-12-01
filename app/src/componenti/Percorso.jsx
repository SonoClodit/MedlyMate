// Il percorso dello studente nel mondo "Libretto": timbri sulle righe del libretto, livello di preparazione,
// costanza della settimana, punti e traguardi. Discreto e configurabile (PRD §9.4): niente classifiche,
// niente serie che si azzerano. Il sigillo MM resta il premio più grande, a ore coperte.
import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { addDays } from '@core/dates.js';
import { novita } from '@core/traguardi.js';
import { formatoDurata, nomeLeggibile } from '@core/testi.js';
import { sigillo as varSigillo, curvaUscita } from '@sistema/movimento.js';
import { Sigillo } from './base.jsx';
import { Icona, PERCORSO_MM } from './Icona.jsx';
import { CHIAVI, leggi, scrivi } from '../dati/archivio.js';

const ore = (min) => formatoDurata(Math.max(0, Math.round(min / 15) * 15));
const PERCENTUALI = ['25%', '50%', '75%'];

// Un timbro: piccolo cerchio impresso (pieno) o ancora da guadagnare (tratteggiato).
function Timbro({ pieno, size = 18 }) {
  return (
    <svg viewBox="0 0 20 20" width={size} height={size} aria-hidden="true" className={pieno ? 'text-grafica' : 'text-testo-3/45'}>
      <circle cx="10" cy="10" r="8.6" fill={pieno ? 'var(--tenue)' : 'none'} stroke="currentColor" strokeWidth="1.5" strokeDasharray={pieno ? undefined : '2 2.4'} />
      {pieno && <svg x="4.5" y="4.5" width="11" height="11" viewBox="0 0 256 256"><path fill="currentColor" d={PERCORSO_MM} /></svg>}
    </svg>
  );
}

// I tre timbri di un esame (25, 50, 75% delle ore); al 100% arriva il sigillo, mostrato a parte.
export function Timbri({ x, className = '' }) {
  if (!x) return null;
  const presi = x.timbri.map((t, i) => (t ? PERCENTUALI[i] : null)).filter(Boolean);
  return (
    <span role="img" aria-label={`Timbri: ${x.quanti} su 3${presi.length ? ` (${presi.join(', ')} delle ore)` : ''}`} className={`inline-flex items-center gap-1 ${className}`}>
      {x.timbri.map((t, i) => <Timbro key={i} pieno={t} />)}
    </span>
  );
}

// "Livello In corso · 12 h a Consolidato": il livello di preparazione con il suo perché.
export function LivelloEsame({ x }) {
  if (!x) return null;
  const { nome, prossimo } = x.livello;
  return (
    <span className="text-dettaglio font-semibold text-testo-2">
      Livello <b className="font-bold text-azione">{nome}</b>
      {prossimo && <span className="text-testo-3 numeri"> · {ore(prossimo.mancaMin)} a {prossimo.nome}</span>}
    </span>
  );
}

// Riga discreta in Oggi: livello, punti e costanza, con il link alla bacheca nel Profilo.
export function RigaPercorso({ p }) {
  if (!p?.attivo) return null;
  const { costanza: c, livello } = p;
  return (
    <a href="#profilo-percorso" className="group flex min-h-11 items-center gap-3 rounded-scheda px-1 text-[0.88rem] text-testo-2 no-underline hover:text-azione">
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-tenue font-display text-[0.95rem] font-bold text-azione numeri" aria-hidden="true">{livello.livello}</span>
      <span className="min-w-0 flex-1">
        <b className="font-bold text-testo">Livello {livello.livello}</b>
        <span className="numeri"> · {livello.punti} punti · {c.giorni} {c.giorni === 1 ? 'giorno' : 'giorni'} di studio questa settimana</span>
      </span>
      <Icona nome="freccia" size={16} className="shrink-0 text-testo-3 transition-transform group-hover:translate-x-0.5" />
    </a>
  );
}

const GIORNI = ['L', 'M', 'M', 'G', 'V', 'S', 'D'];
const NOMI_GIORNI = ['lunedì', 'martedì', 'mercoledì', 'giovedì', 'venerdì', 'sabato', 'domenica'];

// I sette giorni della settimana in corso: pieno = hai studiato. Nessuna serie: il lunedì si riparte.
function Settimana({ p, oggi }) {
  const { dal, trascorsi } = p.costanza;
  return (
    <ol className="m-0 grid max-w-[380px] list-none grid-cols-7 gap-1.5 p-0" aria-label={`Questa settimana hai studiato ${p.costanza.giorni} ${p.costanza.giorni === 1 ? 'giorno' : 'giorni'}`}>
      {GIORNI.map((g, i) => {
        const data = addDays(dal, i);
        const fatto = p.giorni.has(data);
        const futuro = i >= trascorsi;
        return (
          <li key={i} className="grid justify-items-center gap-1">
            <span role="img" aria-label={`${NOMI_GIORNI[i]}: ${futuro ? 'deve ancora arrivare' : fatto ? 'studiato' : 'nessuno studio'}`}
              className={`grid h-8 w-8 place-items-center rounded-full ${fatto ? 'bg-grafica text-su-azione' : data === oggi ? 'shadow-[inset_0_0_0_2px_var(--grafica)]' : futuro ? 'bordo-sottile opacity-50' : 'bordo-sottile'}`}>
              {fatto && <Icona nome="spunta" size={14} />}
            </span>
            <span className="text-[0.7rem] font-semibold text-testo-3" aria-hidden="true">{g}</span>
          </li>
        );
      })}
    </ol>
  );
}

// Bacheca nel Profilo: livello, settimana, da dove vengono i punti, traguardi. Con l'interruttore per nasconderla.
export function SezionePercorso({ p, oggi, onAttiva }) {
  const { livello } = p;
  const quota = (livello.punti - (livello.livello - 1) * 200) / 200;
  return (
    <section aria-labelledby="profilo-percorso" className="grid scroll-mt-20 gap-5 rounded-scheda bg-superficie p-4 shadow-scheda tablet:p-5">
      <div className="grid gap-1">
        <h2 id="profilo-percorso" tabIndex={-1} className="text-sezione font-[650] outline-none">Il tuo percorso</h2>
        <p className="text-dettaglio text-testo-3">Punti e traguardi premiano costanza e impegno, non le ore passate nell’app. Le pause non tolgono niente.</p>
      </div>
      {p.attivo ? (
        <>
          <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-4">
            <span className="grid h-16 w-16 place-items-center rounded-full bg-tenue text-azione" aria-hidden="true">
              <span className="font-display text-[1.7rem] font-bold leading-none numeri">{livello.livello}</span>
            </span>
            <div className="grid gap-1.5">
              <p className="font-bold">Livello {livello.livello} <span className="font-semibold text-testo-3 numeri">· {livello.punti} punti</span></p>
              <div className="h-2 overflow-hidden rounded-full bg-[var(--traccia)]" role="progressbar" aria-label={`Verso il livello ${livello.livello + 1}`}
                aria-valuemin={0} aria-valuemax={200} aria-valuenow={Math.round(quota * 200)}>
                <div className="h-full rounded-full bg-grafica" style={{ width: `${Math.max(2, quota * 100)}%` }} />
              </div>
              <p className="text-dettaglio text-testo-3 numeri">{livello.manca} punti al livello {livello.livello + 1}</p>
            </div>
          </div>

          <div className="grid gap-2">
            <h3 className="font-sans text-[0.95rem] font-bold tracking-normal">Questa settimana</h3>
            <Settimana p={p} oggi={oggi} />
          </div>

          <details className="group rounded-riga bordo-sottile">
            <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-2 px-3 text-[0.9rem] font-semibold text-testo-2">
              Da dove vengono i punti
              <Icona nome="freccia" size={16} className="rotate-90 transition-transform group-open:-rotate-90" />
            </summary>
            <dl className="m-0 grid gap-1.5 border-t border-linea p-3 text-[0.88rem]">
              {p.punti.voci.map((v) => (
                <div key={v.voce} className="flex justify-between gap-3">
                  <dt className="text-testo-2">{v.voce} {v.quante !== null && <span className="text-testo-3 numeri">× {v.quante}</span>}</dt>
                  <dd className="m-0 font-bold numeri">{v.punti}</dd>
                </div>
              ))}
            </dl>
          </details>

          <div className="grid gap-2">
            <h3 className="font-sans text-[0.95rem] font-bold tracking-normal">Traguardi <span className="font-semibold text-testo-3 numeri">{p.traguardi.filter((t) => t.ottenuto).length} di {p.traguardi.length}</span></h3>
            <ul className="m-0 grid list-none gap-2 p-0 tablet:grid-cols-2">
              {p.traguardi.map((t) => (
                <li key={t.id} className={`flex items-start gap-3 rounded-riga p-3 ${t.ottenuto ? 'bg-tenue' : 'bordo-sottile'}`}>
                  <span className="mt-0.5 shrink-0"><Timbro pieno={t.ottenuto} size={24} /></span>
                  <span className="grid gap-0.5">
                    <span className={`font-bold ${t.ottenuto ? '' : 'text-testo-2'}`}>{t.titolo}</span>
                    <span className="text-dettaglio text-testo-3">{t.ottenuto ? 'Ottenuto' : t.descrizione}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </>
      ) : (
        <p className="text-[0.92rem] text-testo-2">Livelli, punti e traguardi sono nascosti. Il sigillo sulle ore coperte resta.</p>
      )}
      <label className="flex min-h-12 cursor-pointer items-center justify-between gap-3 border-t border-linea pt-3 text-[0.95rem]">
        Mostra livelli, punti e traguardi
        <input type="checkbox" role="switch" checked={p.attivo} onChange={(e) => onAttiva(e.target.checked)}
          className="h-6 w-11 shrink-0 cursor-pointer appearance-none rounded-full bg-[var(--traccia)] transition-colors duration-[250ms] before:block before:h-5 before:w-5 before:translate-x-0.5 before:translate-y-0.5 before:rounded-full before:bg-superficie before:shadow before:transition-transform before:duration-[250ms] checked:bg-grafica checked:before:translate-x-[22px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-grafica" />
      </label>
    </section>
  );
}

// Festa per i timbri, i sigilli e i traguardi nuovi: un timbro che si imprime, una volta sola per dispositivo.
// La prima volta che il percorso compare non si festeggia lo storico.
export function FestaPercorso({ p, nomeDi }) {
  const ridotto = useReducedMotion();
  const [coda, setCoda] = useState([]);
  useEffect(() => {
    if (!p?.attivo) return;
    const visti = leggi(CHIAVI.visti, null);
    const nuove = novita(p.stato, visti);
    if (!visti || nuove.length) scrivi(CHIAVI.visti, p.stato);
    if (nuove.length) setCoda((c) => [...c, ...nuove]);
  }, [p]);
  const ora = coda[0];
  useEffect(() => {
    if (!ora) return undefined;
    const t = setTimeout(() => setCoda((c) => c.slice(1)), 5200);
    return () => clearTimeout(t);
  }, [ora]);
  const testo = !ora ? null
    : ora.tipo === 'sigillo' ? { titolo: `${nomeLeggibile(nomeDi(ora.esameId))}: ore coperte`, sotto: 'Il sigillo è sul libretto. Da qui in poi è ripasso.' }
    : ora.tipo === 'timbro' ? { titolo: `Nuovo timbro su ${nomeLeggibile(nomeDi(ora.esameId))}`, sotto: `Hai fatto il ${PERCENTUALI[ora.numero - 1]} delle ore stimate.` }
    : { titolo: `Traguardo: ${p.traguardi.find((t) => t.id === ora.id)?.titolo ?? ''}`, sotto: p.traguardi.find((t) => t.id === ora.id)?.descrizione ?? '' };
  return (
    <AnimatePresence>
      {ora && (
        <motion.div key={`${ora.tipo}-${ora.esameId ?? ora.id}-${ora.numero ?? ''}`} role="status"
          initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 12, transition: { duration: 0.22 } }}
          transition={{ duration: 0.36, ease: curvaUscita }}
          className="fixed inset-x-4 bottom-[calc(96px+env(safe-area-inset-bottom))] z-40 mx-auto flex max-w-[440px] items-center gap-4 rounded-scheda bg-superficie p-4 shadow-[0_18px_40px_-18px_rgba(16,39,31,0.45)] desktop:bottom-8">
          <span className="grid h-14 w-14 shrink-0 place-items-center">
            {ora.tipo === 'sigillo' ? <Sigillo size={52} /> : (
              <motion.span initial={ridotto ? false : varSigillo.iniziale} animate={ridotto ? varSigillo.ridotto : varSigillo.visibile}>
                <Timbro pieno size={46} />
              </motion.span>
            )}
          </span>
          <span className="grid min-w-0 flex-1 gap-0.5">
            <span className="font-bold leading-snug">{testo.titolo}</span>
            <span className="text-dettaglio text-testo-3">{testo.sotto}</span>
          </span>
          <button type="button" onClick={() => setCoda((c) => c.slice(1))} aria-label="Chiudi"
            className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-testo-3 hover:bg-superficie-2"><Icona nome="chiudi" size={18} /></button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
