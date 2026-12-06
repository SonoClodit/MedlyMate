// Ospedale: la schermata principale del gioco. Il proprio ospedale in 3D sul telo verde, illuminato dalla
// scialitica (più studi oggi, più luce), il turno di oggi con la prossima sessione e i MedlyPoints che vale,
// la settimana e il negozio "Costruisci" con stadi, reparti e personalizzazione (src/core/ospedale.js).
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { PulsanteFocus } from '../componenti/AvvioFocus.jsx';
import { prossimaAttivita } from './Oggi.jsx';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { NOMI_FACCIATE, COLORI_FACCIATE } from '../componenti/ProfiloGioco.jsx';
import { STADI, REPARTI, SPECIALI, FACCIATE, statoOspedale, saldo, acquista, personalizza, disponibili, verificaSpeciale, costruisciSpeciale, OSPEDALE_INIZIALE } from '@core/ospedale.js';
import { censura } from '@core/moderazione.js';
import { negozioFocus, acquistaFocus, potenziaFocus, statoPotenziamento, livelloReparto, occupazione, coppieSinergia, spostaReparto, riconcilia, sinergieDi, sinergiePerPosizione, avvisiAperti, vistoAvviso, ricolloca, costruisciSpecialeSuTerreno, contoOspedale } from '@core/economia.js';
import { decisioneBozza, giaFatto, nuovaBozza } from '@core/piazzamento.js';
import { validaPosizione, validaNuovaPosizione, trovaPosto, ingombroDi, nomeArea, PIANO_BASE } from '@core/terreno.js';
import { progettiInCorso } from '@core/costruzione.js';
import { progressiCantieri, coppieNuove } from '@core/scenaLogica.js';
import { principaliRichiesti } from '@core/progressione.js';
import { curvaUscita, motoAvviso } from '@sistema/movimento.js';
import { Pulsante, PulsanteSalva } from '../componenti/base.jsx';
import { Esito } from '../componenti/moduli.jsx';
import { Icona } from '../componenti/Icona.jsx';
import { Foglio } from '../componenti/Foglio.jsx';
import { Moneta } from '../componenti/Moneta.jsx';
import { CHIAVI, leggi, scrivi } from '../dati/archivio.js';
import { PITTOGRAMMI, inchiostro } from '../componenti/pittogrammi.js';

const Ospedale3D = lazy(() => import('../ospedale3d/Ospedale3D.jsx'));
const Anteprima3D = lazy(() => import('../ospedale3d/Anteprima3D.jsx'));

export function useOspedale(percorso, eco, adesso = Date.now()) {
  const dati = leggi(CHIAVI.ospedale, OSPEDALE_INIZIALE);
  if (eco?.attivo) { // punti spendibili solo quelli da Focus; acquisto immediato; lo stadio dipende da livello e numero di reparti
    const c = eco.conto;
    const conto = { guadagnati: c.guadagnati, livello: c.livello, saldo: c.saldo };
    return { dati, stato: statoOspedale(dati, c.livello), conto, saldo: c.saldo, negozio: disponibili(dati, conto) };
  }
  const conto = { guadagnati: percorso.punti.totale, livello: percorso.livello.livello };
  const stato = statoOspedale(dati, conto.livello); // lo stadio sale da solo con livello e reparti
  return { dati, stato, conto, saldo: saldo(conto.guadagnati, dati), negozio: disponibili(dati, conto) };
}

// Dopo l'attivazione dei punti da Focus: si spendono solo i punti da Focus, i reparti nascono come cantieri e contano quando sono finiti.
function ospedaleFocus(dati, percorso, eco, adesso) {
  const c = eco.conto;
  const base = statoOspedale({ ...dati, acquisti: (dati.acquisti ?? []).filter((a) => a.tipo !== 'reparto' || c.costruiti.includes(a.voce)) }, c.livello);
  const prossimoStadio = STADI[c.stadio + 1];
  const mancanoReparti = prossimoStadio ? principaliRichiesti(c.stadio + 1, eco.corso).filter((id) => !c.costruiti.includes(id)).length : 0;
  const stato = { ...base, indiceStadio: c.stadio, stadio: STADI[c.stadio].id,
    prossimo: prossimoStadio ? { ...prossimoStadio, mancaLivello: Math.max(0, prossimoStadio.livello - c.livello), mancanoReparti, principali: true, richiesti: principaliRichiesti(c.stadio + 1, eco.corso).length } : null };
  const cantieri = progettiInCorso(dati.progetti, adesso);
  // il terreno libero: i reparti finiti nel loro posto, quelli in costruzione come cantiere sul loro ingombro
  const { posti, lista, riservati } = occupazione(dati, adesso);
  const finiti = Object.fromEntries(Object.entries(posti).filter(([k]) => c.costruiti.includes(k) || SPECIALI.some((x) => x.id === k)));
  const inCantiere = Object.fromEntries(cantieri.filter((p) => p.tipo === 'reparto' && posti[p.reparto]).map((p) => [p.reparto, posti[p.reparto]]));
  stato.terreno = { posti: finiti, cantieri: inCantiere, arrivi: riservati };
  const pubblico = { ...dati, acquisti: (dati.acquisti ?? []).filter((a) => a.tipo !== 'reparto' || c.costruiti.includes(a.voce)) }; // gli amici vedono solo i reparti finiti
  return { dati, pubblico, stato, conto: { ...c, guadagnati: c.guadagnati }, saldo: c.saldo, negozio: negozioFocus({ ospedale: dati, conto: c, adesso }), focus: true, cantieri, avvisi: avvisiAperti(dati, adesso), adesso, T: eco.T, posti, ingombri: lista, terreno: stato.terreno };
}

