// Ospedale: la schermata principale del gioco. Il proprio ospedale in 3D sul telo verde, illuminato dalla
// scialitica (più studi oggi, più luce), il turno di oggi con la prossima sessione e i MedlyPoints che vale,
// la settimana e il negozio "Costruisci" con stadi, reparti e personalizzazione (src/core/ospedale.js).
import { lazy, Suspense, useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { NOMI_FACCIATE, COLORI_FACCIATE } from '../componenti/ProfiloGioco.jsx';
import { STADI, SPECIALI, FACCIATE, statoOspedale, saldo, acquista, personalizza, disponibili, verificaSpeciale, costruisciSpeciale, OSPEDALE_INIZIALE } from '@core/ospedale.js';
import { PUNTI } from '@core/traguardi.js';
import { censura } from '@core/moderazione.js';
import { formatoDurata, orario } from '@core/testi.js';
import { curvaUscita } from '@sistema/movimento.js';
import { Pulsante, PulsanteSalva } from '../componenti/base.jsx';
import { Esito } from '../componenti/moduli.jsx';
import { Icona } from '../componenti/Icona.jsx';
import { Foglio } from '../componenti/Foglio.jsx';
import { Moneta, Contatore } from '../componenti/Moneta.jsx';
import { CHIAVI, leggi, scrivi } from '../dati/archivio.js';
import { prossimaAttivita } from './Oggi.jsx';
import { RigaCheckin } from '../componenti/Checkin.jsx';
import { ModalitaEsame } from '../componenti/ModalitaEsame.jsx';
import { ChiStudia } from '../componenti/Insieme.jsx';
import { ElencoStanze } from '../componenti/Stanze.jsx';
import { PITTOGRAMMI, inchiostro } from '../componenti/pittogrammi.js';

const Ospedale3D = lazy(() => import('../ospedale3d/Ospedale3D.jsx'));
const Anteprima3D = lazy(() => import('../ospedale3d/Anteprima3D.jsx'));
const ore = (min) => formatoDurata(Math.max(0, Math.round(min)));

export function useOspedale(percorso) {
  const dati = leggi(CHIAVI.ospedale, OSPEDALE_INIZIALE);
  const conto = { guadagnati: percorso.punti.totale, livello: percorso.livello.livello };
  const stato = statoOspedale(dati, conto.livello); // lo stadio sale da solo con livello e reparti
  return { dati, stato, conto, saldo: saldo(conto.guadagnati, dati), negozio: disponibili(dati, conto) };
}

// La scena: il plastico sul telo, la luce della scialitica in alto che cresce con lo studio di oggi.
// Su telefono prende lo spazio che resta lasciando in vista il turno fino a "Inizia la sessione", sopra la barra e il cerchio di Focus.
function Scena({ o, luce, onCostruisci, pronti }) {
  const s = STADI[o.stato.indiceStadio];
  const descrizione = `${o.stato.nome}: ${s.nome.toLowerCase()} con ${o.stato.reparti.length} ${o.stato.reparti.length === 1 ? 'reparto' : 'reparti'}. Trascina per girarlo.`;
  return (
    <section aria-labelledby="nome-ospedale" className="relative isolate h-[clamp(170px,calc(100dvh-500px),460px)] overflow-hidden rounded-scheda bg-scena-fondo text-luce shadow-scheda tablet:h-[min(52dvh,460px)] tablet:min-h-[300px] desktop:h-[560px]">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(120%_75%_at_50%_0%,var(--scena-alto)_0%,var(--scena-fondo)_60%,#071717_100%)]" />
      {/* la scialitica: la sua luce è lo studio di oggi */}
      <div aria-hidden="true" className="pointer-events-none absolute left-1/2 top-[-70px] h-[260px] w-[360px] -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,rgba(244,251,248,0.55),rgba(244,251,248,0)_70%)] transition-opacity duration-700"
        style={{ opacity: 0.25 + 0.75 * luce }} />
      <Suspense fallback={<div className="grid h-full place-items-center text-dettaglio text-luce/70">Preparo il tuo ospedale…</div>}>
        <Ospedale3D stato={o.stato} etichetta={descrizione} />
      </Suspense>
      <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 bg-gradient-to-t from-[#071717]/85 to-transparent p-4 pt-12">
        <div className="grid min-w-0">
          <h2 id="nome-ospedale" className="line-clamp-2 font-display text-[1.3rem] font-bold leading-tight text-luce [text-wrap:balance]">{o.stato.nome}</h2>
          <p className="text-dettaglio font-semibold text-[#B6CEC7]">{s.nome} · {o.stato.reparti.length} {o.stato.reparti.length === 1 ? 'reparto' : 'reparti'}</p>
        </div>
        <button type="button" onClick={onCostruisci}
          className="pointer-events-auto relative inline-flex h-12 shrink-0 items-center gap-2 rounded-full bg-moneta px-4 font-bold text-[#3A2600] shadow-[0_10px_24px_-12px_rgba(240,185,74,0.8)] transition-transform active:scale-[0.97]">
          <Icona nome="costruisci" size={20} />Costruisci
          {pronti > 0 && <span className="absolute -right-1 -top-1 grid h-6 min-w-6 place-items-center rounded-full bg-[#E5484D] px-1.5 text-[0.75rem] font-bold text-white numeri" aria-label={`${pronti} da costruire`}>{pronti}</span>}
        </button>
      </div>
    </section>
  );
}

// Il turno di oggi: prossima sessione, quanto vale, avvio in un tocco.
function Turno({ d, oggi, oraMin, onAvvia, onCheckin }) {
  const a = prossimaAttivita(d.g, oraMin);
  const quota = d.pianificatoOggi ? Math.min(1, d.registratoOggi / d.pianificatoOggi) : 0;
  return (
    <section aria-labelledby="turno-titolo" className="grid gap-4 rounded-scheda bg-superficie p-4 shadow-scheda tablet:p-5">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="turno-titolo" className="text-sezione font-[650]">Turno di oggi</h2>
        <a href="#oggi" className="-my-2 inline-flex min-h-11 items-center text-[0.88rem] font-semibold">Tutta la giornata</a>
      </div>
      <div className="grid gap-1.5">
        <div className="h-3 overflow-hidden rounded-full bg-traccia" role="progressbar" aria-label="Studio di oggi" aria-valuemin={0} aria-valuemax={d.pianificatoOggi} aria-valuenow={d.registratoOggi}>
          <motion.div className="h-full rounded-full bg-grafica" initial={false} animate={{ width: `${Math.max(quota * 100, quota ? 3 : 0)}%` }} transition={{ duration: 0.75, ease: curvaUscita }} />
        </div>
        <p className="text-dettaglio font-semibold text-testo-3 numeri">{ore(d.registratoOggi)} di {ore(d.pianificatoOggi)} · {d.g.daFare.filter((x) => x.fatto).length} di {d.g.daFare.length} sessioni</p>
      </div>
      <RigaCheckin d={d} oggi={oggi} onApri={onCheckin} />
      {a ? (
        <div className="grid gap-3 rounded-riga bg-superficie-2 p-3.5">
          <div className="flex items-start justify-between gap-3">
            <div className="grid min-w-0">
              <span className="truncate font-display text-[1.15rem] font-bold">{a.esame}</span>
              <span className="text-dettaglio text-testo-3 numeri">{orario(a.daMin)}–{orario(a.aMin)} · {a.etichetta} · {ore(a.minuti)}</span>
            </div>
            <span className="inline-flex shrink-0 items-center gap-1 font-display font-bold text-moneta-testo" aria-label={`Vale ${PUNTI.sessione} MedlyPoints`}>
              <Moneta size={20} />+{PUNTI.sessione}
            </span>
          </div>
          <Pulsante onClick={() => onAvvia(a)} className="w-full"><Icona nome="avvia" size={16} />Inizia la sessione</Pulsante>
        </div>
      ) : (
        !d.conAppelli ? (
          <div className="grid gap-3">
            <p className="text-[0.92rem] text-testo-2">Il piano parte dagli appelli: scegli la data di almeno un esame e MedlyMate distribuisce le ore nei giorni liberi.</p>
            <Pulsante onClick={() => { location.hash = '#planner-esami'; }} className="w-full">Scegli gli appelli</Pulsante>
          </div>
        ) : <p className="text-[0.92rem] text-testo-2">{d.g.daFare.length ? 'Tutte le sessioni di oggi sono fatte.' : 'Oggi niente studio in programma. Puoi comunque aprire Focus per una sessione libera.'}</p>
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

// Il negozio: prossimo stadio, reparti, personalizzazione. Ogni voce dice perché si può o non si può comprare.
function Costruisci({ o, onChiudi, onFatto, sessioniInsieme = 0, onInvita }) {
  const [esito, setEsito] = useState(null);
  const [nome, setNome] = useState(o.stato.nome);
  const [erroreNome, setErroreNome] = useState(null); // sotto il campo, dove lo si vede
  const [daConfermare, setDaConfermare] = useState(null); // la voce da comprare, in attesa di conferma
  const compra = (x) => {
    setDaConfermare(null);
    const r = acquista(leggi(CHIAVI.ospedale, OSPEDALE_INIZIALE), { tipo: x.tipo, id: x.id }, o.conto, new Date().toISOString());
    if (r.errore) { setEsito({ errore: r.errore }); return; }
    // prima si chiude il negozio, poi il pezzo arriva sull'ospedale (così si vede scendere e attaccarsi)
    setTimeout(() => scrivi(CHIAVI.ospedale, r.ospedale), 420);
    // se con questo reparto arriva lo stadio nuovo, lo si dice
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
              {x.stato === 'fatto' ? <><Icona nome="spunta" size={14} />Nel tuo ospedale</> : x.stato === 'pronto' ? (x.descrizione ?? 'Puoi costruirlo') : x.motivo}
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
        const manca = eProssimo ? [prossimo.mancaLivello ? `livello ${prossimo.livello}` : null, prossimo.mancanoReparti ? `${prossimo.mancanoReparti} ${prossimo.mancanoReparti === 1 ? 'reparto' : 'reparti'} in più` : null].filter(Boolean).join(' e ') : '';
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
                <span>Il tuo ospedale diventa {st.conArticolo} da solo, quando hai {manca}. Non si compra: lo fanno crescere lo studio e i reparti.</span>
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

export function Ospedale({ d, oggi, oraMin, percorso, giocatore, insieme, stanza = null, onAvvia, onCheckin, onInvita }) {
  const ridotto = useReducedMotion();
  const o = useOspedale(percorso);
  const [negozio, setNegozio] = useState(() => location.hash === '#ospedale-costruisci');
  const [avviso, setAvviso] = useState(null);
  const luce = d.pianificatoOggi ? Math.min(1, d.registratoOggi / d.pianificatoOggi) : 0;
  const pronti = o.negozio.filter((x) => x.stato === 'pronto').length;
  const apri = () => setNegozio(true);
  const chiudi = () => { setNegozio(false); if (location.hash === '#ospedale-costruisci') history.replaceState(null, '', '#ospedale'); };
  const fatto = (testo) => { setAvviso(testo); setTimeout(() => setAvviso(null), 3200); };
  const largo = useLargo();
  const sotto = (
    <>
        {percorso.attivo && <Percorso p={percorso} />}
        <div className="grid overflow-hidden rounded-scheda bg-superficie shadow-scheda">
        <a href="#amici" className="flex items-center gap-3 p-4 text-testo no-underline tablet:p-5">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-tenue text-azione" aria-hidden="true"><Icona nome="classifica" size={22} /></span>
          <span className="grid min-w-0 flex-1 gap-0.5">
            <span className="font-bold">Classifica e amici</span>
            <span className="text-dettaglio text-testo-3">{giocatore?.profilo ? 'La settimana tra amici e i loro ospedali' : 'Scegli il tuo nome utente e sfida i tuoi amici'}</span>
          </span>
          <Icona nome="freccia" size={16} className="text-testo-3" />
        </a>
          <button type="button" onClick={onInvita} className="flex min-h-[64px] items-center gap-3 border-t border-linea px-4 py-3 text-left tablet:px-5">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-azione text-su-azione" aria-hidden="true"><Icona nome="amici" size={22} /></span>
            <span className="grid min-w-0 flex-1 gap-0.5">
              <span className="font-bold">Invita un amico</span>
              <span className="text-dettaglio text-testo-3">Link o QR code: chi lo apre diventa subito tuo amico</span>
            </span>
            <Icona nome="condividi" size={18} className="shrink-0 text-azione" />
          </button>
        </div>
    </>
  );
  return (
    <div className="grid gap-4 pt-2 desktop:grid-cols-[minmax(0,1.35fr)_minmax(320px,1fr)] desktop:items-start desktop:gap-6">
      <h1 className="sr-only">Il tuo ospedale</h1>
      {/* su computer percorso e amici vanno sotto la scena: le due colonne finiscono più o meno insieme */}
      <div className="grid content-start gap-4">
        <Scena o={o} luce={luce} onCostruisci={apri} pronti={pronti} />
        {largo && sotto}
      </div>
      <div className="grid gap-4">
        {stanza && <ElencoStanze elenco={stanza.elenco} io={stanza.io} onEntra={stanza.apri} onNuova={stanza.nuova} conNuova={false} />}
        {/* prima il turno con il suo "Inizia": è il motivo per cui si apre l'app; amici e conto alla rovescia dopo */}
        <Turno d={d} oggi={oggi} oraMin={oraMin} onAvvia={onAvvia} onCheckin={onCheckin} />
        {d.conAppelli && <ModalitaEsame d={d} oggi={oggi} />}
        {insieme && <ChiStudia amici={insieme.amici} />}
        {!largo && sotto}
      </div>
      <AnimatePresence>{negozio && <Costruisci o={o} onChiudi={chiudi} onFatto={fatto} sessioniInsieme={insieme?.sessioni ?? 0} onInvita={onInvita ? () => { chiudi(); onInvita(); } : undefined} />}</AnimatePresence>
      <AnimatePresence>
        {avviso && (
          <motion.p role="status" initial={ridotto ? { opacity: 0 } : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.3, ease: curvaUscita }}
            className="fixed inset-x-4 bottom-[calc(96px+env(safe-area-inset-bottom))] z-40 mx-auto flex max-w-[420px] items-center gap-3 rounded-full bg-superficie px-4 py-3 font-bold shadow-scheda desktop:bottom-8">
            <Icona nome="costruisci" size={20} className="text-grafica" />{avviso}
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  );
}
