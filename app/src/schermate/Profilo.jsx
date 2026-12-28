// Profilo: prima le cose che si cambiano spesso (giornata, ore, impegni, sessione), poi quelle impostate una volta.
// Controlli in src/core/occupazioni.js (validaImpegno, validaSessione, validaTirocinio).
import { useEffect, useState } from 'react';
import { validaImpegno, validaSessione, validaTirocinio } from '@core/occupazioni.js';
import { orario, dataLunga, formatoDurata, GIORNI, nomeAnno } from '@core/testi.js';
import { IMPOSTAZIONI_INIZIALI } from '@core/impostazioni.js';
import { preferenzaFocus } from '@core/formatoFocus.js';
import { Pulsante } from '../componenti/base.jsx';
import { Sezione, Voci, Aggiungi, Giorni, Impegni, ORDINE_GIORNI, BREVI, minuti, fine, salva, nuovoId } from '../componenti/ImpegniPersonali.jsx';
import { Campo, Scelta, Segmenti, Esito } from '../componenti/moduli.jsx';
import { Icona, Monogramma } from '../componenti/Icona.jsx';
import { Indicatore } from '../componenti/Indicatore.jsx';
import { CHIAVI, leggi, scrivi, useVersioneDati } from '../dati/archivio.js';
import { aggiornaOrari, orariValidi, useStatoOrari } from '../dati/orari.js';
import { account, eliminaAccount } from '../dati/sincronia.js';
import { PassoCorso, PassoLezioni, PassoOre } from './Configurazione.jsx';
import { SezionePercorso } from '../componenti/Percorso.jsx';
import { riassunto } from '@core/statistiche.js';
import { InterruttoreNotifiche, TipiNotifiche } from '../componenti/Insieme.jsx';


function Sessione({ imp }) {
  const [aperto, setAperto] = useState(false);
  const [x, setX] = useState({ dal: '', al: '' });
  const [esito, setEsito] = useState(null);
  const aggiungi = (e) => {
    e.preventDefault();
    const errore = validaSessione(x);
    if (errore) { setEsito({ errore }); return; }
    salva({ sessioni: [...(imp.sessioni ?? []), { ...x, id: nuovoId('s') }].sort((a, b) => a.dal.localeCompare(b.dal)) });
    setEsito({ ok: 'Sessione aggiunta: in quei giorni il piano usa il tempo libero che scegli' });
    setX({ dal: '', al: '' });
  };
  return (
    <Sezione id="sez-sessione" titolo="Sessione d’esami" descrizione="In sessione puoi studiare più del solito, anche tutto il tempo libero.">
      <Scelta inRiga etichetta="In sessione studio al massimo" valore={imp.oreSessione === null || imp.oreSessione === undefined ? '' : String(imp.oreSessione)}
        onCambia={(v) => salva({ oreSessione: v === '' ? null : Number(v) })}
        opzioni={[{ valore: '', testo: 'Tutto il giorno' }, ...[6, 7, 8, 9, 10, 11, 12].map((h) => ({ valore: String(h), testo: `${h} h` }))]} />
      <Voci voci={(imp.sessioni ?? []).map((s) => ({ id: s.id, titolo: `Dal ${dataLunga(s.dal)} al ${dataLunga(s.al)}`, dettaglio: 'Periodo di sessione' }))}
        onTogli={(id) => { salva({ sessioni: imp.sessioni.filter((s) => s.id !== id) }); setEsito({ ok: 'Periodo di sessione tolto' }); }} etichettaTogli={(v) => `Togli la sessione ${v.titolo.toLowerCase()}`} />
      <Aggiungi titolo="Aggiungi un periodo di sessione" aperto={aperto} setAperto={setAperto}>
        <form onSubmit={aggiungi} noValidate className="grid gap-3">
          <div className="grid grid-cols-1 gap-3 min-[480px]:grid-cols-2">
            <Campo etichetta="Dal" type="date" value={x.dal} onChange={(e) => setX({ ...x, dal: e.target.value })} />
            <Campo etichetta="Al" type="date" value={x.al} onChange={(e) => setX({ ...x, al: e.target.value })} />
          </div>
          <Esito esito={esito} />
          <div className="flex flex-wrap gap-2"><Pulsante type="submit">Aggiungi periodo</Pulsante><Pulsante variante="testo" onClick={() => { setAperto(false); setEsito(null); }}>Chiudi</Pulsante></div>
        </form>
      </Aggiungi>
      {!aperto && <Esito esito={esito} />}
    </Sezione>
  );
}

