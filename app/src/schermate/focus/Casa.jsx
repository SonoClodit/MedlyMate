// Focus Home: prima di iniziare. Attività consigliata con il suo perché, modalità progressive, il bilancio di oggi.
import { useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { formatoDurata, GIORNI, dataLunga } from '@core/testi.js';
import { riepilogoOggi } from '@core/storico.js';
import { curvaUscita } from '@sistema/movimento.js';
import { preferenzaFocus } from '@core/formatoFocus.js';
import { obiettivoIniziale } from '@core/focus.js';
import { CHIAVI, leggi, scrivi } from '../../dati/archivio.js';
import { Icona } from '../../componenti/Icona.jsx';
import { useOrologio, oggiLocale } from '../../dati/tempo.js';
import { prossimaDiOggi, vociMateria, perche } from '../Oggi.jsx';
import { FPulsante, MarchioFocus, TastoEsci, oraDi } from './parti.jsx';
import { SceltaAttivita } from './Attivita.jsx';
import { ChiStudia } from '../../componenti/Insieme.jsx';
import { ElencoStanze } from '../../componenti/Stanze.jsx';

const OBIETTIVI = [25, 50, 90];
const STUDIO_CICLO = [25, 45, 50, 90];
const PAUSA_CICLO = [5, 10, 15, 20];
const MODI = [
  ['libero', 'Libero', 'Nessuna durata, nessun ciclo: ti fermi quando vuoi.'],
  ['programmato', 'Obiettivo', 'Scegli una durata. Raggiunta, il timer continua: decidi tu quando finire.'],
  ['cicli', 'Cicli', 'Scegli studio e pausa. L’app ti avvisa, ma pausa e ripresa le decidi sempre tu.'],
];

function Chip({ attivo, onClick, children, etichetta }) {
  return (
    <button type="button" aria-pressed={attivo} aria-label={etichetta} onClick={onClick}
      className={`focus-premi h-11 min-w-16 rounded-full px-4 font-display font-semibold numeri transition-colors ${attivo ? 'bg-focus-accento-2 text-[#0B1511]' : 'text-focus-testo shadow-[inset_0_0_0_1px_var(--focus-linea)] hover:bg-white/5'}`}>
      {children}
    </button>
  );
}

export function Testata({ d, onEsci, sessione }) {
  const ora = useOrologio(60_000);
  const oggi = oggiLocale(new Date(ora));
  const g = new Date(`${oggi}T12:00:00`);
  return (
    <header className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3">
      <div className="min-w-0"><MarchioFocus /></div>
      <div className="hidden text-center tablet:grid">
        <span className="text-[0.82rem] font-semibold text-focus-testo numeri">{GIORNI[g.getDay()]} {dataLunga(oggi)} · {oraDi(ora)}</span>
        <span className="text-[0.75rem] text-focus-testo-2 numeri">{formatoDurata(d.registratoOggi)} di studio su {formatoDurata(d.pianificatoOggi)} pianificate</span>
      </div>
      <div className="col-start-3 flex justify-end"><TastoEsci onClick={onEsci} sessione={Boolean(sessione)} /></div>
    </header>
  );
}

function OggiInFocus({ d, storico, oggi }) {
  const r = riepilogoOggi(storico, oggi);
  const { totale } = d.avanzamento;
  const nome = (id) => d.esami.find((e) => e.id === id)?.nome ?? id;
  return (
    <section aria-labelledby="oggi-focus" className="grid gap-4">
      <h2 id="oggi-focus" className="font-sans text-[0.85rem] font-bold tracking-normal text-focus-testo-2">Oggi in Focus</h2>
      <div className="flex items-end gap-5">
        <p className="font-display text-[2.6rem] font-light leading-none tracking-[-0.03em] numeri">{formatoDurata(d.registratoOggi)}</p>
        <p className="pb-1 text-[0.85rem] text-focus-testo-2 numeri">di studio registrato{d.pianificatoOggi ? ` su ${formatoDurata(d.pianificatoOggi)}` : ''}</p>
      </div>
      <div className="h-1 overflow-hidden rounded-full bg-[var(--focus-traccia)]" aria-hidden="true">
        <div className="h-full rounded-full bg-focus-accento" style={{ width: `${totale.frazione * 100}%` }} />
      </div>
      <dl className="m-0 grid grid-cols-2 gap-x-6 gap-y-3 text-[0.88rem]">
        <div><dt className="text-focus-testo-2">Sessioni</dt><dd className="m-0 font-display text-[1.25rem] font-semibold numeri">{r.sessioni}</dd></div>
        <div><dt className="text-focus-testo-2">Ti restano</dt><dd className="m-0 font-display text-[1.25rem] font-semibold numeri">{formatoDurata(totale.resta)}</dd></div>
        <div className="col-span-2"><dt className="text-focus-testo-2">Materie</dt>
          <dd className="m-0 mt-1.5 flex flex-wrap gap-1.5">
            {r.esami.length ? r.esami.map((e) => <span key={e} className="rounded-full px-3 py-1 text-[0.8rem] font-semibold shadow-[inset_0_0_0_1px_var(--focus-linea)]">{nome(e)}</span>)
              : <span className="text-focus-testo-2">Nessuna sessione ancora</span>}
          </dd>
        </div>
      </dl>
    </section>
  );
}

export function Casa({ d, storico, onAvvia, onEsci, insieme = null, stanza = null }) {
  const ridotto = useReducedMotion();
  const ora = useOrologio(60_000);
  const oggi = oggiLocale(new Date(ora));
  const consigliata = prossimaDiOggi(d); // minuti = quanto resta della quota di oggi
  const [scelta, setScelta] = useState(() => (consigliata ? { esameId: consigliata.esameId, nome: consigliata.esame, argomento: consigliata.etichetta, bloccoId: consigliata.id, minuti: consigliata.minuti, perche: perche(consigliata, d.esami) } : null));
  const preferenza = preferenzaFocus(d.imp); // modalità scelta in Profilo, durata dei cicli scelta qui
  const [modo, setModo] = useState(preferenza.modo === 'obiettivo' ? 'programmato' : preferenza.modo ?? (consigliata?.minuti ? 'programmato' : 'libero'));
  const [obiettivo, setObiettivo] = useState(obiettivoIniziale(consigliata?.minuti));
  const [ciclo, setCiclo] = useState(preferenza.ciclo);
  const scegliCiclo = (x) => { setCiclo(x); scrivi(CHIAVI.impostazioni, { ...leggi(CHIAVI.impostazioni, {}), cicloFocus: x }); };
  const [foglio, setFoglio] = useState(false);
  const valori = [...new Set([...(scelta?.minuti ? [scelta.minuti] : []), ...OBIETTIVI])].sort((x, y) => x - y);
  const ore = new Date(ora).getHours();
  const benvenuto = ore < 12 ? 'Pronto a concentrarti?' : ore < 18 ? 'Pronto per il pomeriggio?' : 'Pronto per stasera?';
  const entra = (i) => (ridotto ? {} : { initial: { opacity: 0, y: 10 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.32, ease: curvaUscita, delay: [0.04, 0.1, 0.16, 0.22][i] } });

  const avvia = () => onAvvia({
    attivita: { esameId: scelta.esameId, argomento: scelta.argomento, bloccoId: scelta.bloccoId, minuti: scelta.minuti },
    modo, obiettivoMin: modo === 'programmato' ? obiettivo : null, ciclo: modo === 'cicli' ? ciclo : null,
  });

  return (
    <div className="mx-auto grid min-h-dvh w-full max-w-[1180px] grid-rows-[auto_1fr] gap-6 pb-[max(20px,env(safe-area-inset-bottom))] pt-[max(14px,env(safe-area-inset-top))] gutter">
      <Testata d={d} onEsci={onEsci} />
      <div className="grid content-start gap-8">
        <motion.div className="grid gap-1.5 pt-2" {...entra(0)}>
          <h1 className="text-[clamp(2rem,6vw,3rem)] font-[650] leading-[1.05]">{benvenuto}</h1>
          <p className="text-[1rem] text-focus-testo-2">Il prossimo passo parte da qui.</p>
        </motion.div>

        <div className="grid content-start gap-6 desktop:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] desktop:items-start desktop:gap-14">
        <div className="grid gap-6">
          {scelta ? (
            <motion.section aria-labelledby="consigliata" className="focus-scheda relative grid gap-4 overflow-hidden rounded-[28px] p-5 tablet:p-6" {...entra(1)}>
              <div aria-hidden="true" className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-[radial-gradient(closest-side,rgba(54,217,149,0.16),transparent)]" />
              <div className="grid gap-1">
                <h2 id="consigliata" className="text-[1.7rem] font-[650] leading-tight">{scelta.nome}</h2>
                <p className="text-focus-testo-2 numeri">
                  <span className="font-bold text-focus-accento">{scelta.bloccoId ? 'Consigliata' : 'Libera'}</span>
                  {' · '}{scelta.argomento}{scelta.minuti ? ` · ancora ${formatoDurata(scelta.minuti)}` : ''}
                </p>
              </div>
              {scelta.perche && (
                <p className="flex gap-2 text-[0.88rem] leading-relaxed text-focus-testo-2">
                  <Icona nome="info" size={16} className="mt-0.5 shrink-0 text-focus-accento-2" /><span>{scelta.perche}</span>
                </p>
              )}
              <div aria-hidden="true" className="h-px bg-[var(--focus-linea)]" />
              <fieldset className="m-0 grid gap-3 border-0 p-0">
              <legend className="mb-2 text-[0.85rem] font-bold text-focus-testo-2">Come vuoi studiare?</legend>
              <div className="grid grid-cols-3 gap-1 rounded-full bg-[var(--focus-tasto)] p-1 shadow-[inset_0_0_0_1px_var(--focus-linea)]">
                {MODI.map(([v, n]) => (
                  <button key={v} type="button" aria-pressed={modo === v} onClick={() => setModo(v)}
                    className={`focus-premi h-11 rounded-full text-[0.9rem] font-bold transition-colors ${modo === v ? 'bg-focus-testo text-[#0B1511]' : 'text-focus-testo-2 hover:text-focus-testo'}`}>{n}</button>
                ))}
              </div>
              <p className="text-[0.85rem] text-focus-testo-2">{MODI.find(([v]) => v === modo)[2]}</p>
              <AnimatePresence initial={false} mode="wait">
                {modo === 'programmato' && (
                  <motion.div key="o" className="flex flex-wrap gap-2" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.12 } }}>
                    {valori.map((m) => <Chip key={m} attivo={obiettivo === m} etichetta={`Obiettivo ${formatoDurata(m)}`} onClick={() => setObiettivo(m)}>{formatoDurata(m)}</Chip>)}
                  </motion.div>
                )}
                {modo === 'cicli' && (
                  <motion.div key="c" className="grid gap-3" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.12 } }}>
                    {[['studioMin', 'Studio', STUDIO_CICLO], ['pausaMin', 'Pausa', PAUSA_CICLO]].map(([k, nome, v]) => (
                      <div key={k} role="group" aria-label={`${nome} per ciclo`} className="grid gap-1.5">
                        <span className="text-[0.8rem] font-semibold text-focus-testo-2">{nome}</span>
                        <div className="flex flex-wrap gap-2">{v.map((m) => <Chip key={m} attivo={ciclo[k] === m} etichetta={`${nome} ${formatoDurata(m)}`} onClick={() => scegliCiclo({ ...ciclo, [k]: m })}>{formatoDurata(m)}</Chip>)}</div>
                      </div>
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>
            </fieldset>
              <div className="flex flex-wrap items-center gap-2 pt-0">
                <FPulsante onClick={avvia} className="h-14 px-7 text-[1rem]"><Icona nome="avvia" size={18} />Inizia</FPulsante>
                <FPulsante variante="secondario" onClick={() => setFoglio(true)}><Icona nome="scambia" size={18} />Cambia attività</FPulsante>
              </div>
            </motion.section>
          ) : (
            <motion.section className="focus-scheda grid gap-3 rounded-[28px] p-6" {...entra(1)}>
              <h2 className="text-sezione font-[650]">Niente in programma, per ora</h2>
              <p className="text-focus-testo-2">Puoi comunque studiare un esame del tuo anno in una sessione libera.</p>
              <div><FPulsante onClick={() => setFoglio(true)}><Icona nome="avvia" size={18} />Scegli cosa studiare</FPulsante></div>
            </motion.section>
          )}

        </div>

        <div className="grid content-start gap-4">
          {stanza && (
            <motion.div className="grid gap-3" {...entra(3)}>
              <ElencoStanze elenco={stanza.elenco} io={stanza.io} scuro onEntra={stanza.apri} onNuova={stanza.nuova} />
              {insieme && <ChiStudia amici={insieme.amici} scuro conBonus={false} />}
            </motion.div>
          )}
          <motion.div className="focus-scheda rounded-[28px] p-5 tablet:p-6" {...entra(3)}>
            <OggiInFocus d={d} storico={storico} oggi={oggi} />
          </motion.div>
        </div>
        </div>
      </div>

      <AnimatePresence>
        {foglio && (
          <SceltaAttivita titolo="Cosa studi?" d={d} storico={storico} attuale={scelta} onChiudi={() => setFoglio(false)}
            onScegli={(o) => {
              const m = o.bloccoId && d.avanzamento.materie.find((x) => x.esameId === o.esameId);
              setScelta({ ...o, perche: o.bloccoId ? perche(m ? vociMateria(m, d) : { tipo: o.argomento === 'Richiamo' ? 'richiamo' : 'studio', esameId: o.esameId }, d.esami) : null });
              if (o.minuti) { setObiettivo(obiettivoIniziale(o.minuti)); if (!preferenza.modo) setModo('programmato'); }
              setFoglio(false);
            }} />
        )}
      </AnimatePresence>
    </div>
  );
}
