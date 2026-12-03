// Ospedale: la schermata principale del gioco. Il proprio ospedale in 3D sul telo verde, illuminato dalla
// scialitica (più studi oggi, più luce), il turno di oggi con la prossima sessione e i MedlyPoints che vale,
// la settimana e il negozio "Costruisci" con stadi, reparti e personalizzazione (src/core/ospedale.js).
import { lazy, Suspense, useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { NOMI_FACCIATE, COLORI_FACCIATE } from '../componenti/ProfiloGioco.jsx';
import { STADI, REPARTI, SPECIALI, FACCIATE, statoOspedale, saldo, acquista, personalizza, disponibili, verificaSpeciale, costruisciSpeciale, OSPEDALE_INIZIALE } from '@core/ospedale.js';
import { censura } from '@core/moderazione.js';
import { negozioFocus, acquistaFocus, potenziaFocus, statoPotenziamento, livelloReparto, occupazione, spostaReparto, chiaveSlot } from '@core/economia.js';
import { progettiInCorso } from '@core/costruzione.js';
import { principaliRichiesti, ZONE, zonaDi } from '@core/progressione.js';
import { sinergieAttive, slotDellaZona } from '@core/mappa.js';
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
  if (eco?.attivo) return ospedaleFocus(dati, percorso, eco, adesso);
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
  const { posti, occ } = occupazione(dati, adesso);
  const mappa = Object.fromEntries(Object.entries(posti).filter(([k]) => c.costruiti.includes(k)));
  stato.mappa = mappa;
  const pubblico = { ...dati, acquisti: (dati.acquisti ?? []).filter((a) => a.tipo !== 'reparto' || c.costruiti.includes(a.voce)) }; // gli amici vedono solo i reparti finiti
  return { dati, pubblico, stato, conto: { ...c, guadagnati: c.guadagnati }, saldo: c.saldo, negozio: negozioFocus({ ospedale: dati, conto: c, adesso }), focus: true, cantieri, adesso, T: eco.T, posti, occ, mappa };
}