// La scena: il plastico 3D sul telo, protagonista della pagina. In alto il livello con la strada verso il successivo,
// in basso nome, stadio e "Costruisci". La luce della scialitica in alto cresce con lo studio di oggi; la luce
// dell'ambiente (giorno, tramonto, sera) segue l'ora. Sempre il 3D vero: niente immagini al suo posto.
function Scena({ o, luce, oraMin, percorso, onCostruisci, pronti, piazza = null, modifica = null, comando = null, onTocco = null, onSollevamento = null, progresso = null, barra = null }) {
  const sezione = useRef(null);
  // Dal pulsante la mappa si porta in vista e si allarga; con la pressione lunga sulla scena niente scorrimento né cambio di altezza: il dito è sul reparto
  const daScena = piazza?.origine === 'scena';
  useEffect(() => { if (piazza && !daScena) sezione.current?.scrollIntoView({ block: 'start', behavior: 'smooth' }); }, [piazza?.avvio]); // eslint-disable-line react-hooks/exhaustive-deps
  const s = STADI[o.stato.indiceStadio];
  const descrizione = `${o.stato.nome}: ${s.nome.toLowerCase()} con ${o.stato.reparti.length} ${o.stato.reparti.length === 1 ? 'reparto' : 'reparti'}. Trascina per girarlo${o.focus ? ', tocca un reparto per aprirlo' : ''}.`;
  const lv = percorso.livello;
  const quota = (lv.punti - (lv.livello - 1) * 200) / 200;
  return (
    <section ref={sezione} data-scena aria-labelledby="nome-ospedale" className={`relative isolate overflow-hidden rounded-scheda bg-scena-fondo text-luce shadow-scheda ${piazza && !daScena
      ? 'h-[calc(100dvh-196px)] min-h-[440px] tablet:landscape:h-[calc(100dvh-152px)] desktop:h-[min(calc(100dvh-64px),780px)]'
      : 'h-[clamp(320px,58dvh,560px)] tablet:h-[min(54dvh,620px)] tablet:landscape:h-[calc(100dvh-152px)] tablet:landscape:min-h-[420px] desktop:h-[min(calc(100dvh-64px),780px)]'}`}>
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(120%_75%_at_50%_0%,var(--scena-alto)_0%,var(--scena-fondo)_60%,#071717_100%)]" />
      {/* la scialitica: la sua luce è lo studio di oggi */}
      <div aria-hidden="true" className="pointer-events-none absolute left-1/2 top-[-70px] h-[260px] w-[360px] -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,rgba(244,251,248,0.55),rgba(244,251,248,0)_70%)] transition-opacity duration-700"
        style={{ opacity: 0.25 + 0.75 * luce }} />
      <Suspense fallback={<CaricamentoScena />}>
        <Ospedale3D stato={o.stato} etichetta={descrizione} luce={oraMin} modifica={modifica} comando={comando} sulTocco={onTocco} sulSollevamento={onSollevamento} progresso={progresso} />
      </Suspense>
      {!piazza && <a href="#profilo-percorso" aria-label={`Livello ${lv.livello}, ${lv.manca} punti al ${lv.livello + 1}: apri il tuo percorso`}
        className="focus-premi absolute left-3 top-3 flex min-h-11 items-center gap-2.5 rounded-full bg-[rgba(7,23,23,0.78)] py-1.5 pl-1.5 pr-4 text-luce no-underline shadow-[inset_0_0_0_1px_rgba(255,255,255,0.16)]">
        <span className="grid h-8 w-8 place-items-center rounded-full bg-moneta font-display text-[1rem] font-bold text-[#3A2600] numeri" aria-hidden="true">{lv.livello}</span>
        <span className="grid gap-1">
          <span className="text-[0.8rem] font-bold leading-none">Livello</span>
          <span className="h-1 w-20 overflow-hidden rounded-full bg-white/20" aria-hidden="true"><span className="block h-full rounded-full bg-moneta" style={{ width: `${Math.max(4, quota * 100)}%` }} /></span>
        </span>
      </a>}
      {piazza ? barra : <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 bg-gradient-to-t from-[#071717]/85 to-transparent p-4 pt-12">
        <div className="grid min-w-0">
          <h2 id="nome-ospedale" className="line-clamp-2 font-display text-[1.3rem] font-bold leading-tight text-luce [text-wrap:balance]">{o.stato.nome}</h2>
          <p className="text-dettaglio font-semibold text-[#B6CEC7]">{s.nome} · {o.stato.reparti.length} {o.stato.reparti.length === 1 ? 'reparto' : 'reparti'}</p>
        </div>
        <button type="button" onClick={onCostruisci}
          className="pointer-events-auto relative inline-flex h-12 shrink-0 items-center gap-2 rounded-full bg-moneta px-4 font-bold text-[#3A2600] shadow-[0_10px_24px_-12px_rgba(240,185,74,0.8)] transition-transform active:scale-[0.97]">
          <Icona nome="costruisci" size={20} />Costruisci
          {pronti > 0 && <span className="absolute -right-1 -top-1 grid h-6 min-w-6 place-items-center rounded-full bg-[#C7343A] px-1.5 text-[0.75rem] font-bold text-white numeri" aria-label={`${pronti} da costruire`}>{pronti}</span>}
        </button>
      </div>}
    </section>
  );
}

// Mentre Three.js e i modelli arrivano: una cupola che respira piano (ferma con "riduci movimento")
function CaricamentoScena() {
  return (
    <div role="status" className="grid h-full place-items-center content-center gap-3 text-center text-dettaglio font-semibold text-luce/80">
      <span aria-hidden="true" className="h-24 w-24 animate-pulse rounded-full bg-[radial-gradient(closest-side,rgba(244,251,248,0.35),transparent)] motion-reduce:animate-none" />
      Preparo il tuo ospedale…
    </div>
  );
}

// La crescita: dove sei, che cosa serve per lo stadio dopo, quanti MedlyPoints hai e che cosa puoi costruire adesso.
// Tutto dai dati dell'ospedale (src/core/ospedale.js): qui non si calcola niente.
function Meta({ etichetta, valore, serve }) {
  const quota = serve ? Math.min(1, valore / serve) : 1;
  return (
    <div className="grid gap-1">
      <div className="flex items-baseline justify-between text-[0.88rem]"><span className="font-semibold">{etichetta}</span><span className="font-semibold text-testo-2 numeri">{Math.min(valore, serve)} su {serve}</span></div>
      <div className="h-2 overflow-hidden rounded-full bg-traccia" role="progressbar" aria-label={etichetta} aria-valuemin={0} aria-valuemax={serve} aria-valuenow={Math.min(valore, serve)}>
        <div className="h-full rounded-full bg-grafica" style={{ width: `${Math.max(quota ? 3 : 0, quota * 100)}%` }} />
      </div>
    </div>
  );
}

function Crescita({ o, pronti, onCostruisci }) {
  const s = STADI[o.stato.indiceStadio];
  const p = o.stato.prossimo;
  const prossimo = p ? STADI.find((x) => x.id === p.id) : null;
  return (
    <section aria-labelledby="crescita-titolo" className="grid gap-4 rounded-scheda bg-superficie p-4 shadow-scheda tablet:p-5">
      <div className="flex items-center justify-between gap-3">
        <div className="grid min-w-0">
          <h2 id="crescita-titolo" className="text-sezione font-[650]">{s.nome}</h2>
          <p className="text-dettaglio font-semibold text-testo-3">{prossimo ? `Verso ${prossimo.nome.toLowerCase()}` : 'Hai raggiunto lo stadio più alto'}</p>
        </div>
        <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-tenue py-1 pl-1 pr-3 font-display text-[1.05rem] font-bold text-moneta-testo numeri" aria-label={`${o.saldo.toLocaleString('it-IT')} MedlyPoints da spendere`}>
          <Moneta size={26} />{o.saldo.toLocaleString('it-IT')}
        </span>
      </div>
      {p && (
        <div className="grid gap-3">
          <Meta etichetta="Livello richiesto" valore={o.conto.livello} serve={p.livello} />
          {o.focus
            ? <Meta etichetta="Reparti principali costruiti" valore={Math.max(0, p.richiesti - p.mancanoReparti)} serve={p.richiesti} />
            : <Meta etichetta="Reparti costruiti" valore={o.stato.reparti.length} serve={p.reparti} />}
          <p className="text-dettaglio text-testo-3">{o.focus ? 'Lo stadio non si compra: arriva da solo con il livello e tutti i reparti principali degli stadi prima. Gli altri reparti sono un extra.' : 'Lo stadio non si compra: arriva da solo quando hai il livello e i reparti, studiando e costruendo.'}</p>
        </div>
      )}
      <div className="flex items-center justify-between gap-3 rounded-riga bg-superficie-2 p-2 pl-4">
        <p className="m-0 text-[0.9rem] font-semibold">{pronti > 0 ? `${pronti} ${pronti === 1 ? 'reparto che puoi costruire' : 'reparti che puoi costruire'} adesso` : 'Nessun reparto alla tua portata: studia e guadagna MedlyPoints'}</p>
        <Pulsante variante="secondario" onClick={onCostruisci} className="shrink-0">Apri</Pulsante>
      </div>
    </section>
  );
}

// I reparti già costruiti, con il loro segno: l'ospedale in elenco accanto a quello in 3D
function Reparti({ o, onCostruisci, onReparto }) {
  const fatti = o.negozio.filter((x) => x.tipo === 'reparto' && x.stato === 'fatto');
  const speciali = SPECIALI.filter((x) => o.stato.speciali.includes(x.id));
  return (
    <section aria-labelledby="reparti-titolo" className="grid gap-3 rounded-scheda bg-superficie p-4 shadow-scheda tablet:p-5">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="reparti-titolo" className="text-sezione font-[650]">I tuoi reparti</h2>
        <span className="text-dettaglio font-semibold text-testo-3 numeri">{fatti.length + speciali.length}</span>
      </div>
      {fatti.length + speciali.length === 0 ? (
        <div className="grid justify-items-start gap-3">
          <p className="text-[0.92rem] text-testo-2">L’ospedale è ancora un ambulatorio vuoto: il primo reparto costa pochi MedlyPoints.</p>
          <Pulsante variante="secondario" onClick={onCostruisci}>Vedi i reparti</Pulsante>
        </div>
      ) : (
        <ul className="m-0 grid list-none grid-cols-2 gap-2 p-0">
          {fatti.map((x) => {
            const liv = o.focus ? livelloReparto(o.dati, x.id, o.adesso) : 1;
            const corpo = (
              <>
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[10px]" style={{ background: x.colore }} aria-hidden="true">
                  {PITTOGRAMMI[x.id] && <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke={inchiostro(x.colore)} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={PITTOGRAMMI[x.id]} /></svg>}
                </span>
                <span className="grid min-w-0 text-left"><span className="text-[0.88rem] font-semibold leading-tight">{x.nome}</span>{o.focus && <span className="text-[0.75rem] font-semibold text-testo-3 numeri">Livello {liv}</span>}</span>
              </>
            );
            return o.focus
              ? <li key={x.id} className="list-none"><button type="button" onClick={() => onReparto(x)} aria-label={`${x.nome}, livello ${liv}: apri il reparto`} className="flex min-h-11 w-full items-center gap-2.5 rounded-riga bg-superficie-2 p-2 text-left">{corpo}</button></li>
              : <li key={x.id} className="flex items-center gap-2.5 rounded-riga bg-superficie-2 p-2">{corpo}</li>;
          })}
          {speciali.map((x) => (
            <li key={x.id} className="flex items-center gap-2.5 rounded-riga bg-tenue p-2">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[10px] bg-moneta" aria-hidden="true"><Icona nome="amici" size={20} className="text-[#3A2600]" /></span>
              <span className="min-w-0 text-[0.88rem] font-semibold leading-tight">{x.nome}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

// Livello e settimana, compatti.
function Percorso({ p, prossima = null }) {
  const quota = (p.livello.punti - (p.livello.livello - 1) * 200) / 200;
  return (
    <div className="grid gap-3 rounded-scheda bg-superficie p-4 shadow-scheda tablet:p-5">
    <a href="#profilo-percorso" className="grid gap-3 text-testo no-underline">
      <div className="flex items-center gap-3">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-tenue font-display text-[1.15rem] font-bold text-azione numeri" aria-hidden="true">{p.livello.livello}</span>
        <span className="grid min-w-0 flex-1 gap-1">
          <span className="font-bold">Livello <span className="sr-only">{p.livello.livello}</span><span className="font-semibold text-testo-3 numeri" aria-hidden="true">· {p.livello.manca} punti al {p.livello.livello + 1}</span><span className="sr-only">, {p.livello.manca} punti al {p.livello.livello + 1}</span></span>
          <span className="h-1.5 overflow-hidden rounded-full bg-traccia"><span className="block h-full rounded-full bg-grafica" style={{ width: `${Math.max(3, quota * 100)}%` }} /></span>
        </span>
        <Icona nome="freccia" size={16} className="text-testo-3" />
      </div>
      <p className="text-dettaglio text-testo-3">{p.costanza.giorni} {p.costanza.giorni === 1 ? 'giorno' : 'giorni'} di studio questa settimana · {p.traguardi.filter((t) => t.ottenuto).length} di {p.traguardi.length} traguardi</p>
    </a>
    {/* i punti arrivano dallo studio in Focus: un tocco e si parte dal prossimo passo del piano (o si apre Focus) */}
    <PulsanteFocus esameId={prossima?.esameId} argomento={prossima?.etichetta} bloccoId={prossima?.id} minuti={prossima?.minuti} nome={prossima?.esame}
      etichetta="Studia in Focus" variante="discreto" className="w-full justify-center" />
    </div>
  );
}

// Quello che è successo da solo: un reparto spostato d'ufficio dopo un conflitto tra dispositivi, un reparto senza più posto, saldo o costruttori
// oltre il limite per due acquisti fatti insieme. Niente avviene in silenzio: si legge, e si può scegliere un altro posto (gratis).
function AvvisiTerreno({ o, onScegli, onVisto }) {
  const nome = (id) => REPARTI.find((r) => r.id === id)?.nome ?? SPECIALI.find((r) => r.id === id)?.nome ?? id;
  const c = o.conto;
  if (!o.avvisi.length && !c.debito && !c.costruttoriOltre) return null;
  return (
    <section aria-label="Cose da sapere sul tuo ospedale" className="grid gap-2 rounded-scheda bg-superficie p-4 shadow-[var(--ombra-scheda,0_1px_2px_rgba(0,0,0,0.06)),inset_0_0_0_2px_#E8A06A] tablet:landscape:col-span-full desktop:col-span-full">
      {o.avvisi.map((v) => (
        <div key={v.id} role="status" className="grid gap-2">
          <p className="m-0 font-semibold">{v.tipo === 'spostato'
            ? `${nome(v.reparto)} è stato spostato: due dispositivi lo avevano messo dove stava già ${nome(v.con)}. Nessun progresso è andato perso.`
            : `Non c’è più posto per ${nome(v.reparto)}: non è sparito, ma per ora non è sulla mappa.`}</p>
          <div className="flex flex-wrap gap-2">
            <Pulsante variante="secondario" className="!h-11 !px-3.5" onClick={() => onScegli({ modo: 'ricolloca', x: { id: v.reparto, nome: nome(v.reparto), colore: REPARTI.find((r) => r.id === v.reparto)?.colore ?? SPECIALI.find((r) => r.id === v.reparto)?.colore }, da: v.tipo === 'spostato' ? o.posti[v.reparto] : null })}>Scegli tu dove</Pulsante>
            {v.tipo === 'spostato' && <Pulsante variante="secondario" className="!h-11 !px-3.5" onClick={() => onVisto(v.id)}>Va bene così</Pulsante>}
          </div>
        </div>))}
      {c.debito > 0 && <p role="status" className="m-0 text-dettaglio text-testo-2">Due acquisti fatti insieme hanno superato i tuoi punti di <b className="numeri">{c.debito.toLocaleString('it-IT')}</b>: li coprono i prossimi MedlyPoints guadagnati. Nessun reparto è stato tolto.</p>}
      {c.costruttoriOltre > 0 && <p role="status" className="m-0 text-dettaglio text-testo-2">Due dispositivi hanno avviato lavori insieme: ci sono {c.costruttoriOltre === 1 ? 'un lavoro' : `${c.costruttoriOltre} lavori`} in più dei costruttori. Nessuno viene annullato; i nuovi lavori ripartono quando si libera un costruttore.</p>}
    </section>
  );
}

// I lavori in corso (solo dopo l'attivazione dei punti da Focus): un costruttore per cantiere, il tempo viene dai timestamp.
function Cantieri({ o }) {
  const tot = o.conto.costruttoriLiberi + o.cantieri.length;
  const resta = (p) => { const m = Math.max(1, Math.ceil((p.fine - o.adesso) / 60000)); return m >= 1440 ? `${Math.ceil(m / 1440)} g` : m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min`; };
  const nome = (id) => REPARTI.find((r) => r.id === id)?.nome ?? id;
  return (
    <section aria-labelledby="cantieri" className="grid gap-2 rounded-scheda bg-superficie p-4 shadow-scheda tablet:p-5">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="cantieri" className="text-[1rem] font-bold">Cantieri</h2>
        <span className="text-dettaglio font-semibold text-testo-3 numeri">{o.cantieri.length} di {tot} {tot === 1 ? 'costruttore' : 'costruttori'} al lavoro</span>
      </div>
      {o.cantieri.length === 0
        ? <p className="m-0 text-dettaglio text-testo-3">Nessun lavoro in corso: scegli un reparto da costruire.</p>
        : <ul className="m-0 grid list-none gap-1.5 p-0">{o.cantieri.map((p) => (
            <li key={p.id} className="flex items-center justify-between gap-3 rounded-riga bg-superficie-2 px-3 py-2">
              <span className="min-w-0 truncate font-semibold">{p.tipo === 'potenziamento' ? `Potenziamento: ${nome(p.reparto)}` : nome(p.reparto)}</span>
              <span className="shrink-0 text-dettaglio font-bold text-testo-2 numeri">{resta(p)}</span>
            </li>))}</ul>}
    </section>
  );
}

// La barra del piazzamento, in basso sulla mappa: che cosa si sta mettendo, se il posto è valido (e perché no), le sinergie che nascerebbero,
// e i comandi. Il trascinamento sta sulla mappa; qui ci sono le alternative senza dita (frecce, ruota) e la conferma.
const FRECCE = [
  { nome: 'su', d: [0, -1], posto: 'col-start-2 row-start-1', giro: '-rotate-90' },
  { nome: 'sinistra', d: [-1, 0], posto: 'col-start-1 row-start-2', giro: 'rotate-180' },
  { nome: 'giù', d: [0, 1], posto: 'col-start-2 row-start-2', giro: 'rotate-90' },
  { nome: 'destra', d: [1, 0], posto: 'col-start-3 row-start-2', giro: '' },
];
function BarraPiazzamento({ p, saldo, onAnnulla, onConferma, onRuota, onSposta, compatta = false }) {
  const [frecce, setFrecce] = useState(false);
  const nuovo = p.modo === 'nuovo' || p.modo === 'nuovo-speciale';
  const verbo = nuovo ? 'Costruisci' : p.modo === 'ricolloca' ? 'Risistema' : 'Sposta';
  const e = p.esito;
  const valido = Boolean(e?.ok) && !e?.uguale;
  const n = e?.partner?.length ?? 0;
  const messaggio = p.errore
    ?? (!p.mosso ? 'Trascina il reparto o tocca un punto libero'
      : !e ? '' : !e.ok ? `${e.motivo}${e.con ? ` (${REPARTI.find((r) => r.id === e.con)?.nome ?? SPECIALI.find((r) => r.id === e.con)?.nome ?? e.con})` : ''}` : e.uguale ? 'È già qui: scegli un altro posto' : `Posto libero${n > 0 ? ` · ${n} ${n === 1 ? 'sinergia' : 'sinergie'}` : ' · nessuna sinergia qui'}`);
  const rosso = Boolean(p.errore) || (p.mosso && e && !e.ok);
  const mancano = nuovo && saldo < p.costo;
  return (
    <div role="region" aria-label={`${verbo} ${p.nome}`} className="absolute inset-x-2 bottom-2 z-10 grid gap-2.5 rounded-scheda bg-[rgba(7,23,23,0.93)] p-3 text-luce shadow-[0_-10px_30px_-12px_rgba(0,0,0,0.6),inset_0_0_0_1px_rgba(255,255,255,0.14)]">
      {frecce && (
        <div className="absolute bottom-full right-0 mb-2 grid grid-cols-3 gap-1 rounded-scheda bg-[rgba(7,23,23,0.93)] p-1.5 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.14)]" role="group" aria-label="Sposta di una cella">
          {FRECCE.map((f) => (
            <button key={f.nome} type="button" aria-label={`Sposta di una cella a ${f.nome}`} onClick={() => onSposta(f.d[0], f.d[1])}
              className={`grid h-11 w-11 place-items-center rounded-riga bg-white/10 active:bg-white/20 ${f.posto}`}>
              <Icona nome="freccia" size={20} className={f.giro} />
            </button>))}
        </div>
      )}
      <div className="flex items-center gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[11px]" style={{ background: p.colore }} aria-hidden="true">
          {PITTOGRAMMI[p.id] && <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke={inchiostro(p.colore)} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={PITTOGRAMMI[p.id]} /></svg>}
        </span>
        <div className="grid min-w-0 flex-1">
          <p className="m-0 truncate font-bold">{verbo} {p.nome.toLowerCase()}</p>
          <p role="status" className={`m-0 min-h-[1.25rem] text-dettaglio font-semibold leading-snug ${rosso ? 'text-[#FFA3A3]' : p.mosso && valido ? 'text-[#7FF0C0]' : 'text-[#B6CEC7]'}`}>{messaggio}</p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={onAnnulla} className="inline-flex h-11 shrink-0 items-center gap-1.5 rounded-full px-3.5 font-semibold shadow-[inset_0_0_0_1.5px_rgba(255,255,255,0.35)]">Annulla</button>
        <button type="button" onClick={onRuota} aria-label="Ruota di 90 gradi" className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white/10"><Icona nome="ruota" size={20} /></button>
        <button type="button" onClick={() => setFrecce((v) => !v)} aria-pressed={frecce} aria-label="Frecce per spostare di una cella" className={`grid h-11 w-11 shrink-0 place-items-center rounded-full ${frecce ? 'bg-white/30' : 'bg-white/10'}`}><Icona nome="cambia" size={20} /></button>
        <button type="button" disabled={!valido || mancano} onClick={onConferma}
          className={`ml-auto inline-flex h-11 ${compatta ? 'min-w-[8rem]' : 'min-w-[9.5rem]'} flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-moneta px-3.5 font-bold text-[#3A2600] disabled:cursor-not-allowed disabled:opacity-45`}>
          {nuovo ? <>Costruisci{p.costo > 0 && <><Moneta size={18} /><span className="numeri">{p.costo.toLocaleString('it-IT')}</span></>}</> : <><Icona nome="spunta" size={18} />{p.modo === 'ricolloca' ? 'Metti qui' : 'Sposta qui'}</>}
        </button>
      </div>
      {mancano && <p className="m-0 text-dettaglio font-semibold text-[#FFA3A3]">Ti mancano {(p.costo - saldo).toLocaleString('it-IT')} MedlyPoints</p>}
    </div>
  );
}

// Il reparto: livello, requisiti per il successivo, ore di Focus fatte, lavori in corso. Il potenziamento non costa MedlyPoints
// e non cambia i punti che si guadagnano: usa un costruttore e le ore di Focus fatte dopo la costruzione.
function FoglioSpeciale({ o, x, onChiudi, onPiazza }) {
  const qui = o.posti[x.id];
  const partner = qui ? sinergieDi(o.dati, x.id, o.adesso) : [];
  return (
    <Foglio titolo={x.nome} onChiudi={onChiudi}>
      <p className="m-0 text-testo-2">{x.descrizione} Si è sbloccato studiando con gli amici.</p>
      <p className="m-0 text-testo-2">Area: {nomeArea(x.id) ?? 'libera'}{partner.length ? ` · sinergie: ${partner.length}` : ''}.</p>
      <Pulsante variante="secondario" onClick={() => onPiazza({ modo: 'sposta', x, da: qui })}><Icona nome="cambia" size={18} />Sposta il reparto</Pulsante>
      <p className="m-0 text-dettaglio text-testo-3">Gratis e subito: non usa costruttori né MedlyPoints.</p>
    </Foglio>
  );
}

function FoglioReparto({ o, x, onChiudi, onFatto, onPiazza }) {
  if (SPECIALI.some((q) => q.id === x.id)) return <FoglioSpeciale o={o} x={x} onChiudi={onChiudi} onPiazza={onPiazza} />;
  const st = statoPotenziamento({ ospedale: o.dati, id: x.id, sessioni: leggi(CHIAVI.sessioni, []), T: o.T, adesso: o.adesso });
  const ore = (min) => `${Math.floor(min / 60)} h ${String(Math.round(min % 60)).padStart(2, '0')} min`;
  const resta = (ms) => { const m = Math.max(1, Math.ceil(ms / 60000)); return m >= 1440 ? `${Math.floor(m / 1440)} g ${Math.floor((m % 1440) / 60)} h` : m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min`; };
  const liberi = o.conto.costruttoriLiberi;
  const potenzia = () => {
    const adesso = Date.now();
    const r = potenziaFocus({ ospedale: leggi(CHIAVI.ospedale, OSPEDALE_INIZIALE), id: x.id, focusMinDopo: st.haiMin, adesso, stadioOspedale: o.conto.stadio, idProgetto: `potenziamento:${x.id}:${st.livelloNuovo}` });
    if (r.errore) { onFatto(r.errore); return; }
    scrivi(CHIAVI.ospedale, r.ospedale);
    onFatto(`${x.nome}: lavori di potenziamento iniziati`);
    onChiudi();
  };
  const quota = st.serveMin ? Math.min(1, st.haiMin / st.serveMin) : 1;
  const qui = o.posti[x.id];
  const inViaggio = (o.dati.mappa?.[x.id]?.fino ?? 0) > o.adesso;
  const fisso = x.id === 'giardino' || x.id === 'eliporto';
  const partner = o.focus && qui ? sinergieDi(o.dati, x.id, o.adesso) : [];
  return (
    <Foglio titolo={x.nome} onChiudi={onChiudi}>
      <p className="m-0 font-semibold">Livello {st.livello} di 3</p>
      {st.stato === 'in-costruzione' && <p className="m-0 text-testo-2">Il reparto è in costruzione: mancano {resta(st.restaMs)}. Dopo i lavori potrai potenziarlo.</p>}
      {st.stato === 'incorso' && <p className="m-0 text-testo-2">Potenziamento al livello {st.livelloNuovo} in corso: mancano <b className="numeri">{resta(st.restaMs)}</b>. Il tempo passa anche se non apri l’app.</p>}
      {st.stato === 'massimo' && <p className="m-0 text-testo-2">Questo reparto è al livello massimo.</p>}
      {(st.stato === 'focus' || st.stato === 'possibile') && (
        <div className="grid gap-2">
          <p className="m-0 text-testo-2">Per il livello {st.livelloNuovo} servono <b className="numeri">{ore(st.serveMin)}</b> di Focus dopo la costruzione (per i reparti già presenti conta il Focus dall’attivazione). Ne hai <b className="numeri">{ore(st.haiMin)}</b>.</p>
          <div role="progressbar" aria-valuemin={0} aria-valuemax={st.serveMin} aria-valuenow={Math.min(st.haiMin, st.serveMin)} aria-label="Ore di Focus per il potenziamento" className="h-2 overflow-hidden rounded-full bg-traccia"><div className="h-full rounded-full bg-grafica" style={{ width: `${Math.max(2, quota * 100)}%` }} /></div>
          <Pulsante disabled={st.stato !== 'possibile' || liberi < 1} onClick={potenzia}><Icona nome="costruisci" size={18} />Potenzia al livello {st.livelloNuovo}</Pulsante>
          {st.stato === 'possibile' && liberi < 1 && <p className="m-0 text-dettaglio text-testo-3">Tutti i costruttori sono al lavoro: aspetta che uno si liberi.</p>}
          {st.stato === 'focus' && <p className="m-0 text-dettaglio text-testo-3">Mancano <span className="numeri">{ore(st.mancanoMin)}</span> di Focus.</p>}
        </div>
      )}
      <p className="m-0 text-dettaglio text-testo-3">Potenziare non costa MedlyPoints e non cambia i punti che guadagni: usa un costruttore e un po’ di tempo.</p>
      {qui && <p className="m-0 text-testo-2">Area: {nomeArea(x.id)}{inViaggio ? ' · spostamento in corso' : ''}.</p>}
      {qui && (partner.length > 0
        ? <p className="m-0 text-testo-2">Sinergie attive: <b>{partner.map((id) => REPARTI.find((r) => r.id === id)?.nome ?? id).join(', ')}</b>. Ogni sinergia accorcia del 10% i nuovi lavori (al massimo 30%).</p>
        : <p className="m-0 text-dettaglio text-testo-3">Nessuna sinergia: i reparti che si aiutano, se vicini, accorciano i lavori.</p>)}
      {!fisso && qui && !inViaggio && st.stato !== 'in-costruzione' && st.stato !== 'incorso' && (
        <div className="grid gap-2">
          <Pulsante variante="secondario" disabled={liberi < 1} onClick={() => onPiazza({ modo: 'sposta', x, da: qui })}><Icona nome="cambia" size={18} />Sposta il reparto</Pulsante>
          {liberi < 1 && <p className="m-0 text-dettaglio text-testo-3">Tutti i costruttori sono al lavoro: aspetta che uno si liberi.</p>}
          <p className="m-0 text-dettaglio text-testo-3">Spostare non costa MedlyPoints: usa un costruttore per un po’ di tempo. Livello e potenziamenti restano, le sinergie si aggiornano da sole.</p>
        </div>
      )}
    </Foglio>
  );
}

// Il negozio: prossimo stadio, reparti, personalizzazione. Ogni voce dice perché si può o non si può comprare.
function Costruisci({ o, onChiudi, onFatto, sessioniInsieme = 0, onInvita, onPiazza }) {
  const [esito, setEsito] = useState(null);
  const [nome, setNome] = useState(o.stato.nome);
  const [erroreNome, setErroreNome] = useState(null); // sotto il campo, dove lo si vede
  const [daConfermare, setDaConfermare] = useState(null); // la voce da comprare, in attesa di conferma
  const compra = (x) => {
    setDaConfermare(null);
    const adesso = Date.now();
    const r = o.focus
      ? acquistaFocus(leggi(CHIAVI.ospedale, OSPEDALE_INIZIALE), x.id, o.conto, adesso, `cantiere:${x.id}:${adesso}`)
      : acquista(leggi(CHIAVI.ospedale, OSPEDALE_INIZIALE), { tipo: x.tipo, id: x.id }, o.conto, new Date(adesso).toISOString());
    if (r.errore) { setEsito({ errore: r.errore }); return; }
    // prima si chiude il negozio, poi il pezzo arriva sull'ospedale (così si vede scendere e attaccarsi)
    setTimeout(() => scrivi(CHIAVI.ospedale, r.ospedale), 420);
    // se con questo reparto arriva lo stadio nuovo, lo si dice
    if (o.focus) { onFatto(`${x.nome}: i lavori sono iniziati`); onChiudi(); return; }
    const dopo = statoOspedale(r.ospedale, o.conto.livello);
    onFatto(dopo.indiceStadio > o.stato.indiceStadio ? `${x.nome} costruito: ora è ${STADI[dopo.indiceStadio].conArticolo}` : `${x.nome} costruito`);
    onChiudi();
  };
  const cambia = (campi) => {
    const r = personalizza(leggi(CHIAVI.ospedale, OSPEDALE_INIZIALE), campi);
    if (r.errore) { if (campi.nome !== undefined) setErroreNome(r.errore); else setEsito({ errore: r.errore }); return false; }
    scrivi(CHIAVI.ospedale, r.ospedale);
    if (campi.nome !== undefined) { setErroreNome(null); setNome(r.ospedale.nome); } else setEsito(null);
    return true;
  };
  const prossimo = o.stato.prossimo; // { livello, reparti, mancaLivello, mancanoReparti } o null
  // per stadio e, dentro lo stadio, dal più economico: l'anteprima iniziale è il primo della lista
  const ordine = (x) => STADI.findIndex((st) => st.id === x.stadio);
  const speciali = SPECIALI.map((x) => { const v = verificaSpeciale(o.dati, x.id, sessioniInsieme); return { ...x, tipo: 'speciale', stato: v.stato, motivo: v.errore }; });
  const costruisciInsieme = (x) => {
    if (o.focus) { onPiazza({ modo: 'nuovo-speciale', x }); return; }
    const r = costruisciSpeciale(leggi(CHIAVI.ospedale, OSPEDALE_INIZIALE), x.id, sessioniInsieme, new Date().toISOString());
    if (r.errore) { setEsito({ errore: r.errore }); return; }
    setTimeout(() => scrivi(CHIAVI.ospedale, r.ospedale), 420);
    onFatto(`${x.nome} costruita studiando con gli amici`);
    onChiudi();
  };
  const reparti = o.negozio.filter((x) => x.tipo === 'reparto').sort((a, b) => ordine(a) - ordine(b) || a.costo - b.costo || a.nome.localeCompare(b.nome, 'it'));
  // l'anteprima 3D mostra il reparto scelto (all'inizio il primo che si può costruire, o il primo non ancora fatto)
  const [scelto, setScelto] = useState(() => (reparti.find((x) => x.stato === 'pronto') ?? reparti.find((x) => x.stato !== 'fatto') ?? reparti[0])?.id);
  const inVista = reparti.find((x) => x.id === scelto) ?? speciali.find((x) => x.id === scelto);
  // personalizzando nome o facciata l'anteprima mostra tutto l'ospedale, con l'insegna che cambia mentre si scrive
  const TUTTO = '__ospedale';
  const anteprimaOspedale = { ...o.stato, nome: censura(nome.trim()) || 'Il tuo ospedale' }; // sull'insegna le parolacce escono censurate
  const Voce = ({ x }) => {
    const pronta = x.stato === 'pronto';
    const selezionabile = x.tipo === 'reparto' || x.tipo === 'speciale';
    return (
      <li className={`flex items-center gap-3 rounded-riga p-2 ${x.stato === 'fatto' ? 'bg-tenue' : 'bordo-sottile'} ${selezionabile && scelto === x.id ? 'shadow-[inset_0_0_0_2px_var(--grafica)]' : ''}`}>
        <button type="button" disabled={!selezionabile} onClick={() => { setScelto(x.id); setDaConfermare(null); }} aria-pressed={selezionabile ? scelto === x.id : undefined}
          aria-label={selezionabile ? `Guarda ${x.nome} in 3D` : undefined}
          className="flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-[12px] p-1 text-left disabled:cursor-default">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[11px]" style={{ background: x.colore ?? 'var(--camice)' }} aria-hidden="true">
            {x.tipo === 'reparto' && PITTOGRAMMI[x.id]
              ? <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke={inchiostro(x.colore)} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={PITTOGRAMMI[x.id]} /></svg>
              : <Icona nome={x.tipo === 'speciale' ? 'amici' : 'ospedale'} size={22} className={x.tipo === 'speciale' ? 'text-[#0B2223]' : 'text-white'} />}
          </span>
          <span className="grid min-w-0 flex-1">
            <span className="font-bold">{x.nome}</span>
            <span className={`text-dettaglio ${x.stato === 'fatto' ? 'inline-flex items-center gap-1 font-semibold text-azione' : 'text-testo-3'}`}>
              {x.stato === 'fatto' ? <><Icona nome="spunta" size={14} />Nel tuo ospedale</> : x.stato === 'incorso' ? 'In costruzione' : x.stato === 'pronto' ? (x.descrizione ?? 'Puoi costruirlo') : x.motivo}
            </span>
            {selezionabile && scelto === x.id && <span className="text-[0.72rem] font-bold text-grafica">In anteprima</span>}
          </span>
        </button>
        {x.stato !== 'fatto' && x.tipo === 'speciale' && (
          pronta
            ? <Pulsante onClick={() => costruisciInsieme(x)} className="!h-11 shrink-0 !px-3.5"><Icona nome="costruisci" size={18} />Costruisci</Pulsante>
            : <span className="shrink-0 rounded-full bg-superficie-2 px-3 py-1.5 text-dettaglio font-bold text-testo-2 numeri" aria-label={`${Math.min(sessioniInsieme, x.insieme)} di ${x.insieme} sessioni insieme`}>{Math.min(sessioniInsieme, x.insieme)}/{x.insieme}</span>
        )}
        {x.stato !== 'fatto' && x.tipo !== 'speciale' && (
          <Pulsante variante={pronta ? 'principale' : 'secondario'} disabled={!pronta} onClick={() => { if (o.focus && x.tipo === 'reparto' && ingombroDi(x.id)) onPiazza({ modo: 'nuovo', x }); else { setDaConfermare(x); if (x.tipo === 'reparto') setScelto(x.id); } }} className="!h-11 shrink-0 !px-3.5"
            aria-label={`Costruisci ${x.nome} per ${x.costo} MedlyPoints`}>
            <Moneta size={18} /><span className="numeri">{x.costo.toLocaleString('it-IT')}</span>
          </Pulsante>
        )}
      </li>
    );
  };
  return (
    <Foglio titolo="Costruisci" onChiudi={onChiudi}>
      <p className="flex items-center gap-2 text-[0.95rem] text-testo-2">Hai <Moneta size={22} /><b className="font-display text-[1.1rem] text-moneta-testo numeri">{o.saldo.toLocaleString('it-IT')}</b> MedlyPoints da spendere: si guadagnano studiando in Focus.</p>
      {o.focus && <p className="m-0 text-dettaglio text-testo-3">Si spendono i punti guadagnati in Focus. Quelli di prima restano nel tuo livello e in classifica. Ogni reparto richiede un costruttore libero e un po’ di tempo: {o.conto.costruttoriLiberi} {o.conto.costruttoriLiberi === 1 ? 'libero' : 'liberi'} adesso.</p>}
      {(inVista || scelto === TUTTO) && (
        <div className="sticky -top-5 z-10 -mx-5 bg-superficie px-5 pb-2 pt-5">
        <figure className="relative isolate m-0 h-[210px] overflow-hidden rounded-scheda bg-scena-fondo shadow-[0_12px_24px_-14px_rgba(0,0,0,0.6)]">
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(110%_80%_at_50%_0%,var(--scena-alto)_0%,var(--scena-fondo)_65%)]" />
          {scelto === TUTTO
            ? <Suspense fallback={null}><Ospedale3D vicino stato={anteprimaOspedale} etichetta={`Anteprima: ${anteprimaOspedale.nome}`} /></Suspense>
            : <Suspense fallback={null}><Anteprima3D reparto={inVista.id} etichetta={`Anteprima 3D: ${inVista.nome}`} /></Suspense>}
          {scelto === TUTTO ? (
            <figcaption className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-between gap-3 bg-gradient-to-t from-[#071717]/85 to-transparent p-3 pt-8 text-luce">
              <span className="truncate font-bold">Il tuo ospedale</span>
              <span className="shrink-0 text-dettaglio font-semibold text-[#B6CEC7]">L’insegna cambia mentre scrivi</span>
            </figcaption>
          ) : (
          <figcaption className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-between gap-3 bg-gradient-to-t from-[#071717]/85 to-transparent p-3 pt-8 text-luce">
            <span className="inline-flex items-center gap-2 font-bold"><span className="h-3 w-3 rounded-full" style={{ background: inVista.colore }} aria-hidden="true" />{inVista.nome}</span>
            {inVista.stato === 'fatto'
              ? <span className="inline-flex items-center gap-1 rounded-full bg-grafica px-2.5 py-1 text-[0.8rem] font-bold text-su-azione"><Icona nome="spunta" size={14} />Nel tuo ospedale</span>
              : inVista.tipo === 'speciale'
                ? <span className="inline-flex items-center gap-1 text-[0.85rem] font-bold text-moneta"><Icona nome="amici" size={16} />{inVista.insieme} sessioni insieme</span>
                : <span className="inline-flex items-center gap-1 font-display font-bold text-moneta"><Moneta size={18} />{inVista.costo.toLocaleString('it-IT')}</span>}
          </figcaption>
          )}
        </figure>
        </div>
      )}
      <Esito esito={esito} />
      {/* un gruppo per stadio: chi è sbloccato, che cosa serve per il prossimo, i suoi reparti */}
      {STADI.map((st, i) => {
        const delGruppo = reparti.filter((x) => x.stadio === st.id);
        const sbloccato = i <= o.stato.indiceStadio;
        const eProssimo = prossimo?.id === st.id;
        const costruiti = delGruppo.filter((x) => x.stato === 'fatto').length;
        const manca = eProssimo ? [prossimo.mancaLivello ? `livello ${prossimo.livello}` : null, prossimo.mancanoReparti ? `${prossimo.mancanoReparti} ${prossimo.mancanoReparti === 1 ? (prossimo.principali ? 'reparto principale' : 'reparto') : (prossimo.principali ? 'reparti principali' : 'reparti')} in più` : null].filter(Boolean).join(' e ') : '';
        return (
          <section key={st.id} aria-labelledby={`grp-${st.id}`} className="grid gap-2">
            <div className="flex items-baseline justify-between gap-3 border-b border-linea pb-1.5">
              <h3 id={`grp-${st.id}`} className="font-sans text-[1rem] font-bold tracking-normal">{st.nome}</h3>
              <span className={`text-dettaglio font-semibold ${sbloccato ? 'text-azione' : 'text-testo-3'}`}>
                {sbloccato ? `Sbloccato · ${costruiti} di ${delGruppo.length} costruiti` : `Livello ${st.livello} · ${st.reparti} reparti`}
              </span>
            </div>
            {eProssimo && (
              <p className="flex items-start gap-2 rounded-riga bg-tenue px-3 py-2.5 text-[0.9rem] text-testo">
                <Icona nome="costruisci" size={18} className="mt-0.5 shrink-0 text-azione" />
                <span>{o.focus ? `Il tuo ospedale diventa ${st.conArticolo} da solo, quando hai ${manca}. Servono tutti i reparti principali degli stadi prima: gli altri sono un extra e non bloccano nulla.` : `Il tuo ospedale diventa ${st.conArticolo} da solo, quando hai ${manca}. Non si compra: lo fanno crescere lo studio e i reparti.`}</span>
              </p>
            )}
            <ul className="m-0 grid list-none gap-2 p-0">
              {delGruppo.map((x) => <Voce key={x.id} x={x} />)}
            </ul>
          </section>
        );
      })}
      <section aria-labelledby="grp-speciali" className="grid gap-2">
        <div className="flex items-baseline justify-between gap-3 border-b border-linea pb-1.5">
          <h3 id="grp-speciali" className="font-sans text-[1rem] font-bold tracking-normal">Con gli amici</h3>
          <span className="text-dettaglio font-semibold text-testo-3 numeri">{sessioniInsieme} {sessioniInsieme === 1 ? 'sessione' : 'sessioni'} insieme</span>
        </div>
        <p className="flex items-start gap-2 rounded-riga bg-tenue px-3 py-2.5 text-[0.9rem] text-testo">
          <Icona nome="amici" size={18} className="mt-0.5 shrink-0 text-azione" />
          <span>Questi non si comprano: si costruiscono studiando in Focus mentre studia anche un amico, almeno 25 minuti insieme a sessione.{onInvita && <> <button type="button" onClick={onInvita} className="relative font-bold text-azione underline underline-offset-2 before:absolute before:-inset-x-2 before:-inset-y-3 before:content-['']">Invita un amico</button></>}</span>
        </p>
        <ul className="m-0 grid list-none gap-2 p-0">
          {speciali.map((x) => <Voce key={x.id} x={x} />)}
        </ul>
      </section>
      <section className="grid gap-3">
        <h3 className="font-sans text-[0.95rem] font-bold tracking-normal">Personalizza</h3>
        <form className="grid gap-1.5" onSubmit={(e) => e.preventDefault()} noValidate>
          <div className="flex items-end gap-2">
            <label className="grid min-w-0 flex-1 gap-1 text-[0.9rem]">Nome dell’ospedale
              <input value={nome} onChange={(e) => { setNome(e.target.value); setErroreNome(null); }} onFocus={() => setScelto(TUTTO)} maxLength={40} autoComplete="off"
                aria-invalid={erroreNome ? true : undefined} aria-describedby="errore-nome-ospedale"
                className={`campo h-11 rounded-campo px-3 outline-none ${erroreNome ? 'shadow-[inset_0_0_0_2px_var(--recupero)]' : 'focus:shadow-[inset_0_0_0_2px_var(--grafica)]'}`} />
            </label>
            <PulsanteSalva salva={() => cambia({ nome })} className="!h-11" />
          </div>
          <p id="errore-nome-ospedale" role="alert" className="min-h-[1.25rem] text-dettaglio font-semibold text-recupero">
            {erroreNome && <span className="inline-flex items-center gap-1.5"><Icona nome="avviso" size={15} />{erroreNome}</span>}
          </p>
        </form>
        <fieldset className="m-0 grid gap-2 border-0 p-0">
          <legend className="mb-2 text-[0.9rem]">Facciata</legend>
          <div className="flex flex-wrap gap-2">
            {FACCIATE.map((f) => (
              <button key={f} type="button" aria-pressed={o.stato.facciata === f} onClick={() => { cambia({ facciata: f }); setScelto(TUTTO); }}
                className={`inline-flex h-11 items-center gap-2 rounded-full pl-1.5 pr-4 text-[0.9rem] font-semibold ${o.stato.facciata === f ? 'bg-azione text-su-azione' : 'bordo-sottile text-testo-2'}`}>
                <span className="h-8 w-8 rounded-full shadow-[inset_0_0_0_1px_rgba(0,0,0,0.15)]" style={{ background: COLORI_FACCIATE[f] }} aria-hidden="true" />{NOMI_FACCIATE[f]}
              </button>
            ))}
          </div>
        </fieldset>
      </section>
      <p className="text-dettaglio text-testo-3">I MedlyPoints si guadagnano studiando: sessioni completate, Focus, giorni di studio, timbri ed esami pronti. Le ore inserite a mano non valgono monete.</p>
      <AnimatePresence>
        {daConfermare && (
          <motion.div role="alertdialog" aria-labelledby="conferma-acquisto" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 12 }} transition={{ duration: 0.28, ease: curvaUscita }}
            className="sticky bottom-0 z-20 -mx-1 grid gap-3 rounded-scheda bg-superficie p-4 shadow-[0_-12px_30px_-12px_rgba(0,0,0,0.45),inset_0_0_0_2px_var(--grafica)]">
            <p id="conferma-acquisto" className="font-bold">
              Costruire {daConfermare.nome.toLowerCase()} per <span className="inline-flex items-center gap-1 whitespace-nowrap align-middle text-moneta-testo"><Moneta size={18} />{daConfermare.costo.toLocaleString('it-IT')} MedlyPoints</span>?
            </p>
            <p className="text-dettaglio text-testo-3 numeri">Te ne resteranno {(o.saldo - daConfermare.costo).toLocaleString('it-IT')}. Gli acquisti restano per sempre nel tuo ospedale.</p>
            <div className="grid grid-cols-2 gap-2">
              <Pulsante variante="secondario" onClick={() => setDaConfermare(null)}>Annulla</Pulsante>
              <Pulsante onClick={() => compra(daConfermare)}><Icona nome="costruisci" size={18} />Costruisci</Pulsante>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </Foglio>
  );
}

// Da 1180 px (come il breakpoint desktop di Tailwind): due colonne
function useLargo() {
  const q = '(min-width: 1180px)';
  const [v, setV] = useState(() => typeof window !== 'undefined' && window.matchMedia?.(q).matches);
  useEffect(() => {
    const m = window.matchMedia?.(q);
    if (!m) return undefined;
    const f = () => setV(m.matches);
    m.addEventListener('change', f);
    return () => m.removeEventListener('change', f);
  }, []);
  return Boolean(v);
}

export function Ospedale({ d, oraMin, percorso, giocatore, insieme, onInvita, eco, adesso }) {
  const ridotto = useReducedMotion();
  const o = useOspedale(percorso, eco, adesso);
  const [negozio, setNegozio] = useState(() => location.hash === '#ospedale-costruisci');
  const [avviso, setAvviso] = useState(null);
  const [reparto, setReparto] = useState(null); // il reparto aperto (potenziamenti, spostamento)
  const [piazza, setPiazza] = useState(null); // il reparto che si sta mettendo o spostando sulla mappa
  const comando = useRef(null);
  const oBase = (piazza?.modo === 'sposta' || piazza?.modo === 'ricolloca') && o.terreno // mentre si sposta, il reparto non è più al suo posto: c'è il fantasma
    ? { ...o, stato: { ...o.stato, terreno: { ...o.terreno, sollevato: piazza.id } } } : o; // la scena tiene l'originale nascosto e lo rimette giù (annullato: torna al suo posto con una molla)
  const luce = d.pianificatoOggi ? Math.min(1, d.registratoOggi / d.pianificatoOggi) : 0;
  const pronti = o.negozio.filter((x) => x.stato === 'pronto').length;
  const apri = () => setNegozio(true);
  const chiudi = () => { setNegozio(false); if (location.hash === '#ospedale-costruisci') history.replaceState(null, '', '#ospedale'); };
  const fatto = (testo) => { setAvviso(testo); setTimeout(() => setAvviso(null), 3200); };

  // Dopo una sincronizzazione una posizione in conflitto passa al posto valido più vicino: si scrive, così posizione mostrata e salvata coincidono
  const firmaMappa = JSON.stringify(o.dati.mappa ?? null);
  // Sinergie attive (coppie di reparti finiti e vicini) e avanzamento dei lavori in corso: sola lettura dal motore, per la scena 3D.
  // Si ricalcolano solo quando cambiano posizioni, acquisti o progetti, o passa un minuto (il tempo viene dai timestamp).
  const chiaveScena = `${firmaMappa}|${o.dati.acquisti?.length ?? 0}|${JSON.stringify(o.dati.progetti ?? null)}|${Math.floor((o.adesso ?? 0) / 60000)}`;
  const sinergie = useMemo(() => (o.focus ? coppieSinergia(o.dati, o.adesso) : []), [chiaveScena, o.focus]); // eslint-disable-line react-hooks/exhaustive-deps
  const progresso = useMemo(() => (o.focus ? progressiCantieri(o.dati.progetti, o.adesso) : null), [chiaveScena, o.focus]); // eslint-disable-line react-hooks/exhaustive-deps
  const oScena = o.focus ? { ...oBase, stato: { ...oBase.stato, sinergie } } : oBase;
  // Una sinergia che nasce (reparto finito, spostato o sincronizzato da un altro dispositivo) si dice a voce, oltre a vedersi nella scena
  const sinPrima = useRef(null); const sinTimer = useRef(null); const [avvisoSin, setAvvisoSin] = useState(null);
  useEffect(() => {
    if (!o.focus) return;
    const nuove = sinPrima.current ? coppieNuove(sinPrima.current, sinergie) : [];
    sinPrima.current = sinergie;
    if (!nuove.length) return;
    const nomeR = (id) => REPARTI.find((r) => r.id === id)?.nome ?? SPECIALI.find((r) => r.id === id)?.nome ?? id;
    setAvvisoSin(nuove.length === 1 ? `Sinergia attivata: ${nomeR(nuove[0][0])} e ${nomeR(nuove[0][1])}` : `${nuove.length} nuove sinergie attive`);
    clearTimeout(sinTimer.current); sinTimer.current = setTimeout(() => setAvvisoSin(null), 4600);
  }, [sinergie, o.focus]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => clearTimeout(sinTimer.current), []);
  useEffect(() => {
    if (!o.focus) return;
    const dati = leggi(CHIAVI.ospedale, OSPEDALE_INIZIALE);
    const r = riconcilia(dati, Date.now());
    if (r !== dati) scrivi(CHIAVI.ospedale, r);
  }, [o.focus, firmaMappa, o.dati.acquisti?.length]); // eslint-disable-line react-hooks/exhaustive-deps

  // Piazzamento sulla mappa (dopo l'attivazione): si sceglie il reparto, si trascina il fantasma sul terreno, si conferma o si annulla lì
  // La bozza (modo, reparto, posto) sta solo sul dispositivo: se l'app si chiude a metà si riprende da dove era, se ha ancora senso.
  const inConferma = useRef(false);
  const salvaBozza = (b) => { try { scrivi(CHIAVI.piazzamento, b); } catch { /* la bozza è solo una comodità */ } };
  const inizia = ({ modo, x, da, pos, avvio, origine }) => {
    let pos0 = pos ?? da;
    if (!pos && (modo === 'nuovo' || modo === 'nuovo-speciale' || (modo === 'ricolloca' && !da))) {
      pos0 = trovaPosto(x.id, PIANO_BASE[x.id], o.ingombri.filter((q) => q.id !== x.id), { accesso: true, distanza: modo !== 'ricolloca' });
      if (!pos0) { fatto('Non c’è più spazio sul terreno'); return; }
    }
    setReparto(null); chiudi();
    inConferma.current = false;
    const inizio = avvio ?? Date.now();
    const riuscito = pos && da && (da.c !== pos.c || da.r !== pos.r || (da.rot ? 1 : 0) !== (pos.rot ? 1 : 0));
    setPiazza({ modo, id: x.id, nome: x.nome, colore: x.colore, costo: modo === 'nuovo' ? x.costo ?? 0 : 0, da: modo === 'sposta' || modo === 'ricolloca' ? da ?? null : null, pos0, pos: pos0, esito: null, mosso: Boolean(pos && (modo === 'nuovo' || riuscito)), errore: null, avvio: inizio, origine });
    if (modo === 'nuovo' || modo === 'sposta' || modo === 'ricolloca') salvaBozza(nuovaBozza({ modo, id: x.id, pos: { c: pos0.c, r: pos0.r, rot: pos0.rot ? 1 : 0 }, avvio: inizio }));
  };
  const annulla = () => { salvaBozza(null); inConferma.current = false; setPiazza(null); };
  // All'apertura, con il nuovo sistema attivo, si riprende la bozza solo se ancora valida; altrimenti si scarta
  const bozzaControllata = useRef(false);
  useEffect(() => {
    if (!o.focus || bozzaControllata.current) return;
    bozzaControllata.current = true;
    const b = leggi(CHIAVI.piazzamento, null);
    if (!b) return;
    const dati = leggi(CHIAVI.ospedale, OSPEDALE_INIZIALE);
    const x = o.negozio.find((r) => r.id === b.id) ?? SPECIALI.find((r) => r.id === b.id);
    const esito = decisioneBozza(b, dati, Date.now(), { statoNegozio: x?.stato });
    if (esito === 'chiudi') { salvaBozza(null); fatto(`${x?.nome ?? 'Il reparto'}: i lavori sono iniziati`); return; }
    if (esito === 'scarta' || !x) { salvaBozza(null); return; }
    inizia({ modo: b.modo, x, da: b.modo === 'nuovo' ? undefined : o.posti[b.id], pos: b.pos, avvio: b.avvio });
  }, [o.focus]); // eslint-disable-line react-hooks/exhaustive-deps
  const altri = piazza ? o.ingombri.filter((q) => q.id !== piazza.id) : [];
  const modifica = piazza ? {
    id: piazza.id, avvio: piazza.avvio, pos: piazza.pos0, da: piazza.da, altri, posti: o.terreno.posti,
    valida: (pos) => {
      const v = piazza.modo === 'ricolloca' ? validaPosizione(piazza.id, pos, altri) : validaNuovaPosizione(piazza.id, pos, altri);
      if (!v.ok) return v;
      const uguale = Boolean(piazza.da) && piazza.da.c === pos.c && piazza.da.r === pos.r && (piazza.da.rot ? 1 : 0) === pos.rot;
      return { ...v, uguale, partner: sinergiePerPosizione(o.dati, piazza.id, pos, o.adesso) };
    },
    onCambia: (pos, esito) => {
      setPiazza((p) => p && ({ ...p, pos, esito, errore: null, mosso: p.mosso || pos.c !== p.pos0.c || pos.r !== p.pos0.r || pos.rot !== (p.pos0.rot ? 1 : 0) }));
      if (piazza.modo !== 'nuovo-speciale') salvaBozza(nuovaBozza({ modo: piazza.modo, id: piazza.id, pos: { c: pos.c, r: pos.r, rot: pos.rot ? 1 : 0 }, avvio: piazza.avvio }));
    },
  } : null;
  const conferma = () => {
    if (inConferma.current) return; // un secondo tocco non deve addebitare due volte
    inConferma.current = true;
    const pos = comando.current?.posizione() ?? piazza.pos;
    const adesso = Date.now();
    const dati = leggi(CHIAVI.ospedale, OSPEDALE_INIZIALE); // dati freschi, non quelli dell'ultimo disegno
    const testoRiuscito = (r) => piazza.modo === 'nuovo' ? `${piazza.nome}: i lavori sono iniziati` : piazza.modo === 'nuovo-speciale' ? `${piazza.nome} costruita studiando con gli amici` : piazza.modo === 'ricolloca' ? `${piazza.nome}: rimesso dove hai scelto` : r?.ospedale.mappa?.[piazza.id]?.fino ? `${piazza.nome}: spostamento iniziato` : `${piazza.nome}: spostato`;
    if (giaFatto(dati, piazza)) { salvaBozza(null); fatto(testoRiuscito(null)); setPiazza(null); return; } // già acquistato: esito riuscito, nessun secondo addebito
    // il conto si rifà sull'ospedale appena riletto (spese e cantieri di un altro dispositivo comprese)
    const conto = o.conto && eco?.attivo ? contoOspedale({ attivazione: eco.T, adesso, ospedale: dati, storici: eco.storici, puntiFocus: eco.focus, corso: leggi(CHIAVI.impostazioni, {}).corso ?? d?.imp?.corso }) : o.conto;
    const r = piazza.modo === 'nuovo' ? acquistaFocus(dati, piazza.id, conto, adesso, `cantiere:${piazza.id}:${adesso}`, pos)
      : piazza.modo === 'nuovo-speciale' ? costruisciSpecialeSuTerreno(dati, piazza.id, insieme?.sessioni ?? 0, new Date(adesso).toISOString(), pos)
      : piazza.modo === 'ricolloca' ? ricolloca({ ospedale: dati, id: piazza.id, a: pos, adesso })
      : spostaReparto({ ospedale: dati, id: piazza.id, a: pos, conto, adesso, idProgetto: `spostamento:${piazza.id}:${adesso}` });
    if (r.errore) { inConferma.current = false; setPiazza((p) => ({ ...p, errore: r.errore })); return; }
    if (!scrivi(CHIAVI.ospedale, r.ospedale, { annullaSeFallisce: true })) { // non salvato: il foglio resta aperto e la bozza anche
      inConferma.current = false; setPiazza((p) => ({ ...p, errore: 'Non sono riuscito a salvare. Riprova' })); return;
    }
    salvaBozza(null);
    fatto(testoRiuscito(r));
    setPiazza(null);
  };
  useEffect(() => { // Esc annulla il piazzamento
    if (!piazza) return undefined;
    const f = (e) => { if (e.key === 'Escape') annulla(); };
    window.addEventListener('keydown', f);
    return () => window.removeEventListener('keydown', f);
  }, [piazza?.avvio]); // eslint-disable-line react-hooks/exhaustive-deps
  // il tocco su un reparto della mappa lo apre (reparti finiti e in costruzione)
  // la pressione prolungata su un reparto finito, senza lavori, lo solleva e avvia lo spostamento (stesse regole del foglio "Sposta il reparto")
  const solleva = (id) => {
    if (piazza || !o.focus) return false;
    const x = o.negozio.find((r) => r.id === id && r.stato === 'fatto') ?? SPECIALI.find((r) => r.id === id && o.posti[id]);
    const qui = o.posti[id];
    if (!x || !qui || id === 'giardino' || id === 'eliporto') return false;
    if ((o.dati.mappa?.[id]?.fino ?? 0) > o.adesso || o.cantieri.some((p) => p.reparto === id)) return false; // già in viaggio o con lavori in corso
    if (!SPECIALI.some((r) => r.id === id) && o.conto.costruttoriLiberi < 1) { fatto('Tutti i costruttori sono al lavoro: aspetta che uno si liberi'); return false; }
    try { navigator.vibrate?.(10); } catch { /* non su tutti i dispositivi */ }
    inizia({ modo: 'sposta', x, da: qui, origine: 'scena' });
    return true;
  };
  const tocca = (id) => { if (piazza) return; const x = o.negozio.find((r) => r.id === id && (r.stato === 'fatto' || r.stato === 'incorso')) ?? SPECIALI.find((r) => r.id === id && o.posti[id]); if (x) setReparto(x); };
  // Ospedale = crescita dell'ospedale. La giornata sta in Oggi, gli amici e le stanze in Community: qui solo i collegamenti.
  // Telefono e iPad verticale: una colonna (scena grande, poi i pannelli). iPad orizzontale e computer: la scena a sinistra
  // resta ferma mentre a destra scorrono i pannelli.
  return (
    <div className="grid gap-4 pt-2 tablet:landscape:grid-cols-[minmax(0,1.5fr)_minmax(300px,1fr)] tablet:landscape:items-start tablet:landscape:gap-5 desktop:grid-cols-[minmax(0,1.6fr)_minmax(340px,1fr)] desktop:gap-6">
      <h1 className="sr-only">Il tuo ospedale</h1>
      {o.focus && !piazza && <AvvisiTerreno o={o} onScegli={inizia} onVisto={(id) => scrivi(CHIAVI.ospedale, vistoAvviso(leggi(CHIAVI.ospedale, OSPEDALE_INIZIALE), id))} />}
      <div className="tablet:landscape:sticky tablet:landscape:top-4"><Scena o={oScena} luce={luce} oraMin={oraMin} percorso={percorso} onCostruisci={apri} pronti={pronti} piazza={piazza} modifica={modifica} comando={comando} onTocco={o.focus ? tocca : null} onSollevamento={o.focus ? solleva : null} progresso={progresso}
        barra={piazza && <BarraPiazzamento p={piazza} compatta={piazza.origine === 'scena'} saldo={o.saldo} onAnnulla={annulla} onConferma={conferma} onRuota={() => comando.current?.ruota()} onSposta={(dc, dr) => comando.current?.sposta(dc, dr)} />} /></div>
      <div className="grid content-start gap-4 tablet:grid-cols-2 tablet:items-start tablet:landscape:grid-cols-1 desktop:grid-cols-1">
        {o.focus && <Cantieri o={o} />}
        <Crescita o={o} pronti={pronti} onCostruisci={apri} />
        <Reparti o={o} onCostruisci={apri} onReparto={setReparto} />
        {percorso.attivo && <Percorso p={percorso} prossima={(() => { const a = prossimaAttivita(d.g, oraMin); return a && !a.fatto ? a : null; })()} />}
        <div className="grid overflow-hidden rounded-scheda bg-superficie shadow-scheda">
          <a href="#amici" className="flex items-center gap-3 p-4 text-testo no-underline tablet:p-5">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-tenue text-azione" aria-hidden="true"><Icona nome="classifica" size={22} /></span>
            <span className="grid min-w-0 flex-1 gap-0.5">
              <span className="font-bold">Community</span>
              <span className="text-dettaglio text-testo-3">{giocatore?.profilo ? 'Classifica, amici e ospedali degli altri' : 'Scegli il tuo nome utente e sfida i tuoi amici'}</span>
            </span>
            <Icona nome="freccia" size={16} className="text-testo-3" />
          </a>
        </div>
      </div>
      <AnimatePresence>{reparto && <FoglioReparto o={o} x={reparto} onChiudi={() => setReparto(null)} onFatto={fatto} onPiazza={inizia} />}</AnimatePresence>
      <AnimatePresence>{negozio && <Costruisci o={o} onChiudi={chiudi} onPiazza={inizia} onFatto={fatto} sessioniInsieme={insieme?.sessioni ?? 0} onInvita={onInvita ? () => { chiudi(); onInvita(); } : undefined} />}</AnimatePresence>
      <AnimatePresence>
        {avvisoSin && !piazza && (
          <motion.p role="status" {...motoAvviso(ridotto)}
            className="fixed inset-x-4 bottom-[calc(152px+env(safe-area-inset-bottom))] z-40 mx-auto flex max-w-[420px] items-center gap-3 rounded-full bg-superficie px-4 py-3 font-bold shadow-scheda desktop:bottom-24">
            <span aria-hidden="true" className="h-3 w-3 shrink-0 rounded-full bg-moneta shadow-[0_0_0_4px_rgba(240,185,74,0.28)]" />{avvisoSin}
          </motion.p>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {avviso && (
          <motion.p role="status" {...motoAvviso(ridotto)}
            className="fixed inset-x-4 bottom-[calc(96px+env(safe-area-inset-bottom))] z-40 mx-auto flex max-w-[420px] items-center gap-3 rounded-full bg-superficie px-4 py-3 font-bold shadow-scheda desktop:bottom-8">
            <Icona nome="costruisci" size={20} className="text-grafica" />{avviso}
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  );
}
