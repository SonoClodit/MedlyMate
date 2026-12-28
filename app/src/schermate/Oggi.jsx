// Oggi: cosa studiare adesso, a che punto è la giornata, a che punto è ogni esame (contratto in .impeccable/surfaces).
import { formatoDurata, orario, dataLunga, nomeLeggibile, dividiTitolo } from '@core/testi.js';
import { Scheda, Pulsante, BarraTreParti, Sigillo, Badge } from '../componenti/base.jsx';
import { Moneta } from '../componenti/Moneta.jsx';
import { FoglioStudioAutonomo } from '../componenti/StudioAutonomo.jsx';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { molle, curvaUscita } from '@sistema/movimento.js';
import { useState } from 'react';
import { PUNTI } from '@core/traguardi.js';
import { nuovoSistema, puntiPrevisti } from '../dati/economia.js';
import { Icona } from '../componenti/Icona.jsx';
import { cambiaFatto } from '../dati/useGiornata.js';
import { useCambiaMateria } from './Ritocchi.jsx';
import { Timbri } from '../componenti/Percorso.jsx';
import { RigaCheckin } from '../componenti/Checkin.jsx';
import { ModalitaEsame } from '../componenti/ModalitaEsame.jsx';
import { prossimaMateria } from '@core/avanzamento.js';
import { idBlocco, minutiFatti } from '@core/oggi.js';
import { ChiStudia } from '../componenti/Insieme.jsx';
import { esitoDi } from '@core/esiti.js';
import { CHIAVI, leggi } from '../dati/archivio.js';
import { ElencoStanze } from '../componenti/Stanze.jsx';

const saluto = (min) => (min < 13 * 60 ? 'Buongiorno' : min < 18 * 60 ? 'Buon pomeriggio' : 'Buonasera');
const ore = (min) => formatoDurata(Math.max(0, Math.round(min)));
const SPIEGA_RICHIAMO = 'Ripeti in breve un argomento che hai già studiato: è un allenamento, si fa quando vuoi e non toglie ore allo studio.';

// Quello che serve a schermo di una materia di oggi: nome, tipo del blocco ancora aperto, dati per Focus.
export function vociMateria(m, d) {
  const aperto = m.blocchi.find((b) => m.registrati[b.id] < b.minuti) ?? m.blocchi[0];
  const e = d.calcolo.esami.find((x) => x.id === m.esameId);
  return {
    id: aperto.id, esameId: m.esameId, esame: nomeLeggibile(e?.nome ?? m.esameId), tipo: aperto.tipo, minuti: m.resta,
    etichetta: aperto.tipo === 'ripasso' ? 'Ripasso finale' : aperto.tipo === 'scelto' ? 'Scelto da te' : 'Studio',
    dettaglio: m.data ? `Esame il ${dataLunga(m.data)}` : '',
  };
}

// La materia da cui ripartire adesso (quota aperta più urgente), nella forma che serve ad avviare Focus.
export const prossimaDiOggi = (d) => {
  const m = prossimaMateria(d.avanzamento);
  return m && vociMateria(m, d);
};

export function perche(a, esami) {
  if (a.tipo === 'richiamo') return SPIEGA_RICHIAMO;
  if (a.tipo === 'recupero') return `${a.etichetta}. Queste ore escono da quelle che restano per l'esame, non si aggiungono ai prossimi giorni.`;
  const r = esami.find((e) => e.id === a.esameId);
  if (!r?.data) return a.dettaglio;
  if (r.mancantiMin > 0) return `Appello il ${dataLunga(r.data)}: ${ore(r.mancantiMin)} non trovano ancora posto nel piano, quindi oggi si parte da qui.`;
  const restano = r.fabbisognoMin - r.fattiMin;
  return `Appello il ${dataLunga(r.data)}, tra ${r.giorniMancanti} giorni. Restano ${ore(restano)} di studio, distribuite fino ad allora.`;
}

function Testa({ g, oraMin }) {
  return (
    <header className="grid gap-1 pt-2">
      <h1 className="text-titolo font-[650] leading-tight">{saluto(oraMin)}</h1>
      <p className="text-[0.95rem] text-testo-2"><span className="font-semibold text-testo">{g.giorno} {g.titolo}.</span> {g.frase}</p>
    </header>
  );
}

