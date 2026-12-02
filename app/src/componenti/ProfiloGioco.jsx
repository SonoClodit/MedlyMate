// "Il tuo ospedale": nome utente (classifica e amici), nome e facciata dell'ospedale, classifica di tutti sì/no.
// Usato come ultimo passo della configurazione, come foglio una volta sola per chi c'era già, e da "Classifica e amici".
// I nomi passano dalla moderazione (src/core/moderazione.js) qui e di nuovo nel database.
import { lazy, Suspense, useEffect, useId, useState } from 'react';
import { motion } from 'motion/react';
import { moderaNome, censura } from '@core/moderazione.js';
import { profiloPubblico } from '@core/gioco.js';
import { FACCIATE, OSPEDALE_INIZIALE, personalizza, statoOspedale } from '@core/ospedale.js';
import { CHIAVI, leggi, scrivi } from '../dati/archivio.js';
import { nomeLibero, salvaProfilo, rimandaProfilo } from '../dati/gioco.js';
import { Pulsante } from './base.jsx';
import { Campo } from './moduli.jsx';
import { Icona } from './Icona.jsx';

const Ospedale3D = lazy(() => import('../ospedale3d/Ospedale3D.jsx'));

export const NOMI_FACCIATE = { acciaio: 'Acciaio', mattone: 'Mattone', pietra: 'Pietra', vetro: 'Vetro' };
export const COLORI_FACCIATE = { acciaio: '#DCE6E4', mattone: '#B9694A', pietra: '#D9CDB5', vetro: '#A7D3DD' };

export function SceltaFacciata({ valore, onCambia }) {
  const id = useId();
  return (
    <div role="radiogroup" aria-labelledby={id} className="grid gap-1.5">
      <span id={id} className="text-[0.9rem] font-semibold text-testo-2">Facciata</span>
      <div className="grid grid-cols-4 gap-2">
        {FACCIATE.map((f) => (
          <button key={f} type="button" role="radio" aria-checked={valore === f} onClick={() => onCambia(f)}
            className={`grid min-h-[76px] place-items-center gap-1 rounded-riga px-1 py-2 text-dettaglio font-semibold transition-shadow ${valore === f ? 'bg-tenue text-azione shadow-[inset_0_0_0_2px_var(--grafica)]' : 'bg-superficie-2 text-testo-2'}`}>
            <span className="h-8 w-8 rounded-full shadow-[inset_0_0_0_1px_rgba(0,0,0,0.15)]" style={{ background: COLORI_FACCIATE[f] }} aria-hidden="true" />
            {NOMI_FACCIATE[f]}
          </button>
        ))}
      </div>
    </div>
  );
}

// Controllo del nome utente mentre si scrive: prima le regole, poi (dopo una pausa) se è libero.
function useControlloNome(nome, mio) {
  const [libero, setLibero] = useState(null); // null = non so, true, false
  const m = moderaNome(nome, 'utente');
  const chiave = m.ok ? m.nome : '';
  useEffect(() => {
    setLibero(null);
    if (!chiave || chiave === mio) return undefined;
    let vivo = true;
    const t = setTimeout(() => { nomeLibero(chiave).then((v) => { if (vivo) setLibero(v === true); }).catch(() => {}); }, 450);
    return () => { vivo = false; clearTimeout(t); };
  }, [chiave, mio]);
  if (!nome.trim()) return { ok: false, testo: null };
  if (!m.ok) return { ok: false, testo: m.errore, errore: true };
  if (chiave === mio) return { ok: true, testo: 'È il tuo nome utente' };
  if (libero === false) return { ok: false, testo: 'Già preso: provane un altro', errore: true };
  if (libero === true) return { ok: true, testo: 'Libero' };
  return { ok: true, testo: 'Controllo se è libero…' };
}

