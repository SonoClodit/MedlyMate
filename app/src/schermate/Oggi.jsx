// Oggi: cosa studiare adesso, a che punto è la giornata, a che punto è ogni esame (contratto in .impeccable/surfaces).
import { formatoDurata, orario, dataLunga, nomeLeggibile, dividiTitolo, durataSessione } from '@core/testi.js';
import { Scheda, Pulsante, BarraTreParti, Sigillo, Badge } from '../componenti/base.jsx';
import { Moneta } from '../componenti/Moneta.jsx';
import { FoglioStudioAutonomo } from '../componenti/StudioAutonomo.jsx';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { molle } from '@sistema/movimento.js';
import { createContext, useContext, useEffect, useState } from 'react';
import { PUNTI } from '@core/traguardi.js';
import { nuovoSistema, puntiPrevisti } from '../dati/economia.js';
import { Icona } from '../componenti/Icona.jsx';
import { annullaChiusura, cambiaFatto } from '../dati/useGiornata.js';
import { useCambiaMateria } from './Ritocchi.jsx';
import { FoglioPasto } from '../componenti/Pasto.jsx';
import { fasciaDi } from '@core/abitudini.js';
import { Timbri } from '../componenti/Percorso.jsx';
import { RigaCheckin } from '../componenti/Checkin.jsx';
import { ModalitaEsame } from '../componenti/ModalitaEsame.jsx';
import { argomentiDi, argomentiPerSessioni } from '@core/argomenti.js';
import { argomentoDelRichiamo, storicoRichiami } from '@core/richiamo.js';
import { CHIAVI, leggi } from '../dati/archivio.js';
import { ChiStudia } from '../componenti/Insieme.jsx';
import { ElencoStanze } from '../componenti/Stanze.jsx';

const saluto = (min) => (min < 13 * 60 ? 'Buongiorno' : min < 18 * 60 ? 'Buon pomeriggio' : 'Buonasera');
const ore = (min) => formatoDurata(Math.max(0, Math.round(min)));
// Il richiamo è facoltativo: sta nel percorso, ma non conta tra le sessioni di studio né è il prossimo passo.
const studio = (daFare) => daFare.filter((a) => a.tipo !== 'richiamo');
const SPIEGA_RICHIAMO = 'Ripeti in breve un argomento che hai già studiato: è un allenamento, si fa quando vuoi e non toglie ore allo studio.';

export function prossimaAttivita(g, oraMin) {
  const aperte = studio(g.daFare).filter((a) => !a.fatto);
  return aperte.find((a) => a.aMin > oraMin) ?? aperte[0] ?? null;
}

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
// arrivano solo da Focus: nel percorso la sessione non ne mostra); prima dell'attivazione resta quello di sempre (+15 per Focus, +10 per "Segna fatta").
const PuntiFocus = ({ a, className = '' }) => {
  const n = nuovoSistema() ? puntiPrevisti(a.daMin, a.aMin) : PUNTI.focus;
  return <span className={`inline-flex items-center gap-1 numeri ${className}`}><Moneta size={16} />+{n}</span>;
};