// La scena: il plastico 3D sul telo, protagonista della pagina. In alto il livello con la strada verso il successivo,
// in basso nome, stadio e "Costruisci". La luce della scialitica in alto cresce con lo studio di oggi; la luce
// dell'ambiente (giorno, tramonto, sera) segue l'ora. Sempre il 3D vero: niente immagini al suo posto.
function Scena({ o, luce, oraMin, percorso, onCostruisci, pronti }) {
  const s = STADI[o.stato.indiceStadio];
  const descrizione = `${o.stato.nome}: ${s.nome.toLowerCase()} con ${o.stato.reparti.length} ${o.stato.reparti.length === 1 ? 'reparto' : 'reparti'}. Trascina per girarlo.`;
  const lv = percorso.livello;
  const quota = (lv.punti - (lv.livello - 1) * 200) / 200;
  return (
    <section data-scena aria-labelledby="nome-ospedale" className="relative isolate h-[clamp(320px,58dvh,560px)] overflow-hidden rounded-scheda bg-scena-fondo text-luce shadow-scheda tablet:h-[min(54dvh,620px)] tablet:landscape:h-[calc(100dvh-152px)] tablet:landscape:min-h-[420px] desktop:h-[min(calc(100dvh-64px),780px)]">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(120%_75%_at_50%_0%,var(--scena-alto)_0%,var(--scena-fondo)_60%,#071717_100%)]" />
      {/* la scialitica: la sua luce è lo studio di oggi */}
      <div aria-hidden="true" className="pointer-events-none absolute left-1/2 top-[-70px] h-[260px] w-[360px] -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,rgba(244,251,248,0.55),rgba(244,251,248,0)_70%)] transition-opacity duration-700"
        style={{ opacity: 0.25 + 0.75 * luce }} />
      <Suspense fallback={<CaricamentoScena />}>
        <Ospedale3D stato={o.stato} etichetta={descrizione} luce={oraMin} />
      </Suspense>
      <a href="#profilo-percorso" aria-label={`Livello ${lv.livello}, ${lv.manca} punti al ${lv.livello + 1}: apri il tuo percorso`}
        className="focus-premi absolute left-3 top-3 flex min-h-11 items-center gap-2.5 rounded-full bg-[rgba(7,23,23,0.78)] py-1.5 pl-1.5 pr-4 text-luce no-underline shadow-[inset_0_0_0_1px_rgba(255,255,255,0.16)]">
        <span className="grid h-8 w-8 place-items-center rounded-full bg-moneta font-display text-[1rem] font-bold text-[#3A2600] numeri" aria-hidden="true">{lv.livello}</span>
        <span className="grid gap-1">
          <span className="text-[0.8rem] font-bold leading-none">Livello {lv.livello}</span>
          <span className="h-1 w-20 overflow-hidden rounded-full bg-white/20" aria-hidden="true"><span className="block h-full rounded-full bg-moneta" style={{ width: `${Math.max(4, quota * 100)}%` }} /></span>
        </span>
      </a>
      <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 bg-gradient-to-t from-[#071717]/85 to-transparent p-4 pt-12">
        <div className="grid min-w-0">
          <h2 id="nome-ospedale" className="line-clamp-2 font-display text-[1.3rem] font-bold leading-tight text-luce [text-wrap:balance]">{o.stato.nome}</h2>
          <p className="text-dettaglio font-semibold text-[#B6CEC7]">{s.nome} · {o.stato.reparti.length} {o.stato.reparti.length === 1 ? 'reparto' : 'reparti'}</p>
        </div>
        <button type="button" onClick={onCostruisci}
          className="pointer-events-auto relative inline-flex h-12 shrink-0 items-center gap-2 rounded-full bg-moneta px-4 font-bold text-[#3A2600] shadow-[0_10px_24px_-12px_rgba(240,185,74,0.8)] transition-transform active:scale-[0.97]">
          <Icona nome="costruisci" size={20} />Costruisci
          {pronti > 0 && <span className="absolute -right-1 -top-1 grid h-6 min-w-6 place-items-center rounded-full bg-[#C7343A] px-1.5 text-[0.75rem] font-bold text-white numeri" aria-label={`${pronti} da costruire`}>{pronti}</span>}
        </button>
      </div>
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
      <div className="flex items-baseline justify-between text-[0.88rem]"><span className="font-semibold">{etichetta}</span><span className="font-semibold text-testo-2 numeri">{Math.min(valore, serve)} di {serve}</span></div>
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
          <Meta etichetta={`Livello per ${prossimo.nome.toLowerCase()}`} valore={o.conto.livello} serve={p.livello} />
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
        <ul className="m-0 grid list-none grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-2 p-0">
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
function Percorso({ p }) {
  const quota = (p.livello.punti - (p.livello.livello - 1) * 200) / 200;
  return (
    <a href="#profilo-percorso" className="grid gap-3 rounded-scheda bg-superficie p-4 text-testo no-underline shadow-scheda tablet:p-5">
      <div className="flex items-center gap-3">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-tenue font-display text-[1.15rem] font-bold text-azione numeri" aria-hidden="true">{p.livello.livello}</span>
        <span className="grid min-w-0 flex-1 gap-1">
          <span className="font-bold">Livello {p.livello.livello} <span className="font-semibold text-testo-3 numeri">· {p.livello.manca} punti al {p.livello.livello + 1}</span></span>
          <span className="h-1.5 overflow-hidden rounded-full bg-traccia"><span className="block h-full rounded-full bg-grafica" style={{ width: `${Math.max(3, quota * 100)}%` }} /></span>
        </span>
        <Icona nome="freccia" size={16} className="text-testo-3" />
      </div>
      <p className="text-dettaglio text-testo-3">{p.costanza.giorni} {p.costanza.giorni === 1 ? 'giorno' : 'giorni'} di studio questa settimana · {p.traguardi.filter((t) => t.ottenuto).length} di {p.traguardi.length} traguardi</p>
    </a>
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

// La scelta del posto: prima la zona (quella del reparto in cima), poi uno dei posti liberi. Il posto scelto si illumina sulla mappa.
// Si può scegliere qualunque zona libera: le sinergie contano solo se accanto ci sono reparti che si aiutano.
function ScegliPosto({ o, id, scelta, onScegli, attuale = null }) {
  const casa = zonaDi(id) ?? 'servizi';
  const zone = [casa, ...Object.keys(ZONE).filter((z) => z !== casa)];
  const [zona, setZona] = useState(scelta?.zona ?? casa);
  const liberi = slotDellaZona(zona).filter((q) => !o.occ.has(chiaveSlot(q)) || (attuale && chiaveSlot(q) === chiaveSlot(attuale)));
  const sinergie = (q) => sinergieAttive({ ...Object.fromEntries(Object.entries(o.posti).filter(([k]) => o.conto.costruiti.includes(k) && k !== id)), [id]: q }, id);
  return (
    <div className="grid gap-2">
      <label className="grid gap-1 text-dettaglio font-semibold text-testo-2">Zona
        <select className="campo min-h-11" value={zona} onChange={(e) => setZona(e.target.value)}>
          {zone.map((z) => <option key={z} value={z}>{ZONE[z].nome}{z === casa ? ' (consigliata)' : ''}</option>)}
        </select>
      </label>
      {liberi.length === 0
        ? <p className="m-0 text-dettaglio text-testo-3">In questa zona non ci sono posti liberi.</p>
        : <ul className="m-0 flex list-none flex-wrap gap-2 p-0" aria-label="Posti liberi">{liberi.map((q) => {
            const attivo = scelta && chiaveSlot(scelta) === chiaveSlot(q);
            const n = sinergie(q);
            return <li key={q.slot}><button type="button" aria-pressed={attivo} onClick={() => onScegli(q)} className={`min-h-11 rounded-riga px-3 text-[0.85rem] font-semibold ${attivo ? 'bg-azione text-azione-testo' : 'bg-superficie-2 text-testo'}`}>Posto {q.slot + 1}{n > 0 ? ` · ${n} ${n === 1 ? 'sinergia' : 'sinergie'}` : ''}</button></li>;
          })}</ul>}
    </div>
  );
}

// Il reparto: livello, requisiti per il successivo, ore di Focus fatte, lavori in corso. Il potenziamento non costa MedlyPoints
// e non cambia i punti che si guadagnano: usa un costruttore e le ore di Focus fatte dopo la costruzione.
function FoglioReparto({ o, x, onChiudi, onFatto, scelta, onScegli }) {
  const [sposta, setSposta] = useState(false);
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
  const muovi = () => {
    const adesso = Date.now();
    const r = spostaReparto({ ospedale: leggi(CHIAVI.ospedale, OSPEDALE_INIZIALE), id: x.id, a: scelta, conto: o.conto, adesso, idProgetto: `spostamento:${x.id}:${adesso}` });
    if (r.errore) { onFatto(r.errore); return; }
    scrivi(CHIAVI.ospedale, r.ospedale);
    onFatto(`${x.nome}: spostamento iniziato`);
    onScegli(null);
    onChiudi();
  };
  return (
    <Foglio titolo={x.nome} onChiudi={() => { onScegli(null); onChiudi(); }}>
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
      {qui && <p className="m-0 text-testo-2">Posto: {ZONE[qui.zona]?.nome}, posto {qui.slot + 1}{inViaggio ? ' (spostamento in corso)' : ''}.</p>}
      {!fisso && qui && !inViaggio && st.stato !== 'in-costruzione' && st.stato !== 'incorso' && (
        sposta ? (
          <div className="grid gap-2">
            <ScegliPosto o={o} id={x.id} scelta={scelta} onScegli={onScegli} attuale={qui} />
            <Pulsante disabled={!scelta || chiaveSlot(scelta) === chiaveSlot(qui) || liberi < 1} onClick={muovi}><Icona nome="costruisci" size={18} />Sposta qui</Pulsante>
            {liberi < 1 && <p className="m-0 text-dettaglio text-testo-3">Tutti i costruttori sono al lavoro: aspetta che uno si liberi.</p>}
            <p className="m-0 text-dettaglio text-testo-3">Spostare non costa MedlyPoints: usa un costruttore per un po’ di tempo. Le sinergie si aggiornano da sole.</p>
          </div>
        ) : <Pulsante variante="secondario" onClick={() => setSposta(true)}>Sposta il reparto</Pulsante>
      )}
    </Foglio>
  );
}

// Il negozio: prossimo stadio, reparti, personalizzazione. Ogni voce dice perché si può o non si può comprare.
function Costruisci({ o, onChiudi, onFatto, sessioniInsieme = 0, onInvita, scelta = null, onScegli = () => {} }) {
  const [esito, setEsito] = useState(null);
  const [nome, setNome] = useState(o.stato.nome);
  const [erroreNome, setErroreNome] = useState(null); // sotto il campo, dove lo si vede
  const [daConfermare, setDaConfermare] = useState(null); // la voce da comprare, in attesa di conferma
  const compra = (x) => {
    setDaConfermare(null);
    const adesso = Date.now();
    const r = o.focus
      ? acquistaFocus(leggi(CHIAVI.ospedale, OSPEDALE_INIZIALE), x.id, o.conto, adesso, `cantiere:${x.id}:${adesso}`, scelta ?? undefined)
      : acquista(leggi(CHIAVI.ospedale, OSPEDALE_INIZIALE), { tipo: x.tipo, id: x.id }, o.conto, new Date(adesso).toISOString());
    if (r.errore) { setEsito({ errore: r.errore }); return; }
    // prima si chiude il negozio, poi il pezzo arriva sull'ospedale (così si vede scendere e attaccarsi)
    setTimeout(() => scrivi(CHIAVI.ospedale, r.ospedale), 420);
    // se con questo reparto arriva lo stadio nuovo, lo si dice
    if (o.focus) { onScegli(null); onFatto(`${x.nome}: i lavori sono iniziati`); onChiudi(); return; }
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
          <Pulsante variante={pronta ? 'principale' : 'secondario'} disabled={!pronta} onClick={() => { setDaConfermare(x); if (x.tipo === 'reparto') setScelto(x.id); }} className="!h-11 shrink-0 !px-3.5"
            aria-label={`Costruisci ${x.nome} per ${x.costo} MedlyPoints`}>
            <Moneta size={18} /><span className="numeri">{x.costo.toLocaleString('it-IT')}</span>
          </Pulsante>
        )}
      </li>
    );
  };
  return (
    <Foglio titolo="Costruisci" onChiudi={onChiudi}>
      <p className="flex items-center gap-2 text-[0.95rem] text-testo-2">Hai <Moneta size={22} /><b className="font-display text-[1.1rem] text-moneta-testo numeri">{o.saldo.toLocaleString('it-IT')}</b> MedlyPoints da spendere.</p>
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
            {o.focus && daConfermare.tipo === 'reparto' && <ScegliPosto o={o} id={daConfermare.id} scelta={scelta} onScegli={onScegli} />}
            <div className="grid grid-cols-2 gap-2">
              <Pulsante variante="secondario" onClick={() => { onScegli(null); setDaConfermare(null); }}>Annulla</Pulsante>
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
  const [scelta, setScelta] = useState(null); // il posto scelto sulla mappa, illuminato in 3D
  const oScena = o.mappa ? { ...o, stato: { ...o.stato, evidenzia: scelta } } : o;
  const luce = d.pianificatoOggi ? Math.min(1, d.registratoOggi / d.pianificatoOggi) : 0;
  const pronti = o.negozio.filter((x) => x.stato === 'pronto').length;
  const apri = () => setNegozio(true);
  const chiudi = () => { setNegozio(false); if (location.hash === '#ospedale-costruisci') history.replaceState(null, '', '#ospedale'); };
  const fatto = (testo) => { setAvviso(testo); setTimeout(() => setAvviso(null), 3200); };
  // Ospedale = crescita dell'ospedale. La giornata sta in Oggi, gli amici e le stanze in Community: qui solo i collegamenti.
  // Telefono e iPad verticale: una colonna (scena grande, poi i pannelli). iPad orizzontale e computer: la scena a sinistra
  // resta ferma mentre a destra scorrono i pannelli.
  return (
    <div className="grid gap-4 pt-2 tablet:landscape:grid-cols-[minmax(0,1.5fr)_minmax(300px,1fr)] tablet:landscape:items-start tablet:landscape:gap-5 desktop:grid-cols-[minmax(0,1.6fr)_minmax(340px,1fr)] desktop:gap-6">
      <h1 className="sr-only">Il tuo ospedale</h1>
      <div className="tablet:landscape:sticky tablet:landscape:top-4"><Scena o={oScena} luce={luce} oraMin={oraMin} percorso={percorso} onCostruisci={apri} pronti={pronti} /></div>
      <div className="grid content-start gap-4 tablet:grid-cols-2 tablet:items-start tablet:landscape:grid-cols-1 desktop:grid-cols-1">
        {o.focus && <Cantieri o={o} />}
        <Crescita o={o} pronti={pronti} onCostruisci={apri} />
        <Reparti o={o} onCostruisci={apri} onReparto={setReparto} />
        {percorso.attivo && <Percorso p={percorso} />}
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
      <AnimatePresence>{reparto && <FoglioReparto o={o} x={reparto} onChiudi={() => setReparto(null)} onFatto={fatto} scelta={scelta} onScegli={setScelta} />}</AnimatePresence>
      <AnimatePresence>{negozio && <Costruisci o={o} onChiudi={() => { setScelta(null); chiudi(); }} scelta={scelta} onScegli={setScelta} onFatto={fatto} sessioniInsieme={insieme?.sessioni ?? 0} onInvita={onInvita ? () => { chiudi(); onInvita(); } : undefined} />}</AnimatePresence>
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
