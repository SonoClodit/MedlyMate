// Profilo: prima le cose che si cambiano spesso (giornata, ore, impegni, sessione), poi quelle impostate una volta.
// Controlli in src/core/occupazioni.js (validaImpegno, validaSessione, validaTirocinio).
import { useEffect, useState } from 'react';
import { validaImpegno, validaSessione, validaTirocinio } from '@core/occupazioni.js';
import { orario, dataLunga, formatoDurata, GIORNI } from '@core/testi.js';
import { IMPOSTAZIONI_INIZIALI } from '@core/impostazioni.js';
import { Pulsante } from '../componenti/base.jsx';
import { Campo, Scelta, Segmenti, Esito } from '../componenti/moduli.jsx';
import { Icona, Monogramma } from '../componenti/Icona.jsx';
import { Indicatore } from '../componenti/Indicatore.jsx';
import { CHIAVI, leggi, scrivi, useVersioneDati } from '../dati/archivio.js';
import { aggiornaOrari, orariValidi, useStatoOrari } from '../dati/orari.js';
import { account, eliminaAccount } from '../dati/sincronia.js';
import { PassoCorso, PassoLezioni, PassoOre } from './Configurazione.jsx';
import { SezionePercorso } from '../componenti/Percorso.jsx';
import { riassunto } from '@core/statistiche.js';
import { InterruttoreNotifiche } from '../componenti/Insieme.jsx';

const ORDINE_GIORNI = [1, 2, 3, 4, 5, 6, 0];
const BREVI = ['Dom', 'Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab'];
const minuti = (hhmm) => { const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm ?? ''); return m ? Number(m[1]) * 60 + Number(m[2]) : NaN; };
const fine = (m) => (m === 1440 ? '24:00' : orario(m));
const salva = (cambi) => scrivi(CHIAVI.impostazioni, { ...leggi(CHIAVI.impostazioni, {}), ...cambi });
const nuovoId = (p) => `${p}${Date.now().toString(36)}`;

function Sezione({ id, titolo, descrizione, children }) {
  return (
    <section aria-labelledby={id} className="grid scroll-mt-20 gap-3 px-5 py-5 tablet:px-6"> {/* dentro la scheda del gruppo: niente scheda nella scheda, solo separatori */}
      <div className="grid gap-1">
        <h2 id={id} tabIndex={-1} className="text-sezione font-[650] outline-none">{titolo}</h2>
        {descrizione && <p className="text-[0.92rem] text-testo-2">{descrizione}</p>}
      </div>
      {children}
    </section>
  );
}

function Voci({ voci, onTogli, etichettaTogli }) {
  if (!voci.length) return null;
  return (
    <ul className="m-0 grid list-none divide-y divide-linea p-0">
      {voci.map((v) => (
        <li key={v.id} className="flex items-center justify-between gap-3 py-2">
          <div className="grid min-w-0">
            <span className="font-bold">{v.titolo}</span>
            <span className="text-dettaglio text-testo-3 numeri">{v.dettaglio}</span>
          </div>
          <Pulsante variante="testo" className="!h-11" onClick={() => onTogli(v.id)} aria-label={etichettaTogli(v)}>Togli</Pulsante>
        </li>
      ))}
    </ul>
  );
}

function Aggiungi({ titolo, aperto, setAperto, children }) {
  return (
    <div className="grid gap-3">
      {!aperto ? (
        <div><Pulsante variante="secondario" onClick={() => setAperto(true)}><Icona nome="piu" size={18} />{titolo}</Pulsante></div>
      ) : (
        <div className="grid gap-3 rounded-riga p-3 bordo-sottile">{children}</div>
      )}
    </div>
  );
}