// Il prossimo passo: card scura con bordo verde; il verde pieno è solo del pulsante che avvia Focus.
function Prossima({ a, esami, onAvvia, inCorso, conPunti }) {
  const { titolo, sotto } = dividiTitolo(a.esame);
  const pillola = 'rounded-full bg-superficie-2 px-3 py-1 text-testo-2 bordo-sottile';
  const bottone = 'mt-1 inline-flex h-14 items-center justify-center gap-2 rounded-full bg-azione px-6 text-[1.05rem] font-bold text-su-azione shadow-[0_10px_24px_-12px_var(--ombra-azione)] transition-transform active:scale-[0.98] tablet:w-fit';
  return (
    <section aria-labelledby="prossima-titolo" className="grid gap-3 rounded-[28px] border border-azione/50 bg-superficie bg-[radial-gradient(120%_70%_at_50%_-25%,var(--tenue),transparent_70%)] p-5 shadow-scheda tablet:p-6">
      <p className="text-[0.9rem] font-bold text-azione">{inCorso ? 'Sessione in corso' : 'Prossimo passo'}</p>
      <div className="grid gap-0.5">
        <h2 id="prossima-titolo" className="font-display text-[clamp(1.45rem,4.6vw,1.9rem)] font-bold leading-[1.12] [text-wrap:balance] line-clamp-2">{titolo}</h2>
        {sotto && <p className="m-0 line-clamp-2 text-[0.95rem] font-semibold text-testo-2">{sotto}</p>}
      </div>
      <p className="flex flex-wrap gap-2 text-[0.85rem] font-bold numeri">
        <span className={pillola}>{orario(a.daMin)}–{orario(a.aMin)}</span>
        <span className={pillola}>{ore(a.minuti)}</span>
        <span className={pillola}>{a.tipo === 'recupero' ? 'Recupero' : a.etichetta}</span>
      </p>
      <p className="text-[0.95rem] leading-relaxed text-testo-2"><b className="text-testo">Perché: </b>{perche(a, esami)}</p>
      {inCorso
        ? <button type="button" onClick={() => { location.hash = '#focus'; }} className={bottone}><Icona nome="focus" size={20} />Torna a Focus</button>
        : <button type="button" onClick={() => onAvvia(a)} className={bottone}><Icona nome="avvia" size={18} />Inizia Focus{conPunti && <PuntiFocus a={a} className="ml-1 rounded-full bg-black/15 px-2 py-0.5 text-[0.78rem]" />}</button>}
    </section>
  );
}

// Giornata chiusa o senza studio: non c'è una "prossima attività", ma la pagina dice com'è andata e cosa fare
function SenzaProssima({ d }) {
  const fatte = studio(d.g.daFare).length > 0;
  return (
    <Scheda aria-labelledby="chiusa-titolo" className="grid justify-items-start gap-3 p-5">
      {fatte && <Sigillo size={52} />}
      <h2 id="chiusa-titolo" className="font-display text-[1.4rem] font-bold leading-tight">{fatte ? 'Piano di oggi completato' : 'Oggi niente studio in programma'}</h2>
      <p className="text-[0.95rem] text-testo-2">{fatte ? 'Hai fatto tutte le sessioni previste: il resto passa ai prossimi giorni.' : 'Puoi comunque aprire Focus per una sessione libera: conta nel tuo piano e nei tuoi progressi.'}</p>
      <div className="flex flex-wrap gap-2">
        <Pulsante onClick={() => { location.hash = '#focus'; }}><Icona nome="focus" size={18} />{fatte ? 'Sessione libera' : 'Apri Focus'}</Pulsante>
        <Pulsante variante="secondario" onClick={() => { location.hash = '#planner-settimana'; }}>Guarda la settimana</Pulsante>
      </div>
    </Scheda>
  );
}

// Come sta andando: tempo registrato su quello previsto, sessioni, livello (tutto dai dati veri)
function Metriche({ d, percorso }) {
  const { g, registratoOggi, pianificatoOggi } = d;
  const sessioni = studio(g.daFare);
  const fatte = sessioni.filter((a) => a.fatto).length;
  const quota = pianificatoOggi ? Math.min(1, registratoOggi / pianificatoOggi) : 0;
  return (
    <Scheda aria-label="Come stai procedendo" className="grid gap-3">
      <div role="group" aria-label="Studio, sessioni e livello di oggi" className="grid grid-cols-3 divide-x divide-linea text-center">
        <p className="m-0 grid gap-0.5 px-3"><span className="font-display text-[1.45rem] font-bold leading-none numeri">{ore(registratoOggi)}</span><span className="text-[0.75rem] font-semibold text-testo-3">di {ore(pianificatoOggi)}</span></p>
        <p className="m-0 grid gap-0.5 px-3"><span className="font-display text-[1.45rem] font-bold leading-none numeri">{fatte}/{sessioni.length}</span><span className="text-[0.75rem] font-semibold text-testo-3">sessioni</span></p>
        <p className="m-0 grid gap-0.5 px-3"><span className="font-display text-[1.45rem] font-bold leading-none numeri">{percorso?.attivo ? percorso.livello.livello : '–'}</span><span className="text-[0.75rem] font-semibold text-testo-3">{percorso?.attivo ? 'livello' : 'gioco spento'}</span></p>
      </div>
      <div className="h-2.5 overflow-hidden rounded-full bg-traccia" role="progressbar" aria-label="Studio registrato oggi" aria-valuemin={0} aria-valuemax={pianificatoOggi} aria-valuenow={registratoOggi}>
        <div className="h-full rounded-full bg-grafica" style={{ width: `${quota * 100}%` }} />
      </div>
      <p className="m-0 flex justify-between text-dettaglio font-semibold text-testo-3 numeri" aria-hidden="true"><span>Avanzamento di oggi</span><span>{Math.round(quota * 100)}%</span></p>
    </Scheda>
  );
}