function Tirocini({ imp }) {
  const [aperto, setAperto] = useState(false);
  const [x, setX] = useState({ reparto: '', dal: '', al: '', giorni: [], da: '08:00', a: '13:00' });
  const [esito, setEsito] = useState(null);
  const aggiungi = (e) => {
    e.preventDefault();
    const t = { reparto: x.reparto.trim(), dal: x.dal, al: x.al, giorni: x.giorni, daMin: minuti(x.da), aMin: minuti(x.a) };
    const errore = validaTirocinio(t);
    if (errore) { setEsito({ errore }); return; }
    salva({ tirocini: [...(imp.tirocini ?? []), { ...t, id: nuovoId('t') }] });
    setEsito({ ok: `Tirocinio in ${t.reparto} aggiunto` });
    setX({ ...x, reparto: '', dal: '', al: '', giorni: [] });
  };
  return (
    <Sezione id="sez-tirocini" titolo="Tirocini" descrizione="Le ore in reparto occupano la giornata come le lezioni.">
      <Voci voci={(imp.tirocini ?? []).map((t) => ({ id: t.id, titolo: t.reparto, dettaglio: `Dal ${dataLunga(t.dal)} al ${dataLunga(t.al)} · ${ORDINE_GIORNI.filter((g) => t.giorni.includes(g)).map((g) => BREVI[g]).join(', ')} · ${orario(t.daMin)}–${orario(t.aMin)}` }))}
        onTogli={(id) => { salva({ tirocini: imp.tirocini.filter((t) => t.id !== id) }); setEsito({ ok: 'Tirocinio rimosso' }); }} etichettaTogli={(v) => `Togli il tirocinio in ${v.titolo}`} />
      <Aggiungi titolo="Aggiungi un tirocinio" aperto={aperto} setAperto={setAperto}>
        <form onSubmit={aggiungi} noValidate className="grid gap-3">
          <Campo etichetta="Reparto" value={x.reparto} onChange={(e) => setX({ ...x, reparto: e.target.value })} placeholder="Per esempio Cardiologia" autoComplete="off" />
          <div className="grid grid-cols-1 gap-3 min-[480px]:grid-cols-2">
            <Campo etichetta="Dal" type="date" value={x.dal} onChange={(e) => setX({ ...x, dal: e.target.value })} />
            <Campo etichetta="Al" type="date" value={x.al} onChange={(e) => setX({ ...x, al: e.target.value })} />
          </div>
          <Giorni etichetta="Giorni" scelti={x.giorni} onCambia={(g) => setX({ ...x, giorni: g })} giorni={ORDINE_GIORNI.slice(0, 6)} />
          <div className="grid grid-cols-2 gap-3">
            <Campo etichetta="Dalle" type="time" step={900} value={x.da} onChange={(e) => setX({ ...x, da: e.target.value })} />
            <Campo etichetta="Alle" type="time" step={900} value={x.a} onChange={(e) => setX({ ...x, a: e.target.value })} />
          </div>
          <Esito esito={esito} />
          <div className="flex flex-wrap gap-2"><Pulsante type="submit">Aggiungi tirocinio</Pulsante><Pulsante variante="testo" onClick={() => { setAperto(false); setEsito(null); }}>Chiudi</Pulsante></div>
        </form>
      </Aggiungi>
      {!aperto && <Esito esito={esito} />}
    </Sezione>
  );
}

const TEMI = [['light', 'Chiaro'], ['dark', 'Scuro'], ['auto', 'Automatico']];
function Aspetto() {
  const [tema, setTema] = useState(() => document.documentElement.dataset.theme ?? 'auto');
  return (
    <Sezione id="sez-aspetto" titolo="Aspetto" descrizione="Automatico segue l’impostazione chiaro o scuro dell’iPhone o dell’iPad.">
      <div role="radiogroup" aria-label="Tema" className="grid grid-cols-3 gap-1 rounded-full bg-superficie-2 p-1">
        {TEMI.map(([v, n]) => (
          <button key={v} type="button" role="radio" tabIndex={tema === v ? 0 : -1} aria-checked={tema === v}
            onClick={() => { document.documentElement.dataset.theme = v; scrivi(CHIAVI.tema, v); setTema(v); }}
            className={`relative h-11 rounded-full text-[0.9rem] font-bold transition-colors duration-200 ${tema === v ? 'text-su-azione' : 'text-testo-2'}`}>
            <Indicatore attivo={tema === v} gruppo="seg-tema" className="bg-azione" /><span className="relative">{n}</span>
          </button>
        ))}
      </div>
    </Sezione>
  );
}