// MedlyPoints di Focus accanto a "Inizia Focus", con la moneta. Col nuovo sistema attivo il valore è quello di puntiPrevisti (i punti
// arrivano solo da Focus: nel percorso la materia non ne mostra); prima dell'attivazione resta quello di sempre (+15 per Focus, +10 per "Segna fatta").
const PuntiFocus = ({ minuti, className = '' }) => {
  const n = nuovoSistema() ? puntiPrevisti(minuti) : PUNTI.focus;
  return <span className={`inline-flex items-center gap-1 numeri ${className}`}><Moneta size={16} />+{n}</span>;
};

// Il prossimo passo: card scura con bordo verde; il verde pieno è solo del pulsante che avvia Focus.
function Prossima({ a, esami, onAvvia, inCorso, conPunti }) {
  const { titolo, sotto } = dividiTitolo(a.esame);
  const pillola = 'rounded-full bg-superficie-2 px-3 py-1 text-testo-2 bordo-sottile';
  const bottone = 'mt-1 inline-flex h-14 items-center justify-center gap-2 rounded-full bg-azione px-6 text-[1.05rem] font-bold text-su-azione shadow-[0_10px_24px_-12px_var(--ombra-azione)] transition-transform active:scale-[0.98] tablet:w-fit';
  return (
    <section aria-labelledby="prossima-titolo" className="grid gap-3 rounded-foglio border border-azione/50 bg-superficie p-5 shadow-scheda tablet:p-6">
      <p className="text-[0.9rem] font-bold text-azione">{inCorso ? 'Sessione in corso' : 'Prossimo passo'}</p>
      <div className="grid gap-0.5">
        <h2 id="prossima-titolo" className="font-display text-[clamp(1.45rem,4.6vw,1.9rem)] font-bold leading-[1.12] [text-wrap:balance] line-clamp-2">{titolo} · ancora {ore(a.minuti)}</h2>
        {sotto && <p className="m-0 line-clamp-2 text-[0.95rem] font-semibold text-testo-2">{sotto}</p>}
      </div>
      <p className="flex flex-wrap gap-2 text-[0.85rem] font-bold numeri">
        <span className={pillola}>{a.etichetta}</span>
      </p>
      <p className="text-[0.95rem] leading-relaxed text-testo-2"><b className="text-testo">Perché: </b>{perche(a, esami)}</p>
      {inCorso
        ? <button type="button" onClick={() => { location.hash = '#focus'; }} className={bottone}><Icona nome="focus" size={20} />Torna a Focus</button>
        : <button type="button" onClick={() => onAvvia(a)} className={bottone}><Icona nome="avvia" size={18} />Inizia Focus{conPunti && <PuntiFocus minuti={a.minuti} className="ml-1 rounded-full bg-black/15 px-2 py-0.5 text-[0.78rem]" />}</button>}
    </section>
  );
}

// Giornata chiusa o senza studio: non c'è una "prossima materia", ma la pagina dice com'è andata e cosa fare
function SenzaProssima({ d, oggi }) {
  const fatte = d.avanzamento.materie.length > 0;
  // senza ore di studio oggi: «in anticipo» solo se c'era tempo per studiare e nessun esame è in ritardo
  const anticipo = !fatte && d.calcolo.liberi(oggi) >= 60 && !d.calcolo.piano.rischi.length;
  return (
    <Scheda aria-labelledby="chiusa-titolo" className="grid justify-items-start gap-3 p-5">
      {fatte && <Sigillo size={52} />}
      <h2 id="chiusa-titolo" className="font-display text-[1.4rem] font-bold leading-tight">{fatte ? 'Hai completato le ore di oggi' : anticipo ? 'Oggi niente di obbligatorio, sei in anticipo' : 'Oggi niente studio in programma'}</h2>
      <p className="text-[0.95rem] text-testo-2">{fatte ? 'Il resto passa ai prossimi giorni.' : 'Puoi comunque aprire Focus per una sessione libera: conta nel tuo piano e nei tuoi progressi.'}</p>
      <div className="flex flex-wrap gap-2">
        <Pulsante onClick={() => { location.hash = '#focus'; }}><Icona nome="focus" size={18} />{fatte ? 'Sessione libera' : 'Apri Focus'}</Pulsante>
        <Pulsante variante="secondario" onClick={() => { location.hash = '#planner-settimana'; }}>Guarda la settimana</Pulsante>
      </div>
    </Scheda>
  );
}