// Il turno come una tabella di reparto: orari a sinistra, una linea, e su di essa le sessioni (schede con quanto
// valgono in MedlyPoints e le azioni), i pasti e le lezioni (righe leggere), e "Adesso". Le pause le decide lo studente.
function Nodo({ tipo, fatto = false }) {
  const stile = tipo === 'studio'
    ? (fatto ? 'bg-grafica shadow-[0_0_0_4px_var(--tenue)]' : 'bg-superficie shadow-[inset_0_0_0_2px_var(--grafica)]')
    : tipo === 'lezione' ? 'bg-lezione' : 'bg-impegno';
  return <span aria-hidden="true" className={`relative z-10 mt-1.5 h-3 w-3 shrink-0 rounded-full ${stile}`} />;
}

function Ora({ min, attenuata = false }) {
  return <span className={`w-12 shrink-0 pt-0.5 text-right text-dettaglio font-semibold numeri ${attenuata ? 'text-testo-3' : 'text-testo-2'}`}>{orario(min)}</span>;
}

// Chi chiude un blocco parziale riceve il messaggio e lo stato di prima, per l'annullamento (toast in Oggi)
const ChiusuraCtx = createContext(null);

// Distintivo discreto: Ripasso (ripasso e ripasso finale) o Studio.
function Distintivo({ a }) {
  const ripasso = a.tipo === 'ripasso' || a.modalitaEsame;
  const richiamo = a.tipo === 'richiamo';
  return (
    <span className={`inline-flex w-fit items-center rounded-full bordo-sottile bg-superficie px-2 py-0.5 text-[0.7rem] font-semibold ${ripasso ? 'text-azione [border-style:dashed] border-azione' : 'text-testo-2'}`}>
      {richiamo ? 'Richiamo' : ripasso ? 'Ripasso' : 'Studio'}
    </span>
  );
}

// Metadati di una sessione su due righe: orario · durata · stato sulla prima, il badge da solo sotto (niente puntini orfani).
// Il recupero mostra la sua etichetta sulla prima riga e nessun badge.
function MetaSessione({ a }) {
  const recupero = a.tipo === 'recupero';
  return (
    <>
      <span className={`text-dettaglio numeri ${recupero ? 'font-semibold text-recupero' : 'text-testo-3'}`}>
        {orario(a.daMin)}–{orario(a.aMin)}{' · '}{recupero ? `${a.etichetta} · ` : ''}<span className="whitespace-nowrap">{durataSessione(a)}</span>{a.fatto ? ' · fatta' : ''}
      </span>
      {!recupero && <Distintivo a={a} />}
    </>
  );
}