function Lezioni({ imp }) {
  const { inCorso, esito } = useStatoOrari();
  const orari = orariValidi();
  const ultimo = orari?.ultima ? new Date(orari.ultima) : null;
  return (
    <Sezione id="sez-lezioni" titolo="Lezioni" descrizione="Arrivano da sole da orari.units.it per il corso e l’anno di corso, e si aggiornano ogni 6 ore.">
      {ultimo && !inCorso && (
        <p className="text-dettaglio text-testo-3">
          Ultimo aggiornamento il {ultimo.toLocaleDateString('it-IT', { day: 'numeric', month: 'long' })} alle {ultimo.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })}{orari.aa ? `, anno accademico ${orari.aa}/${String(orari.aa + 1).slice(2)}` : ''}.
        </p>
      )}
      <PassoLezioni imp={imp} />
      {orari?.lezioni?.length > 0 && (
        <div className="grid gap-1">
          <div><Pulsante variante="secondario" disabled={inCorso} onClick={() => aggiornaOrari()}>{inCorso ? 'Scarico le lezioni…' : 'Aggiorna ora'}</Pulsante></div>
          {esito?.ok && <Esito esito={esito} />}
        </div>
      )}
    </Sezione>
  );
}

function Account({ onEsci }) {
  const [inCorso, setInCorso] = useState(false);
  const [inSospeso, setInSospeso] = useState(false);
  const io = account.utente();
  if (!io) return null;
  const esci = async (forza = false) => {
    setInCorso(true);
    const r = await onEsci(false, forza);
    if (r && !r.ok) { setInSospeso(Boolean(r.inSospeso)); setInCorso(false); }
  };
  return (
    <Sezione id="sez-account" titolo="Account" descrizione={<>Sei entrato come <b className="text-testo">{io.email}</b>. I dati si salvano anche nel tuo account e passano tra iPhone e iPad.</>}>
      <div><Pulsante variante="secondario" disabled={inCorso} onClick={() => esci(false)}>{inCorso ? 'Esco…' : 'Esci'}</Pulsante></div>
      {inSospeso && (
        <div role="alert" ref={(e) => e?.scrollIntoView({ block: 'center', behavior: 'smooth' })} className="scroll-mt-24 rounded-riga border-2 border-recupero p-3 text-dettaglio text-testo">
          <p className="font-semibold">Alcune modifiche non sono ancora nel tuo account.</p>
          <p className="mt-1 text-testo-2">Sei senza rete o il salvataggio non è riuscito. Se esci adesso le perdi. Torna online e riprova, oppure esci comunque.</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <Pulsante variante="secondario" className="!h-11" disabled={inCorso} onClick={() => esci(false)}>Riprova</Pulsante>
            <Pulsante variante="secondario" className="!h-11" disabled={inCorso} onClick={() => esci(true)}>Esci comunque</Pulsante>
          </div>
        </div>
      )}
      <p className="text-dettaglio text-testo-3">Uscendo, i dati vengono tolti da questo dispositivo e restano nel tuo account.</p>
      <EliminaAccount onEliminato={() => onEsci(true)} />
    </Sezione>
  );
}