// profilo = il mio profilo pubblico (o null); punti e livello per tenerlo aggiornato da subito.
// idForm + senzaPulsanti: i pulsanti stanno fuori (barra in basso della configurazione) e inviano il modulo con form=idForm.
export function ProfiloGioco({ profilo, punti = 0, livello = 1, onFatto, testoSalva = 'Salva', conRimanda = false, testoRimanda = 'Più tardi', idForm, senzaPulsanti = false }) {
  const ospedale = leggi(CHIAVI.ospedale, OSPEDALE_INIZIALE);
  const [nomeUtente, setNomeUtente] = useState(profilo?.nome_utente ?? '');
  const base = statoOspedale(ospedale, livello); // con i valori iniziali se nei dati salvati manca qualcosa
  const [nomeOspedale, setNomeOspedale] = useState(profilo?.nome_ospedale ?? (base.nome === OSPEDALE_INIZIALE.nome ? '' : base.nome));
  const [facciata, setFacciata] = useState(profilo?.facciata ?? base.facciata);
  const [inClassifica, setInClassifica] = useState(profilo?.in_classifica ?? false);
  const [errore, setErrore] = useState(null);
  const [inCorso, setInCorso] = useState(false);
  const [salvato, setSalvato] = useState(false);
  const controllo = useControlloNome(nomeUtente, profilo?.nome_utente);
  const mOsp = nomeOspedale.trim() ? moderaNome(nomeOspedale, 'ospedale') : { ok: false, errore: null };
  const stato = { ...statoOspedale(ospedale, livello), facciata, nome: censura(nomeOspedale.trim()) || 'Il tuo ospedale' }; // l'insegna 3D segue quello che si scrive, con le parolacce censurate

  const salva = async () => {
    setErrore(null);
    if (!controllo.ok) { setErrore(controllo.testo ?? 'Scegli un nome utente'); return; }
    if (!mOsp.ok) { setErrore(mOsp.errore ?? 'Dai un nome al tuo ospedale'); return; }
    const r = personalizza(ospedale, { nome: nomeOspedale, facciata });
    if (r.errore) { setErrore(r.errore); return; }
    setInCorso(true);
    const riga = profiloPubblico({ nomeUtente: moderaNome(nomeUtente, 'utente').nome, ospedale: r.ospedale, punti, livello, inClassifica });
    const esito = await salvaProfilo(riga);
    setInCorso(false);
    if (!esito.ok) { setErrore(esito.errore); return; }
    scrivi(CHIAVI.ospedale, r.ospedale);
    if (senzaPulsanti) { onFatto?.(); return; } // configurazione: si passa subito oltre
    setSalvato(true); // conferma sul pulsante, poi si chiude
    setTimeout(() => onFatto?.(), 900);
  };

  return (
    <form id={idForm} className="grid gap-5" onSubmit={(e) => { e.preventDefault(); salva(); }} noValidate>
      <div className="relative isolate h-[190px] overflow-hidden rounded-riga bg-scena-fondo text-luce" aria-hidden="true">
        <div className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(120%_80%_at_50%_0%,var(--scena-alto)_0%,var(--scena-fondo)_65%)]" />
        <Suspense fallback={null}><Ospedale3D vicino stato={stato} etichetta="Anteprima del tuo ospedale" /></Suspense>
        <p className="pointer-events-none absolute inset-x-0 bottom-0 truncate bg-gradient-to-t from-scena-fondo/90 to-transparent px-4 pb-3 pt-8 font-display text-[1.05rem] font-bold">{censura(nomeOspedale.trim()) || 'Il tuo ospedale'}</p>
      </div>

      <div className="grid gap-1.5">
        <Campo etichetta="Nome utente" value={nomeUtente} onChange={(e) => setNomeUtente(e.target.value)} autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} maxLength={20}
          aria-describedby="nome-utente-aiuto" aria-invalid={controllo.errore || undefined} />
        <p id="nome-utente-aiuto" aria-live="polite" className={`text-dettaglio ${controllo.errore ? 'font-semibold text-recupero' : 'text-testo-3'}`}>
          {controllo.testo ?? 'Lo vedono i tuoi amici e la classifica. Da 3 a 20 caratteri: lettere, numeri, punto e trattino basso.'}
        </p>
      </div>

      <div className="grid gap-1.5">
        <Campo etichetta="Nome dell’ospedale" value={nomeOspedale} onChange={(e) => setNomeOspedale(e.target.value)} placeholder="Per esempio: Ospedale del Faro" maxLength={40}
          aria-describedby="nome-ospedale-aiuto" aria-invalid={(nomeOspedale.trim() && !mOsp.ok) || undefined} />
        {nomeOspedale.trim() && !mOsp.ok && <p id="nome-ospedale-aiuto" className="text-dettaglio font-semibold text-recupero">{mOsp.errore}</p>}
      </div>

      <SceltaFacciata valore={facciata} onCambia={setFacciata} />

      <label className="flex min-h-12 cursor-pointer items-start gap-3">
        <input type="checkbox" checked={inClassifica} onChange={(e) => setInClassifica(e.target.checked)} className="peer sr-only" />
        <span aria-hidden="true" className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-[7px] text-su-azione bordo-sottile peer-checked:bg-grafica transition-colors duration-200 peer-checked:shadow-none peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-grafica [&>svg]:scale-50 [&>svg]:opacity-0 [&>svg]:transition-[opacity,transform] [&>svg]:duration-200 [&>svg]:ease-[cubic-bezier(0.32,0.72,0,1)] peer-checked:[&>svg]:scale-100 peer-checked:[&>svg]:opacity-100">
          <Icona nome="spunta" size={16} />
        </span>
        <span className="grid gap-0.5">
          <span className="text-[0.95rem] font-semibold">Compari nella classifica di tutti</span>
          <span className="text-dettaglio text-testo-3">Gli amici ti vedono comunque. Gli altri vedono solo nome utente, nome dell’ospedale, punti e livello: mai esami, ore o email.</span>
        </span>
      </label>

      {errore && <p role="alert" className="text-[0.92rem] font-semibold text-recupero">{errore}</p>}
      {!senzaPulsanti && <div className={`grid gap-2 ${conRimanda ? 'grid-cols-[auto_1fr]' : ''}`}>
        {conRimanda && <Pulsante variante="testo" onClick={() => { rimandaProfilo(); onFatto?.(); }}>{testoRimanda}</Pulsante>}
        <Pulsante type="submit" disabled={inCorso || salvato} className={`transition-colors duration-300 ${salvato ? '!bg-grafica' : ''}`} aria-live="polite">
          {salvato
            ? <motion.span className="inline-flex items-center gap-1.5" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.26 }}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <motion.path d="M5 12.5l4.5 4.5L19 7.5" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.4, delay: 0.08 }} />
                </svg>Salvato
              </motion.span>
            : inCorso ? 'Salvo…' : testoSalva}
        </Pulsante>
      </div>}
    </form>
  );
}