// Come sta andando: ore fatte sulla quota di oggi, materie, livello (tutto dai dati veri). Lo studio in più di una
// materia non copre quello che manca a un'altra.
function Metriche({ d, percorso }) {
  const { materie, totale } = d.avanzamento;
  const fatte = materie.filter((m) => m.resta === 0).length;
  return (
    <Scheda aria-label="Come stai procedendo" className="grid gap-3">
      <div role="group" aria-label="Studio, materie e livello di oggi" className="grid grid-cols-3 divide-x divide-linea text-center">
        <p className="m-0 grid gap-0.5 px-3"><span className="font-display text-[1.45rem] font-bold leading-none numeri">{ore(totale.contato)}</span><span className="text-[0.75rem] font-semibold text-testo-3">di {ore(totale.quota)}</span></p>
        <p className="m-0 grid gap-0.5 px-3"><span className="font-display text-[1.45rem] font-bold leading-none numeri">{fatte}/{materie.length}</span><span className="text-[0.75rem] font-semibold text-testo-3">materie</span></p>
        <p className="m-0 grid gap-0.5 px-3"><span className="font-display text-[1.45rem] font-bold leading-none numeri">{percorso?.attivo ? percorso.livello.livello : '–'}</span><span className="text-[0.75rem] font-semibold text-testo-3">{percorso?.attivo ? 'livello' : 'gioco spento'}</span></p>
      </div>
      <Barra valore={totale.contato} massimo={totale.quota} etichetta="Studio di oggi" />
      <p className="m-0 flex justify-between text-dettaglio font-semibold text-testo numeri" aria-hidden="true"><span>Avanzamento di oggi</span><span>{Math.round(totale.frazione * 100)}%</span></p>
      {totale.inPiu > 0 && <p className="m-0 text-dettaglio font-semibold text-testo numeri">{ore(totale.inPiu)} in più, bene.</p>}
    </Scheda>
  );
}

function Barra({ valore, massimo, etichetta }) {
  return (
    <div className="h-2.5 overflow-hidden rounded-full bg-traccia" role="progressbar" aria-label={etichetta} aria-valuemin={0} aria-valuemax={massimo} aria-valuenow={Math.min(valore, massimo)}>
      <div className="h-full rounded-full bg-grafica" style={{ width: `${massimo ? Math.min(1, valore / massimo) * 100 : 0}%` }} />
    </div>
  );
}

// Distintivo discreto: Richiamo, Ripasso o Studio.
function Distintivo({ tipo }) {
  const ripasso = tipo === 'ripasso';
  return (
    <span className={`inline-flex w-fit shrink-0 items-center rounded-full bordo-sottile bg-superficie px-2 py-0.5 text-[0.75rem] font-semibold ${ripasso ? 'text-azione [border-style:dashed] border-azione' : 'text-testo-2'}`}>
      {tipo === 'richiamo' ? 'Richiamo' : ripasso ? 'Ripasso' : 'Studio'}
    </span>
  );
}