// Eliminare l'account: tutto sparisce (studio, appelli, ospedale, amicizie, classifica). Per confermare si scrive
// "elimina": un tocco per sbaglio non basta.
function EliminaAccount({ onEliminato }) {
  const [aperto, setAperto] = useState(false);
  const [parola, setParola] = useState('');
  const [inCorso, setInCorso] = useState(false);
  const [errore, setErrore] = useState(null);
  const conferma = parola.trim().toLowerCase() === 'elimina';
  const elimina = async () => {
    setInCorso(true); setErrore(null);
    try { await eliminaAccount(); onEliminato(); } catch (e) { setErrore(e?.message ?? 'Non riesco a eliminare l’account: riprova quando sei online'); setInCorso(false); }
  };
  if (!aperto) return <div><Pulsante variante="testo" className="!px-0 !text-recupero" onClick={() => setAperto(true)}>Elimina l’account</Pulsante></div>;
  return (
    <div role="group" aria-labelledby="titolo-elimina" className="grid gap-3 rounded-riga p-3 shadow-[inset_0_0_0_1.5px_var(--recupero)]">
      <p id="titolo-elimina" className="font-bold">Eliminare l’account e tutti i dati?</p>
      <p className="text-[0.92rem] text-testo-2">Spariscono per sempre: studio registrato, appelli, esiti e voti, il tuo ospedale, i MedlyPoints, gli amici e il posto in classifica. Non si può annullare.</p>
      <label className="grid gap-1 text-[0.9rem]">Per confermare scrivi <b>elimina</b>
        <input value={parola} onChange={(e) => setParola(e.target.value)} autoCapitalize="none" autoCorrect="off" autoComplete="off"
          className="campo h-11 rounded-campo px-3 outline-none focus:shadow-[inset_0_0_0_2px_var(--recupero)]" />
      </label>
      {errore && <p role="alert" className="text-dettaglio font-semibold text-recupero">{errore}</p>}
      <div className="flex flex-wrap gap-2">
        <Pulsante className="!bg-recupero !text-white" disabled={!conferma || inCorso} onClick={elimina}>{inCorso ? 'Elimino…' : 'Elimina per sempre'}</Pulsante>
        <Pulsante variante="testo" onClick={() => { setAperto(false); setParola(''); }}>Annulla</Pulsante>
      </div>
    </div>
  );
}

// Crediti: chi ha ideato e sviluppato MedlyMate, da dove vengono i dati, cosa si usa con quale licenza.
export const AUTORE = 'Alfonso De Rosa';
function Informazioni() {
  return (
    <section aria-labelledby="sez-informazioni" className="grid scroll-mt-20 gap-4 rounded-scheda bg-superficie p-4 shadow-scheda tablet:p-5">
      <div className="flex items-center gap-3">
        <Monogramma size={40} className="shrink-0 text-grafica" />
        <div className="grid">
          <h2 id="sez-informazioni" tabIndex={-1} className="text-sezione font-[650] outline-none">MedlyMate <span className="font-sans text-[0.95rem] font-semibold text-testo-3">· Dal piano al camice</span></h2>
          <p className="text-[0.95rem] text-testo-2">Ideato e sviluppato da <b className="text-testo">{AUTORE}</b></p>
        </div>
      </div>
      <p className="text-[0.92rem] text-testo-2">
        Un compagno di studio per chi studia Medicina e Odontoiatria all’Università di Trieste: dal calendario delle lezioni alla data dell’esame.
      </p>
      <dl className="m-0 grid gap-2 text-dettaglio text-testo-3">
        <div><dt className="inline font-semibold text-testo-2">Dati</dt> <dd className="m-0 inline">orari delle lezioni da orari.units.it; esami e CFU dai piani di studio 2025/26 di UniTS. MedlyMate non è un servizio ufficiale dell’Università di Trieste.</dd></div>
        <div><dt className="inline font-semibold text-testo-2">Modelli 3D</dt> <dd className="m-0 inline">ambulanza, auto, persone e piante di Kenney (kenney.nl, CC0); elicottero “Helicopter” di kazuma (Poly Pizza). Edifici e oggetti dei reparti fatti in MedlyMate.</dd></div>
        <div><dt className="inline font-semibold text-testo-2">Caratteri</dt> <dd className="m-0 inline">Manrope e Bricolage Grotesque (SIL Open Font License).</dd></div>
        <div><dt className="inline font-semibold text-testo-2">Software</dt> <dd className="m-0 inline">React, Vite, Tailwind CSS, Motion e Three.js (licenza MIT).</dd></div>
      </dl>
      <p className="text-dettaglio font-semibold text-testo-3">© 2026 {AUTORE}</p>
    </section>
  );
}