function Giorni({ etichetta, scelti, onCambia, giorni = ORDINE_GIORNI }) {
  return (
    <fieldset className="m-0 grid gap-1.5 border-0 p-0">
      <legend className="pb-1.5 text-[0.9rem] font-semibold text-testo-2">{etichetta}</legend>
      <div className="flex flex-wrap gap-1.5">
        {giorni.map((g) => (
          <label key={g} className="cursor-pointer">
            <input type="checkbox" className="peer sr-only" checked={scelti.includes(g)} onChange={(e) => onCambia(e.target.checked ? [...scelti, g] : scelti.filter((x) => x !== g))} />
            <span className="grid h-11 min-w-12 place-items-center rounded-full px-3 text-[0.9rem] font-bold text-testo-2 bordo-sottile transition-colors duration-200 peer-checked:bg-azione peer-checked:text-su-azione peer-checked:shadow-none peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-grafica">{BREVI[g]}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function Impegni({ imp }) {
  const [aperto, setAperto] = useState(false);
  const [x, setX] = useState({ nome: '', ricorrente: true, giorni: [], data: '', da: '18:00', a: '20:00' });
  const [esito, setEsito] = useState(null);
  const quando = (i) => (i.ricorrente ? `Ogni ${ORDINE_GIORNI.filter((d) => i.giorni.includes(d)).map((d) => BREVI[d]).join(', ')}` : `${GIORNI[new Date(`${i.data}T12:00:00`).getDay()]} ${dataLunga(i.data)}`);
  const aggiungi = (e) => {
    e.preventDefault();
    const nuovo = { nome: x.nome.trim(), ricorrente: x.ricorrente, giorni: x.giorni, data: x.data, daMin: minuti(x.da), aMin: x.a === '00:00' ? 1440 : minuti(x.a) };
    const errore = validaImpegno(nuovo);
    if (errore) { setEsito({ errore }); return; }
    salva({ impegni: [...(imp.impegni ?? []), { ...(nuovo.ricorrente ? { ...nuovo, data: null } : { ...nuovo, giorni: [] }), id: nuovoId('i') }] });
    setEsito({ ok: `${nuovo.nome} aggiunto: il piano ne tiene conto` });
    setX({ ...x, nome: '', giorni: [], data: '' });
  };
  return (
    <Sezione id="sez-impegni" titolo="Impegni personali" descrizione="Sport, uscite, feste, lavoro: in quelle ore non si studia.">
      <Voci voci={(imp.impegni ?? []).map((i) => ({ id: i.id, titolo: i.nome, dettaglio: `${quando(i)} · ${orario(i.daMin)}–${fine(i.aMin)}` }))}
        onTogli={(id) => { salva({ impegni: imp.impegni.filter((i) => i.id !== id) }); setEsito({ ok: 'Impegno tolto' }); }} etichettaTogli={(v) => `Togli ${v.titolo}`} />
      <Aggiungi titolo="Aggiungi un impegno" aperto={aperto} setAperto={setAperto}>
        <form onSubmit={aggiungi} noValidate className="grid gap-3">
          <Campo etichetta="Che impegno è" value={x.nome} onChange={(e) => setX({ ...x, nome: e.target.value })} placeholder="Per esempio Palestra" autoComplete="off" />
          <Segmenti etichetta="Quando" valore={x.ricorrente ? 'si' : 'no'} onCambia={(v) => setX({ ...x, ricorrente: v === 'si' })}
            opzioni={[{ valore: 'si', testo: 'Ogni settimana' }, { valore: 'no', testo: 'Una volta sola' }]} />
          {x.ricorrente
            ? <Giorni etichetta="Giorni" scelti={x.giorni} onCambia={(g) => setX({ ...x, giorni: g })} />
            : <Campo etichetta="Giorno" type="date" value={x.data} onChange={(e) => setX({ ...x, data: e.target.value })} />}
          <div className="grid grid-cols-2 gap-3">
            <Campo etichetta="Dalle" type="time" step={900} value={x.da} onChange={(e) => setX({ ...x, da: e.target.value })} />
            <Campo etichetta="Alle" type="time" step={900} value={x.a} onChange={(e) => setX({ ...x, a: e.target.value })} />
          </div>
          <Esito esito={esito} />
          <div className="flex flex-wrap gap-2"><Pulsante type="submit">Aggiungi impegno</Pulsante><Pulsante variante="testo" onClick={() => { setAperto(false); setEsito(null); }}>Chiudi</Pulsante></div>
        </form>
      </Aggiungi>
      {!aperto && <Esito esito={esito} />}
    </Sezione>
  );
}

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
          <button key={v} type="button" role="radio" aria-checked={tema === v}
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
    <Sezione id="sez-lezioni" titolo="Lezioni" descrizione="Arrivano da sole da orari.units.it per il corso e l’anno scelti, e si aggiornano ogni 6 ore.">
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
  const io = account.utente();
  if (!io) return null;
  return (
    <Sezione id="sez-account" titolo="Account" descrizione={<>Sei entrato come <b className="text-testo">{io.email}</b>. I dati si salvano anche nel tuo account e passano tra iPhone e iPad.</>}>
      <div><Pulsante variante="secondario" disabled={inCorso} onClick={async () => { setInCorso(true); await onEsci(); }}>{inCorso ? 'Esco…' : 'Esci'}</Pulsante></div>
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
  ['grp-corso', 'Corso e lezioni', 'Corso, anno e lezioni da orari.units.it'],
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
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-[14px] bg-tenue text-azione" aria-hidden="true"><Icona nome={icona} size={22} /></span>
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
    <section aria-labelledby="titolo-identita" className="flex items-center gap-4 rounded-scheda bg-superficie p-4 shadow-scheda tablet:p-5">
      <span aria-hidden="true" className="grid h-16 w-16 shrink-0 place-items-center rounded-full bg-azione font-display text-[1.8rem] font-bold uppercase text-su-azione">{iniziale}</span>
      <div className="grid min-w-0 flex-1 gap-0.5">
        <h1 id="titolo-identita" className="truncate text-titolo font-[650] leading-tight">{nome ?? 'Profilo'}</h1>
        {giocatore?.profilo?.nome_ospedale && <p className="truncate text-[0.92rem] text-testo-2">{giocatore.profilo.nome_ospedale}</p>}
        <p className="truncate text-dettaglio font-semibold text-testo-3">{etichetta}{percorso?.attivo ? ` · livello ${percorso.livello.livello}` : ''}</p>
        {io?.email && <p className="truncate text-dettaglio text-testo-3">{io.email}</p>}
      </div>
      <a href="#amici" className="hidden min-h-11 shrink-0 items-center rounded-full px-4 text-[0.88rem] font-semibold text-azione no-underline bordo-sottile tablet:inline-flex">{nome ? 'Modifica in Community' : 'Scegli il nome utente'}</a>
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
        <p className="m-0 grid gap-0.5 pr-3"><span className="font-display text-[1.4rem] font-bold leading-none numeri">{ore(r.settimana)}</span><span className="text-[0.75rem] font-semibold text-testo-3">questa settimana{r.scorsa ? `, la scorsa ${ore(r.scorsa)}` : ''}</span></p>
        <p className="m-0 grid gap-0.5 px-3"><span className="font-display text-[1.4rem] font-bold leading-none numeri">{r.giorniUltimi28}</span><span className="text-[0.75rem] font-semibold text-testo-3">giorni di studio su 28</span></p>
        <p className="m-0 grid gap-0.5 pl-3"><span className="font-display text-[1.4rem] font-bold leading-none numeri">{r.focusMedia ? ore(r.focusMedia) : '–'}</span><span className="text-[0.75rem] font-semibold text-testo-3">Focus in media</span></p>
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
    if (location.hash !== '#profilo-percorso') return undefined;
    const t = setTimeout(() => document.getElementById('profilo-percorso')?.scrollIntoView({ block: 'start' }), 400); // dopo l'entrata della schermata
    return () => clearTimeout(t);
  }, []);
  const etichetta = `${imp.corso === 'odontoiatria' ? 'Odontoiatria' : 'Medicina'} · ${imp.anno}° anno`;
  const gruppo = {
    'grp-studio': (
      <Gruppo key="grp-studio" id="grp-studio" icona="planner" titolo={GRUPPI[0][1]} sotto={`${GRUPPI[0][2]} · al massimo ${formatoDurata(ORDINE_GIORNI.reduce((t, g) => t + (imp.oreStudio[g] === 24 ? 0 : imp.oreStudio[g] ?? 0), 0) * 60)} a settimana`}>
        <Sezione id="sez-giornata" titolo="Giornata e ore di studio"><PassoOre imp={imp} inProfilo /></Sezione>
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
        </Sezione>
      </Gruppo>
    ),
    'grp-corso': (
      <Gruppo key="grp-corso" id="grp-corso" icona="oggi" titolo={GRUPPI[2][1]} sotto={`${etichetta} · ${GRUPPI[2][2]}`}>
        <Sezione id="sez-corso" titolo="Corso e anno" descrizione="Cambiando corso o anno cambiano gli esami; gli appelli già inseriti restano salvati per quel corso e anno.">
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
      <nav aria-label="Sezioni del profilo" className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1">
        {[['profilo-percorso', 'Percorso'], ...GRUPPI.map(([id, nome]) => [id, nome]), ['sez-informazioni', 'Informazioni']].map(([id, nome]) => (
          <button key={id} type="button" onClick={() => vai(id)} className="h-11 shrink-0 whitespace-nowrap rounded-full px-4 text-[0.88rem] font-semibold text-testo-2 bordo-sottile hover:text-azione">{nome}</button>
        ))}
      </nav>
      <div className="grid gap-5 desktop:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] desktop:items-start desktop:gap-6">
        <div className="grid content-start gap-5">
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