function Riga({ voce, oggi, d, onAvvia, onCambia, onPasto, espansa = true, onApri = null }) {
  const chiudi = useContext(ChiusuraCtx);
  if (voce.adesso) {
    return (
      <li className="my-3 flex items-center gap-3" aria-label={`Adesso, ${orario(voce.daMin)}`}>
        <span className="w-12 shrink-0 text-right text-[0.72rem] font-bold text-azione numeri">{orario(voce.daMin)}</span>
        <span aria-hidden="true" className="relative z-10 h-2 w-3 shrink-0 rounded-full bg-azione" />
        <span aria-hidden="true" className="h-0.5 flex-1 rounded-full bg-azione/60" />
        <span className="text-[0.72rem] font-bold text-azione">Adesso</span>
      </li>
    );
  }
  if (voce.lezione) {
    const l = voce.lezione;
    const evento = ['pausa', 'pasto', 'uscita'].includes(l.tipo);
    const fascia = l.tipo === 'pasto' ? fasciaDi(l.daMin) : null;
    if (fascia) { // il pasto si corregge toccando la riga
      return (
        <li className="flex items-start gap-3">
          <Ora min={l.daMin} attenuata />
          <Nodo tipo="evento" />
          <button type="button" onClick={() => onPasto(fascia)} aria-label={`Cambia ${fascia}: ${orario(l.daMin)}–${orario(l.aMin)}`}
            className="flex min-h-11 min-w-0 flex-1 items-start justify-between gap-2 rounded-riga py-2 pr-2 text-left hover:bg-superficie-2">
            <span className="grid min-w-0">
              <span className="text-[0.92rem] text-testo-2">{l.titolo}</span>
              <span className="text-dettaglio text-testo-3 numeri">fino alle {orario(l.aMin)}{l.previsto ? ' · Abitudine' : ''}</span>
            </span>
            <span className="inline-flex min-h-9 shrink-0 items-center rounded-full bordo-sottile bg-superficie px-3 text-[0.8rem] font-bold text-azione">Cambia</span>
          </button>
        </li>
      );
    }
    return (
      <li className={`flex items-start gap-3 py-2 ${l.stato === 'annullata' ? 'opacity-60' : ''}`}>
        <Ora min={l.daMin} attenuata />
        <Nodo tipo={evento ? 'evento' : 'lezione'} />
        <span className="grid min-w-0">
          <span className={`text-[0.92rem] ${evento ? 'text-testo-2' : 'font-semibold text-testo'} ${l.stato === 'annullata' ? 'line-through' : ''}`}>{l.titolo}</span>
          <span className="text-dettaglio text-testo-3 numeri">fino alle {orario(l.aMin)}{l.previsto ? ' · Abitudine' : ''}{l.stato === 'annullata' ? ' · annullata' : l.luogo ? ` · ${l.luogo}` : ''}</span>
        </span>
      </li>
    );
  }
  const a = voce.studio;
  const richiamo = a.tipo === 'richiamo';
  const ridotto = useReducedMotion();
  const nuovo = nuovoSistema();
  const punti = !nuovo && (
    <span className={`inline-flex shrink-0 items-center gap-1 font-display text-[0.9rem] font-bold numeri ${a.fatto ? 'text-moneta-testo' : 'text-testo-3'}`}
      aria-label={a.fatto ? `Guadagnati ${PUNTI.sessione} MedlyPoints` : `Vale ${PUNTI.sessione} MedlyPoints`}>
      <Moneta size={18} className={a.fatto ? '' : 'opacity-60 grayscale'} />+{PUNTI.sessione}
    </span>
  );
  // Sessioni che non sono la prossima: una riga sola (orario, titolo, stato e ▾ dentro un unico pulsante; ▶ Focus a parte).
  if (!espansa) {
    return (
      <li className="flex items-start gap-3 py-1">
        <Ora min={a.daMin} />
        <Nodo tipo="studio" fatto={a.fatto} />
        <div className={`flex min-w-0 flex-1 items-center gap-1 rounded-riga transition-colors ${a.fatto ? 'bg-tenue hover:bg-superficie-2' : 'bg-superficie-2'}`}>
          <button type="button" onClick={onApri} aria-expanded="false" aria-label={`${a.esame}, ${orario(a.daMin)}: mostra le azioni`}
            className="flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-riga py-1.5 pl-3 pr-1 text-left">
            <span className="grid min-w-0 flex-1 gap-0">
              <span className={`truncate text-[0.95rem] font-bold leading-snug ${a.fatto ? 'text-testo-2' : ''}`}>{a.esame}</span>
              <MetaSessione a={a} />
            </span>
            {a.fatto ? (
              <span aria-hidden="true" className="inline-flex h-9 shrink-0 items-center gap-1 rounded-full border border-grafica/60 bg-superficie/85 px-2.5 text-[0.8rem] font-bold text-grafica shadow-sm">
                <Icona nome="spunta" size={14} />Fatta<Icona nome="freccia" size={14} className="rotate-90" />
              </span>
            ) : onApri && (
              <span aria-hidden="true" className="grid h-9 w-7 shrink-0 place-items-center text-testo-3"><Icona nome="freccia" size={16} className="rotate-90" /></span>
            )}
          </button>
          {punti}
          {!a.fatto && (
            <button type="button" onClick={() => onAvvia(a)} aria-label={`Avvia Focus su ${a.esame}`}
              className="mr-1 grid h-11 w-11 shrink-0 place-items-center rounded-full text-grafica transition-transform active:scale-[0.96]">
              <span className="grid h-10 w-10 place-items-center rounded-full bg-grafica/15 bordo-sottile"><Icona nome="avvia" size={16} /></span>
            </button>
          )}
        </div>
      </li>
    );
  }
  return (
    <li className="flex items-start gap-3 py-1.5">
      <Ora min={a.daMin} />
      <Nodo tipo="studio" fatto={a.fatto} />
      <div className={`grid min-w-0 flex-1 gap-2 rounded-riga p-3 ${a.fatto ? 'bg-tenue' : 'bg-superficie-2'}`}>
        <div className="flex items-start justify-between gap-2">
          <div className="grid min-w-0">
            <span className={`truncate text-[0.98rem] font-bold leading-snug ${a.fatto ? 'text-testo-2' : ''}`}>{a.esame}{richiamo && ` · ${durataSessione(a)}`}</span>
            {richiamo && (
              <span className="order-last mt-1 grid gap-1 text-[0.85rem] text-testo-2">
                {!a.fatto && <span><span className="text-testo-3">Da ripetere: </span>{voce.ripeti ?? a.esame}</span>}
                <span>{SPIEGA_RICHIAMO}</span>
              </span>
            )}
            {voce.argomenti?.length > 0 && !a.fatto && (
              <span className="order-last mt-1 text-[0.85rem] text-testo-2"><span className="text-testo-3">Argomenti: </span>{voce.argomenti.map((x) => x.titolo).join(' · ')}</span>
            )}
            <MetaSessione a={a} />
          </div>
          {/* col nuovo sistema i punti arrivano solo da Focus: la sessione del percorso non mostra nessun valore; prima di T resta quello di sempre */}
          {punti}
          {onApri && (
            <button type="button" onClick={onApri} aria-expanded="true" aria-label={`${a.esame}: riduci`} className="-mr-1 -mt-1 grid h-11 w-11 shrink-0 place-items-center rounded-full text-testo-3 hover:text-azione">
              <Icona nome="freccia" size={16} className="-rotate-90" />
            </button>
          )}
        </div>
        <div className={a.fatto ? 'grid grid-cols-2 gap-2.5' : 'flex flex-wrap gap-2.5'}>
          {!a.fatto && (
            <button type="button" onClick={() => onAvvia(a)} className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-full bg-azione px-4 text-[0.9rem] font-bold text-su-azione transition-transform active:scale-[0.98]" aria-label={`Avvia Focus su ${a.esame}`}>
              <Icona nome="avvia" size={16} />Focus
            </button>
          )}
          <motion.button type="button" whileTap={ridotto ? undefined : { scale: 0.97 }} transition={molle.tocco}
            onClick={() => { const r = cambiaFatto(a.id, d, oggi); if (r?.parziale) chiudi?.({ ...r, testo: `Sessione chiusa: accreditati ${r.accreditati} min reali, ${r.recuperi} min spostati nei recuperi` }); }} aria-pressed={Boolean(a.fatto)}
            aria-label={`${a.fatto ? 'Fatta, annulla' : 'Segna fatta'}: ${a.esame}`}
            className={`inline-flex h-11 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-3.5 text-[0.88rem] font-bold transition-colors ${a.fatto ? 'bg-grafica/15 text-grafica bordo-sottile hover:bg-grafica/25' : 'bg-superficie text-testo-2 bordo-sottile hover:text-azione active:bg-tenue'}`}>
            <Icona nome="spunta" size={16} />{a.fatto ? 'Fatta · Annulla' : 'Segna fatta'}
          </motion.button>
          {!richiamo && <button type="button" onClick={() => onCambia(a)} className="inline-flex h-11 flex-1 items-center justify-center gap-1.5 rounded-full bg-superficie px-3.5 text-[0.88rem] font-bold text-testo-2 bordo-sottile hover:text-azione"
            aria-label={`Cambia materia al posto di ${a.esame}`}>
            <Icona nome="cambia" size={18} />Cambia
          </button>}
        </div>
      </div>
    </li>
  );
}