// Sezioni del profilo, in ordine: identità, progressi, percorso (in alto, sempre in vista); poi i gruppi che si aprono e
// si chiudono, divisi in preferenze, impostazioni dell'app e account; infine le informazioni (sempre visibili).
const GRUPPI = [
  ['grp-studio', 'Il tuo studio', 'Giornata e ore, impegni, sessione d’esami, tirocini'],
  ['grp-aspetto', 'Aspetto e notifiche', 'Tema chiaro o scuro, avvisi del telefono'],
  ['grp-corso', 'Corso e lezioni', 'Corso, anno di immatricolazione e lezioni da orari.units.it'],
  ['grp-app', 'App sulla Home', 'Aprila a tutto schermo, anche senza rete'],
  ['grp-account', 'Account', 'Accesso, uscita ed eliminazione dei dati'],
];
const AREE = [
  { id: 'area-preferenze', titolo: 'Preferenze e personalizzazione', gruppi: ['grp-studio', 'grp-aspetto'] },
  { id: 'area-impostazioni', titolo: 'Impostazioni dell’app', gruppi: ['grp-corso', 'grp-app'] },
  { id: 'area-account', titolo: 'Account e informazioni', gruppi: ['grp-account'] },
];

function Gruppo({ id, titolo, sotto, icona, children }) {
  return (
    <details id={id} className="group scroll-mt-20 overflow-hidden rounded-scheda bg-superficie shadow-[0_1px_2px_rgba(13,36,36,0.06),0_14px_32px_-18px_rgba(13,52,50,0.35),inset_0_0_0_1px_var(--linea)]">
      <summary className="flex min-h-[76px] cursor-pointer list-none items-center gap-4 px-5 py-4 tablet:px-6">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-riga bg-tenue text-azione" aria-hidden="true"><Icona nome={icona} size={22} /></span>
        <span className="grid min-w-0 flex-1 gap-0.5">
          <span className="text-sezione font-[650] leading-tight">{titolo}</span>
          <span className="text-dettaglio leading-snug text-testo-3">{sotto}</span>
        </span>
        <Icona nome="freccia" size={18} className="shrink-0 rotate-90 text-testo-3 transition-transform group-open:-rotate-90" />
      </summary>
      <div className="grid divide-y divide-linea border-t border-linea [&>*]:border-linea">{children}</div>
    </details>
  );
}

// Chi sei: iniziale, nome utente e ospedale (dal profilo di gioco, se c'è), email, corso e anno. Il livello sta nel Percorso.
function Identita({ imp, giocatore, percorso, etichetta }) {
  const io = account.utente();
  const nome = giocatore?.profilo?.nome_utente ?? null;
  const iniziale = (nome ?? io?.email ?? '?').slice(0, 1);
  return (
    <section aria-labelledby="titolo-identita" className="flex flex-wrap items-center gap-4 rounded-scheda bg-superficie p-4 shadow-scheda tablet:p-5">
      <span aria-hidden="true" className="grid h-16 w-16 shrink-0 place-items-center rounded-full bg-azione font-display text-[1.8rem] font-bold uppercase text-su-azione">{iniziale}</span>
      <div className="grid min-w-0 flex-1 gap-0.5">
        <h1 id="titolo-identita" className="truncate text-titolo font-[650] leading-tight">{nome ?? 'Profilo'}</h1>
        {giocatore?.profilo?.nome_ospedale && <p className="truncate text-[0.92rem] text-testo-2">{giocatore.profilo.nome_ospedale}</p>}
        <p className="truncate text-dettaglio font-semibold text-testo-3">{etichetta}{percorso?.attivo ? ` · livello ${percorso.livello.livello}` : ''}</p>
        {io?.email && <p className="truncate text-dettaglio text-testo-3">{io.email}</p>}
      </div>
      <a href="#amici" className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-full px-4 text-[0.88rem] font-semibold text-azione no-underline shadow-[inset_0_0_0_1.5px_var(--bordo-campo)] max-tablet:w-full">{nome ? 'Modifica in Community' : 'Scegli il nome utente'}</a>
    </section>
  );
}