// Una materia (o un richiamo) di oggi: quanto è fatto, quanto resta, e le azioni. Nessun orario.
function RigaMateria({ v, m, onAvvia, onSegna, onCambia }) {
  const ridotto = useReducedMotion();
  const richiamo = v.tipo === 'richiamo';
  const fatta = m.resta === 0;
  const annullabile = fatta && m.segnati.length > 0;
  const [volo, setVolo] = useState(0); // cambia a ogni "Segna fatta": fa salire il +10 e lo fa svanire
  const punti = !nuovoSistema() && (
    <span className="relative inline-flex shrink-0 items-center gap-1 font-display text-[0.9rem] font-bold numeri text-moneta-testo"
      aria-label={fatta ? `Guadagnati ${PUNTI.sessione} MedlyPoints` : `Vale ${PUNTI.sessione} MedlyPoints`}>
      <motion.span key={volo} className="inline-flex" initial={{ y: 0 }} animate={{ y: volo > 0 && !ridotto ? [0, -6, 0] : 0 }} transition={{ duration: 0.4, ease: curvaUscita }}>
        <Moneta size={18} />
      </motion.span>+{PUNTI.sessione}
      <AnimatePresence>
        {volo > 0 && (
          <motion.span key={volo} aria-hidden="true" initial={{ opacity: 1, y: 0 }} animate={{ opacity: 0, y: ridotto ? 0 : -18 }} exit={{ opacity: 0 }}
            transition={{ duration: ridotto ? 0.5 : 0.9, ease: curvaUscita }}
            className="pointer-events-none absolute -top-1 right-0 font-display text-[0.95rem] font-bold text-moneta-testo">+{PUNTI.sessione}</motion.span>
        )}
      </AnimatePresence>
    </span>
  );
  return (
    <li className={`grid min-w-0 gap-2 rounded-riga p-3 ${fatta ? 'bg-tenue' : 'bg-superficie-2'}`}>
      <div className="flex items-start justify-between gap-2">
        <div className="grid min-w-0 gap-1">
          <span className={`truncate text-[0.98rem] font-bold leading-snug ${fatta ? 'text-testo-2' : ''}`}>{v.esame}{richiamo && ` · ${ore(m.quota)}`}</span>
          <Distintivo tipo={v.tipo} />
        </div>
        {punti}
      </div>
      {richiamo ? (
        <span className="grid gap-1 text-[0.85rem] text-testo-2">
          <span>{SPIEGA_RICHIAMO}</span>
        </span>
      ) : (
        <>
          <Barra valore={m.fatto} massimo={m.quota} etichetta={`${v.esame}: studio di oggi`} />
          <span className="text-dettaglio text-testo-3 numeri">
            {ore(Math.min(m.fatto, m.quota))} di {ore(m.quota)} · {fatta ? 'fatta' : `ti restano ${ore(m.resta)}`}{m.inPiu > 0 ? ` · ${ore(m.inPiu)} in più` : ''}{m.ripasso > 0 && m.ripasso < m.quota ? ` · di cui ${ore(m.ripasso)} di ripasso` : ''}
          </span>
        </>
      )}
      <div className="flex flex-wrap gap-2.5">
        {!fatta && (
          <button type="button" onClick={onAvvia} className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-full bg-azione px-4 text-[0.9rem] font-bold text-su-azione transition-transform active:scale-[0.98]" aria-label={`Avvia Focus su ${v.esame}`}>
            <Icona nome="avvia" size={16} />Focus
          </button>
        )}
        {(!fatta || annullabile) && (
          <motion.button type="button" whileTap={ridotto ? undefined : { scale: 0.97 }} transition={molle.tocco} onClick={() => { if (!fatta) setVolo((n) => n + 1); onSegna(); }} aria-pressed={fatta}
            aria-label={`${fatta ? 'Fatta, annulla' : 'Segna fatta'}: ${v.esame}`}
            className={`inline-flex h-11 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-3.5 text-[0.88rem] font-bold transition-colors ${fatta ? 'bg-grafica/15 text-grafica bordo-sottile hover:bg-grafica/25' : 'bg-superficie text-testo-2 bordo-sottile hover:text-azione active:bg-tenue'}`}>
            <motion.span key={String(fatta)} initial={ridotto ? false : { scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={molle.tasto} className="grid place-items-center"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><motion.path d="m5 12.5 4.5 4.5L19 7.5" initial={ridotto || !fatta ? false : { pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.25, ease: curvaUscita }} /></svg></motion.span>{fatta ? 'Fatta · Annulla' : 'Segna fatta'}
          </motion.button>
        )}
        {onCambia && (!fatta || annullabile) && (
          <button type="button" onClick={onCambia} className="inline-flex h-11 flex-1 items-center justify-center gap-1.5 rounded-full bg-superficie px-3.5 text-[0.88rem] font-bold text-testo-2 bordo-sottile hover:text-azione"
            aria-label={`Cambia materia al posto di ${v.esame}`}>
            <Icona nome="cambia" size={18} />Cambia
          </button>
        )}
      </div>
    </li>
  );
}

// Pulsante secondario in fondo al percorso di oggi: lo studio fatto fuori da Focus appartiene alla giornata.
function PulsanteFuoriFocus({ onClick }) {
  const ridotto = useReducedMotion();
  return (
    <motion.button type="button" onClick={onClick} whileTap={ridotto ? undefined : { scale: 0.98 }} transition={molle.tocco}
      className="flex h-11 w-full items-center justify-center gap-2 rounded-riga border border-grafica/45 bg-superficie-2 px-4 text-[0.95rem] font-medium text-testo hover:border-grafica">
      <Icona nome="piu" size={18} className="text-azione" />Ho studiato fuori da Focus
    </motion.button>
  );
}

// I richiami di oggi (fuori dalla quota), con la stessa forma di una materia.
function richiamiDiOggi(d, oggi) {
  return d.calcolo.pianificati.filter((b) => b.data === oggi && b.tipo === 'richiamo').map((b) => {
    const id = idBlocco(b);
    const resta = Math.max(0, b.minuti - minutiFatti(d.fatti, id));
    return { esameId: b.esameId, quota: b.minuti, resta, blocchi: [{ id, minuti: b.minuti }], segnati: d.fatti[id]?.minuti > 0 ? [id] : [] };
  });
}

// Le ore di oggi, una riga per materia.
function Percorso({ d, oggi, richiami, onAvvia, onCambia, onAutonomo }) {
  const { materie } = d.avanzamento;
  const fatte = materie.filter((m) => m.resta === 0).length;
  const nome = (id) => nomeLeggibile(d.calcolo.esami.find((e) => e.id === id)?.nome ?? id);
  const segna = (m) => () => cambiaFatto(m, oggi);
  const cambia = (m, v) => () => onCambia({
    id: v.id, blocco: v.id, chiavi: m.segnati, esameId: m.esameId, esame: v.esame, etichetta: v.etichetta, fatto: m.resta === 0,
    tipo: m.blocchi.some((b) => b.tipo === 'scelto') ? 'scelto' : v.tipo,
    minuti: m.resta || m.segnati.reduce((t, k) => t + (d.fatti[k]?.minuti ?? 0), 0),
  });
  return (
    <Scheda aria-labelledby="giornata-titolo" className="grid gap-4">
      <div className="flex items-center justify-between gap-4">
        <div className="grid min-w-0 gap-0.5">
          <h2 id="giornata-titolo" className="whitespace-nowrap text-sezione font-[650]">Il percorso di oggi</h2>
          {materie.length > 0 && <span className="whitespace-nowrap text-dettaglio font-semibold text-testo numeri">{fatte} di {materie.length} {materie.length === 1 ? 'materia' : 'materie'}</span>}
        </div>
        {materie.length > 0 && fatte === materie.length && <Sigillo size={48} className="shrink-0" />}
      </div>
      {materie.length === 0 && richiami.length === 0 && <p className="m-0 text-[0.95rem] leading-relaxed text-testo-2">Oggi non c’è studio in programma. Il percorso compare quando una materia ha del lavoro da fare.</p>}
      <ul className="m-0 grid list-none gap-3 p-0">
        {materie.map((m) => {
          const v = vociMateria(m, d);
          return <RigaMateria key={m.esameId} v={v} m={m} onAvvia={() => onAvvia(v)} onSegna={segna(m)} onCambia={cambia(m, v)} />;
        })}
        {richiami.map((m) => {
          const v = { id: m.blocchi[0].id, esameId: m.esameId, esame: nome(m.esameId), tipo: 'richiamo', etichetta: 'Richiamo', minuti: m.quota };
          return <RigaMateria key={v.id} v={v} m={m} onAvvia={() => onAvvia(v)} onSegna={segna(m)} />;
        })}
      </ul>
      {onAutonomo && <div className="border-t border-linea pt-3"><PulsanteFuoriFocus onClick={onAutonomo} /></div>}
    </Scheda>
  );
}

// Gli unici orari veri della pagina: lezioni, tirocini, impegni.
function LezioniImpegni({ voci }) {
  return (
    <Scheda aria-labelledby="impegni-titolo" className="grid gap-2">
      <h2 id="impegni-titolo" className="text-sezione font-[650]">Lezioni e impegni</h2>
      <ul className="m-0 grid list-none p-0">
        {[...voci].sort((p, q) => p.daMin - q.daMin).map((l, i) => {
          const evento = ['pausa', 'pasto', 'uscita'].includes(l.tipo);
          return (
            <li key={i} className={`flex items-start gap-3 py-2 ${l.stato === 'annullata' ? 'opacity-60' : ''}`}>
              <span className="w-12 shrink-0 pt-0.5 text-right text-dettaglio font-semibold text-testo-3 numeri">{orario(l.daMin)}</span>
              <span aria-hidden="true" className={`mt-1.5 h-3 w-3 shrink-0 rounded-full ${evento || l.tipo !== 'lezione' ? 'bg-impegno' : 'bg-lezione'}`} />
              <span className="grid min-w-0">
                <span className={`text-[0.92rem] ${evento ? 'text-testo-2' : 'font-semibold text-testo'} ${l.stato === 'annullata' ? 'line-through' : ''}`}>{l.titolo}</span>
                <span className="text-dettaglio text-testo-3 numeri">fino alle {orario(l.aMin)}{l.previsto ? ' · Abitudine' : ''}{l.stato === 'annullata' ? ' · annullata' : l.luogo ? ` · ${l.luogo}` : ''}</span>
              </span>
            </li>
          );
        })}
      </ul>
    </Scheda>
  );
}

export function Libretto({ esami, compatto = false, percorso = null, larga = false }) {
  const attivi = esami.filter((e) => e.stato === 'in-linea' || e.stato === 'a-rischio');
  const senzaData = esami.filter((e) => e.stato === 'senza-data').length;
  const dueColonne = larga && attivi.length > 1;
  return (
    <Scheda aria-labelledby="libretto-titolo" className="grid gap-1">
      <div className="flex items-baseline justify-between gap-3 pb-2">
        <h2 id="libretto-titolo" className="text-sezione font-[650]">Il tuo libretto</h2>
        <span className="text-dettaglio font-semibold text-testo-3">{attivi.length} {attivi.length === 1 ? 'esame' : 'esami'} in programma</span>
      </div>
      {/* A.2: con due colonne (tablet largo e più di un esame) le etichette stanno sotto i valori; un solo esame occupa tutta la riga */}
      {!dueColonne && (
        <div className="grid grid-cols-[minmax(0,1fr)_40px_60px] gap-2 border-b border-linea pb-2 text-[0.75rem] font-semibold text-testo-3">
          <span>Esame</span><span className="text-right">CFU</span><span className="text-right">Appello</span>
        </div>
      )}
      <div className={dueColonne ? 'grid gap-x-8 tablet:grid-cols-2' : 'grid'}>
      {attivi.map((e) => {
        const coperto = e.fattiMin >= e.fabbisognoMin;
        return (
          <article key={e.id} className="grid grid-cols-[minmax(0,1fr)_40px_60px] items-baseline gap-x-2 gap-y-1.5 border-b border-linea py-3 last:border-0">
            <h3 className="min-w-0 font-sans text-[0.92rem] font-bold leading-snug tracking-normal">
              {e.nome}
              <span className="mt-0.5 block text-dettaglio font-semibold text-testo-3">{dataLunga(e.data)}</span>
            </h3>
            <span className="text-right font-display text-[1rem] font-semibold numeri">{e.cfu}{dueColonne && <small className="block font-sans text-[0.75rem] font-semibold text-testo-3">CFU</small>}</span>
            <span className="text-right font-display text-[1rem] font-semibold numeri">
              {e.giorniMancanti}<small className="block font-sans text-[0.75rem] font-semibold text-testo-3">{e.giorniMancanti === 1 ? 'giorno' : 'giorni'}</small>
            </span>
            <div className="col-span-3">
              <BarraTreParti fatto={e.fattiMin} pianificato={e.pianificatiMin} fabbisogno={e.fabbisognoMin}
                etichetta={`${e.nome}: ${ore(e.fattiMin)} fatte, ${ore(e.pianificatiMin)} nel piano, ${ore(e.mancantiMin)} mancanti, su ${ore(e.fabbisognoMin)}`} />
            </div>
            <div className="col-span-3 flex min-h-[20px] flex-wrap items-center gap-x-3 gap-y-1 text-dettaglio font-semibold text-testo-3 numeri">
              <span><b className="text-testo-2">{ore(e.fattiMin)}</b> fatte</span>
              {e.pianificatiMin > 0 && <span><b className="text-testo-2">{ore(e.pianificatiMin)}</b> nel piano</span>}
              {e.mancantiMin > 0 && <span className="text-recupero">{ore(e.mancantiMin)} mancanti</span>}
              {coperto ? <><span>ore coperte</span><Sigillo size={34} className="-my-2 ml-auto" /></>
                : percorso?.attivo && <Timbri x={percorso.perEsame.get(e.id)} className="ml-auto" />}
            </div>
          </article>
        );
      })}
      </div>
      {!compatto && senzaData > 0 && (
        <p className="pt-2 text-dettaglio text-testo-3">
          {senzaData === 1 ? '1 esame non ha' : `${senzaData} esami non hanno`} ancora un appello scelto. <a href="#esami" className="-mx-2 -my-3 inline-block px-2 py-3 font-semibold underline underline-offset-2">Scegli gli appelli</a>
        </p>
      )}
    </Scheda>
  );
}

// U-12: un appello già passato senza esito si segna da Oggi, non solo da Piano › Esami o dalla notifica
function InvitoEsiti({ oggi }) {
  const imp = leggi(CHIAVI.impostazioni, {});
  const chiave = `${imp.corso}|${imp.anno}`;
  const scelti = Object.entries(leggi(CHIAVI.appelli, {})[chiave] ?? {})
    .filter(([id, a]) => a.scelto && a.scelto < oggi && !esitoDi(imp, chiave, id, a.scelto));
  if (!scelti.length) return null;
  const [id, a] = scelti[0];
  const altri = scelti.length - 1;
  return (
    <a href="#planner-esami" className="flex items-center justify-between gap-3 rounded-riga bg-superficie p-4 text-testo no-underline shadow-scheda">
      <span className="grid min-w-0 gap-0.5">
        <b className="text-[0.98rem] font-semibold">Com’è andato l’appello di {id.split(' › ')[0]}?</b>
        <span className="text-dettaglio text-testo-3">{altri ? `Ci sono altri ${altri} appelli senza esito. ` : ''}Segnalo l’esito e il piano si aggiorna.</span>
      </span>
      <span className="shrink-0 text-[0.88rem] font-semibold text-azione">Segna</span>
    </a>
  );
}

function Avvisi({ avvisi }) {
  if (!avvisi.length) return null;
  return avvisi.map((a, i) => (
    <section key={i} className="flex gap-3 rounded-scheda p-4 text-[0.9rem] shadow-scheda bg-superficie" role="status">
      <Icona nome="avviso" size={20} className="mt-0.5 shrink-0 text-recupero" />
      <div className="grid gap-1">
        <h2 className="font-sans text-[0.95rem] font-bold tracking-normal">{a.titolo}</h2>
        <p className="text-testo-2">{a.testo}</p>
        {a.azione && <a href={a.azione.href} className="inline-flex min-h-11 items-center gap-1 justify-self-start font-semibold text-azione no-underline">{a.azione.testo}<Icona nome="freccia" size={16} /></a>}
      </div>
    </section>
  ));
}

// L'ultima quota di un esame arrotondata al minimo (quote.js): lo si dice, con le ore che mancavano davvero.
function Arrotondate({ d, oggi, nomeEsame }) {
  const quote = d.calcolo.pianificati.filter((b) => b.data === oggi && b.arrotondatoMin > 0 && !b.fatto);
  return quote.map((b) => (
    <p key={b.esameId} className="text-[0.9rem] text-testo-2" role="status">
      Ti mancavano {ore(b.minuti - b.arrotondatoMin)} di {nomeEsame(b.esameId)}: oggi ne proponiamo {ore(b.minuti)}, per non lasciare un pezzo troppo corto.
    </p>
  ));
}

function Vuoto({ lezioniScaricate }) {
  return (
    <Scheda className="grid gap-3">
      <h2 className="text-sezione font-[650]">Il piano parte dagli appelli</h2>
      <p className="text-[0.95rem] text-testo-2">
        Scegli la data di almeno un appello: MedlyMate calcola le ore che servono e le distribuisce nei giorni liberi
        {lezioniScaricate ? '.' : '. Le lezioni si scaricano da orari.units.it appena scegli corso e coorte.'}
      </p>
      <div><Pulsante onClick={() => { location.hash = '#esami'; }}>Scegli gli appelli</Pulsante></div>
    </Scheda>
  );
}

export function Oggi({ d, oggi, onAvvia, oraMin, inCorso = false, percorso = null, onCheckin, insieme = null, stanza = null }) {
  const a = prossimaDiOggi(d);
  const nomeEsame = (id) => nomeLeggibile(d.calcolo.esami.find((e) => e.id === id)?.nome ?? id);
  const avvia = (x) => onAvvia({ esameId: x.esameId, argomento: x.etichetta, bloccoId: x.id, nome: nomeEsame(x.esameId), minuti: x.minuti });
  const cambio = useCambiaMateria();
  const [autonomo, setAutonomo] = useState(false);
  const conGioco = Boolean(percorso?.attivo);
  // Telefono: una colonna in ordine di importanza. Tablet e computer: intestazione e riga check-in a tutta larghezza, a sinistra cosa fare
  // adesso (check-in, prossimo passo, statistiche), a destra il percorso di oggi (non sticky: stanze e amici possono
  // allungarla); gli esami occupano tutta la larghezza sotto.
  const richiami = d.conAppelli ? richiamiDiOggi(d, oggi) : [];
  // Il percorso resta anche senza studio di oggi (con un messaggio), così la colonna destra non si svuota.
  const mostraPercorso = d.conAppelli;
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4 tablet:grid-cols-[minmax(0,11fr)_minmax(0,9fr)] tablet:items-start tablet:gap-5">
      <div className="grid gap-3 tablet:col-span-2"><Testa g={d.g} oraMin={oraMin} /></div>
      {/* tablet e computer: il check-in sta a tutta larghezza sopra le colonne; sul telefono nella prima colonna */}
      {d.conAppelli && <div className="hidden min-w-0 tablet:col-span-2 tablet:block"><RigaCheckin d={d} oggi={oggi} onApri={onCheckin} /></div>}
      <div className="grid min-w-0 content-start gap-4">
        {d.conAppelli && <div className="tablet:hidden"><RigaCheckin d={d} oggi={oggi} onApri={onCheckin} /></div>}
        {!d.conAppelli ? <Vuoto lezioniScaricate={d.lezioniScaricate} /> : a ? <Prossima a={a} esami={d.esami} onAvvia={avvia} inCorso={inCorso} conPunti={conGioco} /> : <SenzaProssima d={d} oggi={oggi} />}
        {d.conAppelli && <ModalitaEsame d={d} oggi={oggi} />}
        <Arrotondate d={d} oggi={oggi} nomeEsame={nomeEsame} />
        <InvitoEsiti oggi={oggi} />
        <Avvisi avvisi={d.g.avvisi} />
        {d.conAppelli && <Metriche d={d} percorso={percorso} />}
        {d.conAppelli && <div className="hidden tablet:block"><Libretto esami={d.esami} percorso={percorso} /></div>}
      </div>
      <div className="grid min-w-0 content-start gap-4">
        {mostraPercorso && <Percorso d={d} oggi={oggi} richiami={richiami} onAvvia={avvia} onCambia={cambio.apri} onAutonomo={() => setAutonomo(true)} />}
        {d.g.lezioni.length > 0 && <LezioniImpegni voci={d.g.lezioni} />}
        {stanza && <ElencoStanze elenco={stanza.elenco} io={stanza.io} onEntra={stanza.apri} onNuova={stanza.nuova} conNuova={false} />}
        {insieme && <ChiStudia amici={insieme.amici} />}
      </div>
      {d.conAppelli && <div className="tablet:hidden"><Libretto esami={d.esami} percorso={percorso} /></div>}
      {cambio.foglio(d, oggi)}
      <AnimatePresence>{autonomo && <FoglioStudioAutonomo d={d} oggi={oggi} onChiudi={() => setAutonomo(false)} />}</AnimatePresence>
    </div>
  );
}