// Pulsante secondario in fondo al percorso di oggi: lo studio fatto fuori da Focus appartiene alla giornata.
function PulsanteFuoriFocus({ onClick }) {
  const ridotto = useReducedMotion();
  return (
    <motion.button type="button" onClick={onClick} whileTap={ridotto ? undefined : { scale: 0.98 }} transition={molle.tocco}
      className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-grafica/45 bg-superficie-2 px-4 py-2.5 text-[0.95rem] font-medium text-testo hover:border-grafica">
      <Icona nome="piu" size={18} className="text-azione" />Ho studiato fuori da Focus
    </motion.button>
  );
}

function Giornata({ d, oggi, oraMin, onAvvia, onCambia, onPasto, correnteId = null, onAutonomo = null }) {
  const { g } = d;
  const [aperta, setAperta] = useState(null); // sessione toccata dallo studente: si apre accanto alla prossima
  const sessioni = studio(g.daFare);
  const fatti = sessioni.filter((a) => a.fatto).length;
  // argomenti del programma (pagina Esami) divisi tra le sessioni di oggi
  const imp = leggi(CHIAVI.impostazioni, {});
  const liste = Object.fromEntries(g.daFare.map((a) => [a.esameId, argomentiDi(imp, d.chiave, a.esameId)]));
  const restanti = Object.fromEntries(d.esami.map((e) => [e.id, Math.max(0, (e.fabbisognoMin ?? 0) - (e.fattiMin ?? 0))]));
  const perSessione = argomentiPerSessioni(g.daFare, liste, restanti);
  const completa = sessioni.length > 0 && fatti === sessioni.length;
  // il richiamo gira tra gli argomenti già studiati: ne avanza uno a ogni richiamo fatto nei giorni prima
  const storico = storicoRichiami(d.fatti, oggi);
  const ripeti = (a) => (a.tipo === 'richiamo' ? argomentoDelRichiamo(liste[a.esameId], storico[a.esameId]?.giorni.length ?? 0)?.titolo : undefined);
  const voci = [
    ...g.lezioni.map((l) => ({ daMin: l.daMin, lezione: l })),
    ...g.daFare.map((a) => ({ daMin: a.daMin, studio: a, argomenti: perSessione.get(a.id), ripeti: ripeti(a) })),
  ].sort((p, q) => p.daMin - q.daMin);
  // "Adesso" tra le voci, solo dentro la giornata
  if (voci.length && oraMin > voci[0].daMin - 60 && oraMin < Math.max(...voci.map((v) => v.studio?.aMin ?? v.lezione?.aMin ?? 0))) {
    const i = voci.findIndex((v) => v.daMin > oraMin);
    voci.splice(i < 0 ? voci.length : i, 0, { daMin: oraMin, adesso: true });
  }
  return (
    <Scheda aria-labelledby="giornata-titolo" className="grid gap-4">
      <div className="flex items-center justify-between gap-4">
        <div className="grid min-w-0 gap-0.5">
          <h2 id="giornata-titolo" className="whitespace-nowrap text-sezione font-[650]">Il percorso di oggi</h2>
          {sessioni.length > 0 && <span className="whitespace-nowrap text-dettaglio font-semibold text-testo-3 numeri">{fatti} di {sessioni.length} sessioni</span>}
        </div>
        {completa && <Sigillo size={48} className="shrink-0" />}
      </div>
      {voci.length > 0 ? (
        <ol className="relative m-0 grid list-none p-0 before:absolute before:bottom-3 before:left-[4.15rem] before:top-3 before:w-0.5 before:bg-testo-3/35">
          {voci.map((v, i) => {
            const id = v.studio?.id;
            const corrente = id != null && id === correnteId;
            const richiamo = v.studio?.tipo === 'richiamo'; // sempre aperto: la spiegazione si deve vedere
            const espansa = corrente || richiamo || (id != null && id === aperta);
            return <Riga key={id ?? (v.adesso ? 'adesso' : `l${i}`)} voce={v} oggi={oggi} d={d} onAvvia={onAvvia} onCambia={onCambia} onPasto={onPasto}
              espansa={espansa} onApri={id != null && !corrente && !richiamo ? () => setAperta(espansa ? null : id) : null} />;
          })}
        </ol>
      ) : (
        <p className="text-[0.9rem] text-testo-3">Oggi non ci sono lezioni né studio in programma.</p>
      )}
      {onAutonomo && <div className="border-t border-linea pt-3"><PulsanteFuoriFocus onClick={onAutonomo} /></div>}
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
        <div className="grid grid-cols-[minmax(0,1fr)_40px_60px] gap-2 border-b border-linea pb-2 text-[0.72rem] font-semibold text-testo-3">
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
            <span className="text-right font-display text-[1rem] font-semibold numeri">{e.cfu}{dueColonne && <small className="block font-sans text-[0.66rem] font-semibold text-testo-3">CFU</small>}</span>
            <span className="text-right font-display text-[1rem] font-semibold numeri">
              {e.giorniMancanti}<small className="block font-sans text-[0.66rem] font-semibold text-testo-3">{e.giorniMancanti === 1 ? 'giorno' : 'giorni'}</small>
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

function Avvisi({ avvisi }) {
  if (!avvisi.length) return null;
  return avvisi.map((a, i) => (
    <section key={i} className="flex gap-3 rounded-scheda p-4 text-[0.9rem] shadow-scheda bg-superficie" role="status">
      <Icona nome="avviso" size={20} className="mt-0.5 shrink-0 text-recupero" />
      <div className="grid gap-1">
        <h2 className="font-sans text-[0.95rem] font-bold tracking-normal">{a.titolo}</h2>
        <p className="text-testo-2">{a.testo}</p>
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
        {lezioniScaricate ? ', intorno alle tue lezioni.' : '. Le lezioni si scaricano da orari.units.it appena scegli corso e coorte.'}
      </p>
      <div><Pulsante onClick={() => { location.hash = '#esami'; }}>Scegli gli appelli</Pulsante></div>
    </Scheda>
  );
}

export function Oggi({ d, oggi, oraMin, onAvvia, inCorso = false, percorso = null, onCheckin, insieme = null, stanza = null }) {
  const a = prossimaAttivita(d.g, oraMin);
  const [chiusura, setChiusura] = useState(null); // blocco chiuso in parte: messaggio con Annulla
  useEffect(() => {
    if (!chiusura) return undefined;
    const t = setTimeout(() => setChiusura(null), 6000);
    return () => clearTimeout(t);
  }, [chiusura]);
  const nomeEsame = (id) => nomeLeggibile(d.calcolo.esami.find((e) => e.id === id)?.nome ?? id);
  const avvia = (x) => onAvvia({ esameId: x.esameId, argomento: x.etichetta, bloccoId: x.id, nome: nomeEsame(x.esameId), minuti: x.minuti });
  const cambio = useCambiaMateria();
  const [autonomo, setAutonomo] = useState(false);
  const [pasto, setPasto] = useState(null); // fascia del pasto da correggere
  const conGioco = Boolean(percorso?.attivo);
  // Telefono: una colonna in ordine di importanza. Tablet e computer: intestazione e riga check-in a tutta larghezza, a sinistra cosa fare
  // adesso (check-in, prossimo passo, statistiche), a destra il percorso di oggi (non sticky: stanze e amici possono
  // allungarla); gli esami occupano tutta la larghezza sotto.
  const mostraGiornata = d.g.daFare.length > 0 || d.g.lezioni.length > 0;
  return (
    <ChiusuraCtx.Provider value={setChiusura}>
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4 tablet:grid-cols-[minmax(0,11fr)_minmax(0,9fr)] tablet:items-start tablet:gap-5">
      <div className="grid gap-3 tablet:col-span-2"><Testa g={d.g} oraMin={oraMin} /></div>
      {/* tablet e computer: il check-in sta a tutta larghezza sopra le colonne; sul telefono nella prima colonna */}
      {d.conAppelli && <div className="hidden min-w-0 tablet:col-span-2 tablet:block"><RigaCheckin d={d} oggi={oggi} onApri={onCheckin} /></div>}
      <div className="grid min-w-0 content-start gap-4">
        {d.conAppelli && <div className="tablet:hidden"><RigaCheckin d={d} oggi={oggi} onApri={onCheckin} /></div>}
        {!d.conAppelli ? <Vuoto lezioniScaricate={d.lezioniScaricate} /> : a ? <Prossima a={a} esami={d.esami} onAvvia={avvia} inCorso={inCorso} conPunti={conGioco} /> : <SenzaProssima d={d} />}
        {d.conAppelli && <ModalitaEsame d={d} oggi={oggi} />}
        <Arrotondate d={d} oggi={oggi} nomeEsame={nomeEsame} />
        <Avvisi avvisi={d.g.avvisi} />
        {d.conAppelli && <Metriche d={d} percorso={percorso} />}
        {d.conAppelli && <div className="hidden tablet:block"><Libretto esami={d.esami} percorso={percorso} /></div>}
      </div>
      <div className="grid min-w-0 content-start gap-4">
        {mostraGiornata && <Giornata d={d} oggi={oggi} oraMin={oraMin} onAvvia={avvia} onCambia={cambio.apri} onPasto={setPasto} correnteId={a?.id ?? null} onAutonomo={d.conAppelli ? () => setAutonomo(true) : null} />}
        {!mostraGiornata && d.conAppelli && <PulsanteFuoriFocus onClick={() => setAutonomo(true)} />}
        {stanza && <ElencoStanze elenco={stanza.elenco} io={stanza.io} onEntra={stanza.apri} onNuova={stanza.nuova} conNuova={false} />}
        {insieme && <ChiStudia amici={insieme.amici} />}
      </div>
      {d.conAppelli && <div className="tablet:hidden"><Libretto esami={d.esami} percorso={percorso} /></div>}
      {cambio.foglio(d, oggi)}
      <AnimatePresence>{pasto && <FoglioPasto key={pasto} fascia={pasto} imp={d.imp} oggi={oggi} onChiudi={() => setPasto(null)} />}</AnimatePresence>
      <AnimatePresence>{autonomo && <FoglioStudioAutonomo d={d} oggi={oggi} onChiudi={() => setAutonomo(false)} />}</AnimatePresence>
      {chiusura && <ToastChiusura testo={chiusura.testo} onAnnulla={() => { annullaChiusura(chiusura.prima); setChiusura(null); }} />}
    </div>
    </ChiusuraCtx.Provider>
  );
}

// Messaggio trasparente quando un blocco si chiude con meno minuti di quelli previsti; «Annulla» torna com'era.
// Sta sotto l'intestazione: non copre il dock in basso né la pillola di Focus.
function ToastChiusura({ testo, onAnnulla }) {
  return (
    <div role="status" className="fixed inset-x-4 top-[calc(env(safe-area-inset-top)+68px)] z-40 mx-auto flex max-w-md items-center gap-3 rounded-riga border border-[color:var(--bordo-campo)] bg-superficie px-4 py-3 shadow-lg shadow-[0_14px_34px_-14px_rgba(13,36,36,0.35)]">
      <p className="min-w-0 flex-1 text-[0.92rem] text-testo">{testo}</p>
      <button type="button" onClick={onAnnulla} className="inline-flex h-11 shrink-0 items-center rounded-full px-3 font-bold text-azione hover:bg-tenue">Annulla</button>
    </div>
  );
}