// Progressi in breve: gli stessi numeri di Piano › Andamento (src/core/statistiche.js), con il rimando per il dettaglio
function Progressi({ oggi }) {
  const r = riassunto({ fatti: leggi(CHIAVI.fatti, {}), sessioni: leggi(CHIAVI.sessioni, []), oggi });
  const ore = (min) => formatoDurata(Math.max(0, Math.round(min)));
  return (
    <section aria-labelledby="titolo-progressi" className="grid gap-3 rounded-scheda bg-superficie p-4 shadow-scheda tablet:p-5">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="titolo-progressi" className="text-sezione font-[650]">I tuoi progressi</h2>
        <a href="#planner-andamento" className="-my-2 inline-flex min-h-11 items-center text-[0.88rem] font-semibold">Andamento</a>
      </div>
      <div role="group" aria-label="Progressi in breve" className="grid grid-cols-3 divide-x divide-linea">
        <p className="m-0 grid content-start gap-1 pr-3"><span className="font-display text-[1.4rem] font-bold leading-none numeri">{ore(r.settimana)}</span><span className="text-[0.75rem] font-semibold text-testo-3">questa settimana{r.scorsa ? <span className="block">la scorsa {ore(r.scorsa)}</span> : null}</span></p>
        <p className="m-0 grid content-start gap-1 px-3"><span className="font-display text-[1.4rem] font-bold leading-none numeri">{r.giorniUltimi28}</span><span className="text-[0.75rem] font-semibold text-testo-3">giorni di studio su 28</span></p>
        <p className="m-0 grid content-start gap-1 pl-3"><span className="font-display text-[1.4rem] font-bold leading-none numeri">{r.focusMedia ? ore(r.focusMedia) : '–'}</span><span className="text-[0.75rem] font-semibold text-testo-3">Focus in media</span></p>
      </div>
    </section>
  );
}

export function Profilo({ onEsci, installata = false, onIstruzioniHome, percorso = null, oggi, giocatore = null }) {
  useVersioneDati();
  const imp = { ...IMPOSTAZIONI_INIZIALI, ...leggi(CHIAVI.impostazioni, {}) };
  const vai = (id) => {
    const el = document.getElementById(id);
    if (el?.tagName === 'DETAILS') el.open = true;
    el?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
    (el?.querySelector('summary') ?? el)?.focus({ preventScroll: true });
  };
  // #profilo-percorso (dal link in Oggi e dall'Ospedale): si apre direttamente sulla sezione del percorso
  useEffect(() => {
    if (location.hash === '#profilo-ore') { // da Esami, quando le ore non bastano
      const gruppo = document.getElementById('grp-studio');
      if (gruppo) gruppo.open = true;
      const t = setTimeout(() => document.getElementById('sez-giornata')?.scrollIntoView({ block: 'start' }), 400);
      return () => clearTimeout(t);
    }
    if (location.hash !== '#profilo-percorso') return undefined;
    const t = setTimeout(() => document.getElementById('profilo-percorso')?.scrollIntoView({ block: 'start' }), 400); // dopo l'entrata della schermata
    return () => clearTimeout(t);
  }, []);
  const etichetta = `${imp.corso === 'odontoiatria' ? 'Odontoiatria' : 'Medicina'} · ${nomeAnno(imp.anno)}`;
  const gruppo = {
    'grp-studio': (
      <Gruppo key="grp-studio" id="grp-studio" icona="planner" titolo={GRUPPI[0][1]} sotto={`${GRUPPI[0][2]} · al massimo ${formatoDurata(ORDINE_GIORNI.reduce((t, g) => t + (imp.oreStudio[g] === 24 ? 0 : imp.oreStudio[g] ?? 0), 0) * 60)} a settimana`}>
        <Sezione id="sez-giornata" titolo="Giornata e ore di studio"><PassoOre imp={imp} inProfilo /></Sezione>
        <Sezione id="sez-formato-focus" titolo="Modalità di Focus" descrizione="Come si apre Focus quando parti da una materia. Pause e ripresa le decidi sempre tu.">
          {/* la durata dei cicli si sceglie in Focus: qui si salva insieme, così quella di prima non va persa */}
          <Segmenti etichetta="Modalità" valore={preferenzaFocus(imp).modo ?? 'obiettivo'} onCambia={(v) => salva({ formatoFocus: v, cicloFocus: preferenzaFocus(imp).ciclo })}
            opzioni={[{ valore: 'libero', testo: 'Libero' }, { valore: 'obiettivo', testo: 'Obiettivo' }, { valore: 'cicli', testo: 'A cicli' }]} />
        </Sezione>
        <div className="grid gap-4">
          <Impegni imp={imp} />
          <Sessione imp={imp} />
          <Tirocini imp={imp} />
        </div>
      </Gruppo>
    ),
    'grp-aspetto': (
      <Gruppo key="grp-aspetto" id="grp-aspetto" icona="tema" titolo={GRUPPI[1][1]} sotto={GRUPPI[1][2]}>
        <Aspetto />
        <Sezione id="sez-notifiche" titolo="Notifiche" descrizione="Il buongiorno con il check-in, l’inizio del ripasso, l’in bocca al lupo, il voto da segnare, gli amici e le stanze.">
          <InterruttoreNotifiche />
          <TipiNotifiche />
        </Sezione>
      </Gruppo>
    ),
    'grp-corso': (
      <Gruppo key="grp-corso" id="grp-corso" icona="corso" titolo={GRUPPI[2][1]} sotto={`${etichetta} · ${GRUPPI[2][2]}`}>
        <Sezione id="sez-corso" titolo="Corso e immatricolazione" descrizione="L’anno di immatricolazione (la coorte) dice in che anno sei: l’anno di corso passa da solo il 1° settembre, quando su orari.units.it compaiono le lezioni del nuovo anno. Cambiando corso cambiano esami e lezioni; gli appelli già inseriti restano salvati per quel corso e anno.">
          <PassoCorso imp={imp} />
        </Sezione>
        <Lezioni imp={imp} />
      </Gruppo>
    ),
    'grp-app': (
      <Gruppo key="grp-app" id="grp-app" icona="aggiungiHome" titolo={GRUPPI[3][1]} sotto={installata ? 'Stai usando MedlyMate dalla schermata Home' : GRUPPI[3][2]}>
        <Sezione id="sez-home" titolo="App sulla schermata Home"
          descrizione={installata ? 'Stai usando MedlyMate dalla schermata Home.' : 'Aggiunta alla Home si apre a tutto schermo come un’app e funziona anche senza rete.'}>
          {!installata && <div><Pulsante variante="secondario" onClick={onIstruzioniHome}><Icona nome="aggiungiHome" size={18} />Come aggiungerla</Pulsante></div>}
        </Sezione>
      </Gruppo>
    ),
    'grp-account': (
      <Gruppo key="grp-account" id="grp-account" icona="profilo" titolo={GRUPPI[4][1]} sotto={account.utente()?.email ?? GRUPPI[4][2]}>
        <Account onEsci={onEsci} />
      </Gruppo>
    ),
  };
  return (
    <div className="grid gap-5 pt-2">
      <Identita imp={imp} giocatore={giocatore} percorso={percorso} etichetta={etichetta} />
      <nav aria-label="Sezioni del profilo" className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [mask-image:linear-gradient(90deg,transparent,#000_16px,#000_calc(100%-56px),transparent)] tablet:hidden">
        {[['profilo-percorso', 'Percorso'], ...GRUPPI.map(([id, nome]) => [id, nome]), ['sez-informazioni', 'Informazioni']].map(([id, nome]) => (
          <button key={id} type="button" onClick={() => vai(id)} className="h-11 shrink-0 whitespace-nowrap rounded-full px-4 text-[0.88rem] font-semibold text-testo-2 bordo-sottile hover:text-azione">{nome}</button>
        ))}
      </nav>
      <div className="grid items-start gap-5 tablet:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] tablet:gap-6">
        {/* su computer la colonna di profilo e progressi resta in vista mentre si scorrono le impostazioni a destra */}
        <div className="grid content-start gap-5 self-start tablet:sticky tablet:top-6 tablet:max-h-[calc(100dvh-3rem)] tablet:overflow-y-auto tablet:overscroll-contain tablet:pr-1">
          <Progressi oggi={oggi} />
          {percorso && <SezionePercorso p={percorso} oggi={oggi} onAttiva={(v) => scrivi(CHIAVI.impostazioni, { ...leggi(CHIAVI.impostazioni, {}), gamification: v })} />}
        </div>
        <div className="grid content-start gap-5">
          {AREE.map((area) => (
            <section key={area.id} aria-labelledby={area.id} className="grid gap-3">
              <h2 id={area.id} className="px-1 text-[0.95rem] font-bold text-testo-2">{area.titolo}</h2>
              {area.gruppi.map((g) => gruppo[g])}
              {area.id === 'area-account' && <Informazioni />}
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
