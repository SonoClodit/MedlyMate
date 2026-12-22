// Guscio dell'app: Ospedale, Oggi, Planner, Focus (PRD, note di adozione 6 e 9). Navigazione a hash.
// L'ospedale è la pagina iniziale; se lo studente spegne il gioco dal Profilo, si parte da Oggi.
import { impostaTerreno } from './dati/terreno.js';
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import { nomeLeggibile } from '@core/testi.js';
import { tempi } from '@core/focus.js';
import { schermata, curvaUscita, curvaIos, curvaPagina, pagina, motoAvviso } from '@sistema/movimento.js';
import { useGiornata } from './dati/useGiornata.js';
import { annoDaCoorte, coorteDaAnno } from '@core/annoCorso.js';
import { useFocus } from './dati/useFocus.js';
import { provaAttiva } from './dati/prova.js';
import { oggiLocale, oraLocale, useOrologio } from './dati/tempo.js';
import { usePercorso } from './dati/percorso.js';
import { useEconomia } from './dati/economia.js';
import { FestaPercorso } from './componenti/Percorso.jsx';
import { VOCI, SOLO_GIOCO, Intestazione, DockMobile } from './componenti/Guscio.jsx';
import { Ospedale, useOspedale } from './schermate/Ospedale.jsx';
import { ProfiloGioco } from './componenti/ProfiloGioco.jsx';
import { Foglio } from './componenti/Foglio.jsx';
import { useGiocatore, usaInvito, chiInvita, cacheGiocatore } from './dati/gioco.js';
import { useStudioInsieme } from './dati/insieme.js';
import { useNovita } from './dati/novita.js';
import { PannelloNovita, ToastNovita } from './componenti/Novita.jsx';
import { useStanze, useStanza, useSincroStanza, statoLocale, creaStanza, entraInStanza, esciDaStanza, invitaInStanza, rispondiRichiesta, impostaAccesso, comandaStanza, proponiPausa, finisciTurno, lasciaProposta, scegliAttivitaStanza, dimenticaStanza, riapriTurno } from './dati/stanze.js';
import { AvvisoStanza } from './componenti/Stanze.jsx';
import { FoglioNotifiche, useStatoNotifiche } from './componenti/Notifiche.jsx';

import { StatoRete } from './componenti/StatoRete.jsx';
import { dopoNonOra } from '@core/richiestaNotifiche.js';
import { prossimoFoglio, fogliSospesi, statoIniziale } from '@core/sequenzaPopup.js';
import { useProgrammaNotifiche } from './dati/promemoria.js';
import { utente } from './dati/supabase.js';
import { FoglioInvita } from './componenti/Invita.jsx';
import { codiceDaIndirizzo } from '@core/inviti.js';
import { esitoAmicizia } from '@core/gioco.js';
import { serveProfiloGioco } from '@core/gioco.js';
import { FoglioCheckin } from './componenti/Checkin.jsx';
import { FoglioRiepilogo, riepilogoDaAprire } from './componenti/RiepilogoSettimana.jsx';
import { serveCheckin, modificaGiorno, registraPrimoAvvio, registraRipartenza, suggerisciFineGiornata } from '@core/giorno.js';
import { FINE_MIN } from '@core/occupazioni.js';
import { domandaPasto, passoPasti, cambioDrastico, accettaCambio, rifiutaCambio } from '@core/abitudini.js';
import { FoglioCambioPasti } from './componenti/CambioPasti.jsx';
import { DomandaPasto } from './componenti/DomandaPasto.jsx';
import { CHIAVI, leggi, scrivi } from './dati/archivio.js';
import { Indicatore } from './componenti/Indicatore.jsx';
import { Icona } from './componenti/Icona.jsx';
import { Oggi, prossimaAttivita } from './schermate/Oggi.jsx';
import { AvvioFocus } from './componenti/AvvioFocus.jsx';
import { Pulsante } from './componenti/base.jsx';
import { Caricamento } from './componenti/Caricamento.jsx';
import { Focus } from './schermate/focus/index.jsx';
import { cronometro } from './schermate/focus/parti.jsx';
import { Settimana } from './schermate/Settimana.jsx';
import { FoglioInstalla, PromemoriaInstalla, usaProposta } from './componenti/Installa.jsx';
import { account, entra, esci, ascoltaDispositivo, pulisciDispositivo } from './dati/sincronia.js';
import { aggiornaOrari, orariDaAggiornare } from './dati/orari.js';
import { tokenDaHash } from '@core/account.js';
import { serveConfigurazione } from '@core/sincronia.js';
import { IMPOSTAZIONI_INIZIALI } from '@core/impostazioni.js';

// Schermate caricate a parte: non servono all'apertura. Si scaricano in anticipo quando l'app è ferma, così
// aprirle resta immediato (e il service worker le tiene anche senza rete).
const carica = {
  amici: () => import('./schermate/Amici.jsx'),
  accesso: () => import('./schermate/Accesso.jsx'),
  configurazione: () => import('./schermate/Configurazione.jsx'),
  esami: () => import('./schermate/Esami.jsx'),
  andamento: () => import('./schermate/Andamento.jsx'),
  profilo: () => import('./schermate/Profilo.jsx'),
};
const pigra = (chiave, nome) => lazy(() => carica[chiave]().then((m) => ({ default: m[nome] })));
const Amici = pigra('amici', 'Amici');
const Accesso = pigra('accesso', 'Accesso');
const NuovaPassword = pigra('accesso', 'NuovaPassword');
const Configurazione = pigra('configurazione', 'Configurazione');
const Esami = pigra('esami', 'Esami');
const Andamento = pigra('andamento', 'Andamento');
const Profilo = pigra('profilo', 'Profilo');
// Caricamento di una schermata a parte: blocchi sagomati al posto del vuoto (fermi con "riduci movimento", solo opacità che pulsa piano)
const Attesa = () => (
  <div aria-busy="true" aria-label="Caricamento in corso" role="status" className="grid min-h-[50dvh] content-start gap-4 pt-4">
    {[120, 200, 160].map((h, i) => <div key={i} style={{ height: h }} className="animate-pulse rounded-scheda bg-superficie-2 motion-reduce:animate-none" />)}
  </div>
);
const precarica = () => {
  const vai = () => Object.values(carica).forEach((f) => f().catch(() => {}));
  if ('requestIdleCallback' in window) requestIdleCallback(vai, { timeout: 4000 }); else setTimeout(vai, 2500);
};

// Navigazione (shell senza barra laterale): intestazione con dock a pillola e, su telefono, dock in basso (componenti/Guscio.jsx).
// Gli id restano quelli di sempre (#oggi, #planner = Piano, #ospedale, #amici = Community, #profilo) più #esami; i nomi
// #piano, #mondo, #community e il vecchio #planner-esami sono alias, così nessun link già in uso smette di funzionare.
const ALIAS = { piano: 'planner', mondo: 'ospedale', community: 'amici' };
const TUTTE = [...VOCI.map((v) => v.id), 'focus', 'profilo'];
// #profilo-percorso apre il Profilo su quella sezione; senza hash o con un hash sconosciuto si parte da Oggi
const vistaDa = (hash) => { const h = hash.slice(1); if (h === 'planner-esami') return 'esami'; const g = h.split('-')[0]; const v = ALIAS[g] ?? g; return TUTTE.includes(v) ? v : 'oggi'; };

function useVista() {
  const [vista, setVista] = useState(() => vistaDa(location.hash));
  const mostrata = useRef(vista);
  useEffect(() => {
    // A ogni pagina nuova si riparte dall'alto (tornando da Focus la pagina resta dov'era). Lo scroll si azzera PRIMA
    // di cambiare vista, nello stesso gestore: la pillola del dock non vede mai la pagina scorrere durante il cambio.
    const cambia = () => {
      const nuova = vistaDa(location.hash);
      if (nuova !== 'focus' && nuova !== mostrata.current) { mostrata.current = nuova; window.scrollTo({ top: 0, left: 0, behavior: 'instant' }); }
      setVista(nuova);
    };
    window.addEventListener('hashchange', cambia);
    return () => window.removeEventListener('hashchange', cambia);
  }, []);
  return vista;
}

// Direzione tra le cinque voci del dock (ordine di VOCI): +1 verso destra, -1 verso sinistra, 0 se una delle due
// non è nel dock (Profilo) o è la stessa. Con "riduci movimento" solo dissolvenza.
const indiceDock = (id) => VOCI.findIndex((v) => v.id === id);
const direzione = (da, a) => { const i = indiceDock(da), j = indiceDock(a); return i < 0 || j < 0 || i === j ? 0 : j > i ? 1 : -1; };
const variantiPagina = (ridotto) => ({
  entra: ({ dir, vista }) => (ridotto ? { opacity: 0 } : vista === 'profilo' ? { opacity: 0, y: -8 } : { opacity: 0, x: dir * pagina.scarto }),
  visibile: ({ vista }) => ({ opacity: 1, x: 0, y: 0, transition: { duration: ridotto ? 0.12 : vista === 'profilo' ? pagina.profiloEntra : pagina.entra, ease: curvaPagina } }),
  esce: ({ dir }) => ({ opacity: 0, x: ridotto ? 0 : dir * -pagina.scarto, transition: { duration: ridotto ? 0.08 : pagina.esce, ease: curvaPagina } }),
});

// Passaggio a Focus: un cerchio che si allarga dal tasto Focus (o dalla pillola) fino a coprire lo schermo, e si
// richiude lì uscendo. Con "riduci movimento" solo dissolvenza. Sotto, l'app resta ferma dove era.
function origineFocus() {
  const el = [document.getElementById('tasto-focus'), document.getElementById('tasto-focus-laterale'), document.getElementById('pillola-focus')]
    .find((x) => x && x.getBoundingClientRect().width > 0);
  if (!el) return { px: innerWidth / 2, py: innerHeight };
  const r = el.getBoundingClientRect();
  // sul tasto della barra il centro è il cerchio rialzato
  const cerchio = el.id === 'tasto-focus' ? el.querySelector('span')?.getBoundingClientRect() : null;
  const q = cerchio ?? r;
  return { px: q.left + q.width / 2, py: q.top + q.height / 2 };
}

function PassaggioFocus({ children }) {
  const ridotto = useReducedMotion();
  const [o] = useState(origineFocus);
  useEffect(() => {
    const prima = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    return () => { document.documentElement.style.overflow = prima; };
  }, []);
  // un cerchio vero che si allarga (transform: fluido anche su telefono), poi il contenuto in dissolvenza
  const raggio = Math.hypot(Math.max(o.px, innerWidth - o.px), Math.max(o.py, innerHeight - o.py));
  const curva = [0.65, 0, 0.35, 1];
  if (ridotto) {
    return (
      <motion.div className="fixed inset-0 z-40 overflow-y-auto bg-focus-fondo" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
        {children}
      </motion.div>
    );
  }
  return (
    <motion.div className="fixed inset-0 z-40" initial="chiuso" animate="aperto" exit="chiuso">
      <motion.span aria-hidden="true" className="pointer-events-none absolute rounded-full bg-focus-fondo"
        style={{ left: o.px - raggio, top: o.py - raggio, width: raggio * 2, height: raggio * 2 }}
        variants={{ chiuso: { scale: 0, transition: { duration: 0.55, ease: curva, delay: 0.12 } }, aperto: { scale: 1, transition: { duration: 0.8, ease: curva } } }} />
      <motion.div className="absolute inset-0 overflow-y-auto"
        variants={{ chiuso: { opacity: 0, scale: 0.985, transition: { duration: pagina.focusEsce, ease: curvaPagina } }, aperto: { opacity: 1, scale: 1, transition: { duration: pagina.focusEntra, ease: curvaPagina, delay: 0.5 } } }}>
        {children}
      </motion.div>
    </motion.div>
  );
}

// Una sessione Focus aperta resta raggiungibile da ogni pagina (PRD §3.2).
function PillolaFocus({ sessione, nomeDi }) {
  const ora = useOrologio(1000);
  const ridotto = useReducedMotion();
  const corrente = [...sessione.segmenti].reverse().find((x) => x.tipo === 'studio');
  return (
    <motion.a href="#focus" id="pillola-focus" initial={ridotto ? false : { y: 24, opacity: 0 }} animate={{ y: 0, opacity: 1 }}
      className="vetro bordo-sottile fixed inset-x-3.5 bottom-[calc(max(12px,env(safe-area-inset-bottom))+84px)] z-20 mx-auto flex h-12 max-w-[420px] items-center gap-3 rounded-full pl-4 pr-2 text-testo no-underline shadow-scheda tablet:bottom-6 tablet:left-auto tablet:right-6 tablet:mx-0 tablet:w-[340px]">
      <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${sessione.stato === 'attiva' ? 'bg-grafica' : 'bg-testo-3'}`} />
      <span className="min-w-0 flex-1 truncate text-[0.9rem] font-bold">{nomeDi(corrente.esameId)}{sessione.stato === 'pausa' ? ' · in pausa' : ''}</span>
      <span className="font-display font-semibold numeri">{cronometro(tempi(sessione, ora).studioMs)}</span>
      <span className="grid h-9 w-9 place-items-center rounded-full bg-azione text-su-azione"><Icona nome="freccia" size={16} /></span>
    </motion.a>
  );
}

const NOMI_CORSO = { medicina: 'Medicina e Chirurgia', odontoiatria: 'Odontoiatria e Protesi Dentaria' };
const SCHEDE_PLANNER = [['settimana', 'Settimana'], ['andamento', 'Andamento']];
function Planner({ d, oggi }) {
  // #planner-andamento (o -settimana) apre direttamente quella scheda; se no l'ultima usata
  const daHash = () => { const v = location.hash.slice(1).split('-')[1]; return SCHEDE_PLANNER.some(([k]) => k === v) ? v : null; };
  const [scheda, setScheda] = useState(() => { try { const v = daHash() ?? localStorage.getItem('medlymate.schedaPlanner'); return SCHEDE_PLANNER.some(([k]) => k === v) ? v : 'settimana'; } catch { return 'settimana'; } });
  const ordine = SCHEDE_PLANNER.map(([k]) => k);
  const ridotto = useReducedMotion();
  const memo = useRef({ scheda, dir: 0 });
  if (memo.current.scheda !== scheda) memo.current = { scheda, dir: Math.sign(ordine.indexOf(scheda) - ordine.indexOf(memo.current.scheda)) }; // da che parte arriva il contenuto
  const dir = memo.current.dir;
  const scegli = (v) => { setScheda(v); try { localStorage.setItem('medlymate.schedaPlanner', v); } catch { /* solo per questa visita */ } };
  useEffect(() => {
    const cambia = () => { const v = daHash(); if (v) scegli(v); };
    window.addEventListener('hashchange', cambia);
    return () => window.removeEventListener('hashchange', cambia);
  }, []);
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5">
      <header className="flex flex-wrap items-end justify-between gap-3 pt-2">
        <div className="grid gap-0.5">
          <p className="text-dettaglio font-semibold text-testo-3">{d.imp.anno}° anno · {NOMI_CORSO[d.imp.corso] ?? 'Il tuo corso'}</p>
          <h1 className="text-titolo font-[650]">Piano</h1>
        </div>
        <div role="tablist" aria-label="Sezioni del Piano" className="grid grid-cols-2 gap-1 rounded-full bg-superficie-2 p-1">
          {SCHEDE_PLANNER.map(([v, n]) => (
            <button key={v} type="button" role="tab" id={`tab-${v}`} aria-selected={scheda === v} aria-controls={`pannello-${v}`} onClick={() => scegli(v)}
              className={`relative h-11 rounded-full px-3.5 text-[0.9rem] font-bold transition-colors duration-200 tablet:px-5 ${scheda === v ? 'text-su-azione' : 'text-testo-2'}`}>
              <Indicatore attivo={scheda === v} gruppo="tab-piano" className="bg-azione" /><span className="relative">{n}</span></button>
          ))}
        </div>
      </header>
      <AnimatePresence mode="wait" initial={false} custom={dir}>
        <motion.div key={scheda} role="tabpanel" id={`pannello-${scheda}`} aria-labelledby={`tab-${scheda}`} custom={dir}
          variants={{
            entra: (v) => ({ opacity: 0, x: ridotto ? 0 : v * pagina.schedaScarto }),
            visibile: { opacity: 1, x: 0, transition: { duration: ridotto ? 0.12 : pagina.scheda, ease: curvaPagina } },
            esce: (v) => ({ opacity: 0, x: ridotto ? 0 : v * -pagina.schedaScarto, transition: { duration: ridotto ? 0.08 : pagina.esce, ease: curvaPagina } }),
          }}
          initial="entra" animate="visibile" exit="esce">
          <Suspense fallback={<Attesa />}>
            {scheda === 'settimana' ? <Settimana d={d} oggi={oggi} /> : <Andamento d={d} oggi={oggi} />}
          </Suspense>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

function AppPrincipale({ onEsci }) {
  const vista = useVista();
  // vista 'ospedale' a gioco spento = Oggi
  const ora = useOrologio(60_000);
  const oggi = oggiLocale(new Date(ora));
  const oraMin = oraLocale(new Date(ora));
  const d = useGiornata(oggi);
  // Il passo all'anno nuovo lo fa il caricamento degli orari (dal 1° settembre, con una lezione dell'anno nuovo: src/dati/orari.js).
  // Qui si completano solo coorte e anno mancanti, di chi ha impostazioni vecchie.
  useEffect(() => {
    const salvate = leggi(CHIAVI.impostazioni, {});
    if (!salvate.configurato) return;
    const coorte = salvate.coorte ?? coorteDaAnno(salvate, oggi);
    const anno = salvate.anno ?? annoDaCoorte(coorte, oggi);
    if (anno == null || (coorte === salvate.coorte && anno === salvate.anno)) return;
    scrivi(CHIAVI.impostazioni, { ...salvate, coorte, anno });
  }, [oggi]);
  const ridotto = useReducedMotion();
  const nomeDi = (id) => nomeLeggibile(d.calcolo.esami.find((e) => e.id === id)?.nome ?? id ?? 'Studio');
  const f = useFocus();
  const percorsoBase = usePercorso(d, oggi);
  const cacheG = cacheGiocatore();
  // Punti da Focus: con T nullo (oggi) eco.percorso è il percorso di sempre, identico
  const eco = useEconomia({ percorso: percorsoBase, profilo: cacheG.profilo, attivazione: cacheG.attivazione, corso: d.imp.corso, adesso: ora });
  const percorso = eco.percorso;
  impostaTerreno(eco.attivo);
  const gioco = percorso.attivo;
  // A gioco spento Ospedale e Community non esistono: i vecchi link (#ospedale, #amici, #community) portano a Oggi
  useEffect(() => { if (!gioco && SOLO_GIOCO.includes(vista)) location.replace(`${location.pathname}${location.search}#oggi`); }, [gioco, vista]);
  const ospedale = useOspedale(percorso, { ...eco, corso: d.imp.corso }, ora);
  // Profilo di gioco pubblico (classifica e amici): tenuto allineato a ospedale, punti e livello.
  const giocatore = useGiocatore({ ospedale: ospedale.pubblico ?? ospedale.dati, punti: percorso.punti.totale, livello: percorso.livello.livello, attivo: gioco, indiceStadio: ospedale.focus ? ospedale.stato.indiceStadio : undefined });
  // Chi usava già l'app sceglie una volta nome utente, nome e facciata (si può rimandare).
  // Studiare insieme: la mia presenza in Focus agli amici, chi di loro studia, gli inviti a studiare ricevuti
  const iniziale = (giocatore.profilo?.nome_utente ?? utente()?.email ?? '?').slice(0, 1);
  const insieme = useStudioInsieme({ sessione: f.sessione, attivo: gioco && Boolean(giocatore.profilo), mostra: d.imp.mostraStudio !== false });
  const novita = useNovita({ attivo: true });
  const [novitaAperte, setNovitaAperte] = useState(false);
  const [foglioGioco, setFoglioGioco] = useState(false);
  const [foglioInvita, setFoglioInvita] = useState(false);
  const [avviso, setAvviso] = useState(null); // messaggio breve in basso
  const avvisa = (testo) => { setAvviso(testo); setTimeout(() => setAvviso(null), 4200); };

  // Stanze di studio insieme: chi apre la stanza guida Focus per tutti (app/src/dati/stanze.js, supabase/stanze.sql)
  const conStanze = gioco && Boolean(giocatore.profilo);
  const stanze = useStanze({ attivo: conStanze });
  const idStanza = conStanze ? (stanze.mia?.id ?? statoLocale().id ?? null) : null;
  const st = useStanza(idStanza);
  useEffect(() => { // stanza chiusa o non ci sono più dentro (uscito da un altro dispositivo): si dimentica
    if (idStanza && (st.chiusa || (st.stato && !['host', 'membro'].includes(st.stato.io)))) dimenticaStanza();
  }, [idStanza, st.chiusa, st.stato?.io]);
  const prossima = prossimaAttivita(d.g, oraMin);
  const attivitaPredefinita = prossima ? { esameId: prossima.esameId, argomento: prossima.etichetta, bloccoId: prossima.id } : null;
  const eventoStanza = useSincroStanza({ id: idStanza, stato: st.stato, chiusa: st.chiusa, scartoMs: st.scarto, attivitaPredefinita });
  const [avvisoFocus, setAvvisoFocus] = useState(null);
  useEffect(() => {
    if (!eventoStanza) return;
    const guida = st.stato?.io === 'host';
    const host = st.stato?.membri?.find((m) => m.host)?.nome_utente ?? 'Chi guida';
    const t = {
      avviata: guida ? 'Si parte: la sessione è iniziata per tutti' : `${host} ha avviato la sessione: si studia`,
      pausa: guida ? null : `${host} ha messo in pausa`,
      ripresa: guida ? null : 'Si riprende a studiare',
      finita: guida ? null : `${host} ha chiuso la sessione`,
      staccata: 'Non sei più nella stanza: la sessione continua da sola',
    }[eventoStanza.tipo];
    if (eventoStanza.tipo === 'avviata' && location.hash !== '#focus') location.hash = '#focus';
    if (t) { if (location.hash === '#focus') setAvvisoFocus({ testo: t, quando: eventoStanza.quando }); else avvisa(t); }
  }, [eventoStanza?.quando]); // eslint-disable-line react-hooks/exhaustive-deps
  const apriStanza = async (voce) => {
    try {
      const r = await entraInStanza(voce.id);
      stanze.ricarica();
      if (r === 'entrato') { location.hash = '#focus'; return; }
      avvisa({
        richiesta: `Hai chiesto di entrare${voce.nome_host ? ` a ${voce.nome_host}` : ''}: ti avviso quando ti fa entrare`,
        rifiutata: 'Questa volta non ti ha fatto entrare',
        piena: 'La stanza è piena',
        non_trovata: 'Questa stanza non c’è più',
      }[r] ?? 'Non è andata: riprova tra poco');
    } catch { avvisa('Non riesco a raggiungere la stanza: controlla la connessione'); }
  };
  const nuovaStanza = async (invitati = []) => {
    try {
      if (idStanza && st.stato?.io === 'host') await Promise.all(invitati.map((a) => invitaInStanza(idStanza, a)));
      else await creaStanza({ invitati });
      stanze.ricarica();
      location.hash = '#focus';
    } catch { avvisa('Non riesco ad aprire la stanza: riprova tra poco'); }
  };
  const stanza = conStanze ? {
    id: idStanza, stato: st.stato, scarto: st.scarto, collegato: st.collegato, chiusa: st.chiusa, io: utente()?.id ?? null,
    elenco: stanze.elenco, apri: apriStanza, nuova: () => nuovaStanza(),
    attivita: statoLocale().attivita ?? attivitaPredefinita, scegliAttivita: scegliAttivitaStanza,
    comanda: async (a) => { const v = await comandaStanza(idStanza, a); st.ricarica(); return v; },
    esci: async () => { await esciDaStanza(idStanza).catch(() => {}); dimenticaStanza(); stanze.ricarica(); },
    invita: (u) => invitaInStanza(idStanza, u).finally(st.ricarica),
    rispondi: (u, si) => rispondiRichiesta(idStanza, u, si).finally(st.ricarica),
    accesso: (v) => impostaAccesso(idStanza, v).finally(st.ricarica),
    rientra: () => { riapriTurno(idStanza, Date.now() + st.scarto); finisciTurno(idStanza, false).catch(() => {}).finally(st.ricarica); },
    finisci: () => finisciTurno(idStanza).catch(() => {}).finally(st.ricarica),
    proponi: () => proponiPausa(idStanza).finally(st.ricarica),
    lascia: (u) => lasciaProposta(idStanza, u).finally(st.ricarica),
  } : null;
  // dal link di una notifica (?stanza=…, ?azione=…) o dal service worker con l'app già aperta
  useEffect(() => {
    if (conStanze && STANZA_DA_LINK && !stanzaLinkFatta) { stanzaLinkFatta = true; apriStanza({ id: STANZA_DA_LINK }); }
    const messaggio = (e) => {
      if (e.data?.tipo !== 'apri') return;
      const u = new URL(e.data.url, location.origin);
      const id = u.searchParams.get('stanza');
      if (id) { if (conStanze) apriStanza({ id }); } else if (u.searchParams.get('azione')) apriAzione(u.searchParams.get('azione')); else if (u.hash) location.hash = u.hash;
    };
    navigator.serviceWorker?.addEventListener('message', messaggio);
    return () => navigator.serviceWorker?.removeEventListener('message', messaggio);
  }, [conStanze]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { // l'avviso d'invito resta 30 secondi
    if (!stanze.avviso) return undefined;
    const t = setTimeout(stanze.chiudiAvviso, 30_000);
    return () => clearTimeout(t);
  }, [stanze.avviso?.quando]); // eslint-disable-line react-hooks/exhaustive-deps
  // Invito aperto da un link: con il profilo di gioco si diventa subito amici; senza, prima si sceglie il nome utente.
  const invito = leggi(CHIAVI.invito, null);
  const [chiInvitaNome, setChiInvitaNome] = useState(null);
  useEffect(() => {
    if (!invito || !giocatore.verificato) return;
    let vivo = true;
    chiInvita(invito).then((n) => { if (vivo) setChiInvitaNome(n); }).catch(() => {});
    if (!giocatore.profilo) return () => { vivo = false; };
    usaInvito(invito).then((esito) => {
      if (!vivo) return;
      scrivi(CHIAVI.invito, null);
      chiInvita(invito).then((n) => avvisa(esitoAmicizia(esito, n ?? 'chi ti ha invitato'))).catch(() => avvisa(esitoAmicizia(esito, 'chi ti ha invitato')));
    }).catch(() => { /* senza rete: si riprova alla prossima apertura */ });
    return () => { vivo = false; };
  }, [invito, giocatore.verificato, giocatore.profilo?.nome_utente]); // eslint-disable-line react-hooks/exhaustive-deps
  const chiediGioco = Boolean(d.imp.configurato) && giocatore.verificato && serveProfiloGioco({ gioco, profilo: giocatore.profilo, rimandato: giocatore.rimandato });

  // Aggiungere alla Home: la prima volta (dopo accesso e configurazione) il foglio con le istruzioni si apre
  // da solo, poco dopo l'arrivo in Oggi; poi solo promemoria discreti in Oggi (regole in src/core/installa.js).
  const proposta = usaProposta({ configurato: Boolean(d.imp.configurato), oggi });
  const [foglioHome, setFoglioHome] = useState(null); // null | 'proposta' | 'profilo'
  // Check-in del mattino: si apre da solo la prima volta nel giorno (dopo la configurazione e con un appello),
  // prima delle 22; poi si cambia dal turno.
  const [checkin, setCheckin] = useState(false);
  // Notifiche: si chiedono a ogni apertura finché non sono attive (fuori da Focus, prima del check-in);
  // il programma (buongiorno, ripasso, esame, esito) si carica nel database a ogni cambio del piano.
  const notifiche = useStatoNotifiche();
  // "Non ora": 3 giorni la prima volta, 7 le volte dopo; ricordato solo su questo dispositivo
  const [nonOra, setNonOra] = useState(() => { try { return JSON.parse(localStorage.getItem('medlymate.notificheNonOra')) ?? {}; } catch { return {}; } });
  // "Continua senza notifiche": si va avanti e il foglio non torna più su questo dispositivo
  const [senzaNotifiche, setSenzaNotifiche] = useState(() => { try { return localStorage.getItem('medlymate.senzaNotifiche') === '1'; } catch { return false; } });
  const rinunciaNotifiche = () => { setSenzaNotifiche(true); try { localStorage.setItem('medlymate.senzaNotifiche', '1'); } catch { /* resta per questa apertura */ } };
  const rimandaNotifiche = () => {
    const n = dopoNonOra({ oggi, volte: nonOra.volte ?? 0 });
    setNonOra(n);
    try { localStorage.setItem('medlymate.notificheNonOra', JSON.stringify(n)); } catch { /* resta per questa apertura */ }
  };
  // Primo accesso su questo dispositivo: Home, notifiche, check-in, in quest'ordine e una sola volta
  // (decide src/core/sequenzaPopup.js; lo stato resta solo sul dispositivo).
  const [seq, setSeq] = useState(() => {
    try {
      const primaVersione = localStorage.getItem('medlymate.sequenzaVersione') !== null;
      const salvato = JSON.parse(localStorage.getItem('medlymate.sequenzaPopup')) ?? {};
      const s = statoIniziale({ salvato, primaVersione, configurato: Boolean(d.imp.configurato) });
      localStorage.setItem('medlymate.sequenzaVersione', '1');
      if (s !== salvato) localStorage.setItem('medlymate.sequenzaPopup', JSON.stringify(s));
      return s;
    } catch { return {}; }
  });
  const segnaSequenza = (cambio) => setSeq((prima) => {
    const dopo = { ...prima, ...cambio };
    try { localStorage.setItem('medlymate.sequenzaPopup', JSON.stringify(dopo)); } catch { /* resta per questa apertura */ }
    return dopo;
  });
  const statoSequenza = {
    modalita: proposta.installata ? 'app' : 'browser',
    notificheAttive: notifiche.stato === 'attive',
    notifichePossibili: notifiche.stato === 'da-attivare',
    homeGia: Boolean(seq.home) || proposta.proposta !== 'primo', // già proposta, aggiunta o rifiutata
    notificheGia: Boolean(seq.notifiche) || senzaNotifiche || Boolean(nonOra.volte),
    checkinVisto: seq.checkin ?? null,
    checkinFattoOggi: !serveCheckin(d.imp.perGiorno, oggi),
    giorno: oggi,
  };
  const sequenzaPronta = Boolean(d.imp.configurato) && notifiche.stato !== null;
  const passoSequenza = sequenzaPronta && vista !== 'focus' && !foglioHome && !checkin ? prossimoFoglio(statoSequenza) : null;
  const sospesi = fogliSospesi(statoSequenza);
  // invito da link senza profilo di gioco: il foglio del nome arriva dopo la sequenza del primo accesso
  useEffect(() => {
    if (invito && giocatore.verificato && !giocatore.profilo && !sospesi) setFoglioGioco(true);
  }, [invito, giocatore.verificato, giocatore.profilo?.nome_utente, sospesi]); // eslint-disable-line react-hooks/exhaustive-deps
  const [foglioSequenza, setFoglioSequenza] = useState(null);
  useEffect(() => {
    if (!passoSequenza) { setFoglioSequenza(null); return undefined; }
    const t = setTimeout(() => {
      setFoglioSequenza(passoSequenza);
      if (passoSequenza !== 'checkin') return;
      setCheckin(true); setPropostoIl(oggi); segnaSequenza({ checkin: oggi });
      try { localStorage.setItem('medlymate.checkinProposto', oggi); } catch { /* resta per questa visita */ }
    }, 600);
    return () => clearTimeout(t);
  }, [passoSequenza, oggi]); // eslint-disable-line react-hooks/exhaustive-deps
  useProgrammaNotifiche({ imp: d.imp, chiave: d.chiave, oggi, attivo: Boolean(d.imp.configurato) });
  // si propone una volta al giorno su questo dispositivo: chi lo chiude senza rispondere non lo rivede a ogni pagina
  const [propostoIl, setPropostoIl] = useState(() => { try { return localStorage.getItem('medlymate.checkinProposto'); } catch { return null; } });
  const daChiedere = Boolean(d.imp.configurato) && d.conAppelli && oraMin < 22 * 60 && serveCheckin(d.imp.perGiorno, oggi) && propostoIl !== oggi;
  useEffect(() => {
    if (!daChiedere || vista === 'focus' || foglioHome || passoSequenza || notifiche.stato === null) return undefined;
    const t = setTimeout(() => {
      setCheckin(true); setPropostoIl(oggi);
      try { localStorage.setItem('medlymate.checkinProposto', oggi); } catch { /* resta per questa visita */ }
    }, 600);
    return () => clearTimeout(t);
  }, [daChiedere, vista, foglioHome, oggi, passoSequenza, notifiche.stato]);
  // Estendere la giornata: dopo il check-in di oggi, se avvii di Focus oltre la fine sono ricorrenti (giorno.js). Una volta
  // al giorno su questo dispositivo; "No" la rimanda a domani, "Sì" cambia la fine della giornata.
  const impFine = d.imp;
  const fineAttuale = impFine.giornata?.fineMin ?? FINE_MIN;
  const [fineRifiutata, setFineRifiutata] = useState(() => { try { return localStorage.getItem('medlymate.fineRifiutata'); } catch { return null; } });
  const propostaFine = !sospesi && !checkin && !foglioHome && impFine.perGiorno?.[oggi]?.checkin && fineRifiutata !== oggi && vista !== 'focus'
    ? suggerisciFineGiornata({ avviiTardivi: impFine.avviiTardivi }, { oggi, fineAttuale }) : null;
  const cambiaFine = (fine) => {
    const imp = leggi(CHIAVI.impostazioni, {});
    scrivi(CHIAVI.impostazioni, { ...imp, giornata: { ...(imp.giornata ?? {}), fineMin: fine } });
  };
  const rifiutaFine = () => { try { localStorage.setItem('medlymate.fineRifiutata', oggi); } catch { /* resta per questa visita */ } setFineRifiutata(oggi); };
  // Orario dei pasti: ogni giorno si sposta al massimo di un passo verso quello reale (abitudini.js: passoPasti). Senza domande.
  useEffect(() => {
    const imp = leggi(CHIAVI.impostazioni, {});
    const mobili = passoPasti(imp, oggi);
    if (JSON.stringify(mobili) !== JSON.stringify(imp.pastiMobili ?? {})) scrivi(CHIAVI.impostazioni, { ...imp, pastiMobili: mobili });
  }, [oggi]);
  // Cambio grande di un pasto (es. dalle 12 alle 13 ogni giorno): una domanda dopo il check-in. Chiudendo il foglio, oggi non torna.
  const [pastoVisto, setPastoVisto] = useState(() => { try { return localStorage.getItem('medlymate.cambioPastoVisto'); } catch { return null; } });
  const cambiPasto = !sospesi && !checkin && !foglioHome && impFine.perGiorno?.[oggi]?.checkin && pastoVisto !== oggi && vista !== 'focus'
    ? cambioDrastico(impFine, oggi) : null;
  const fasciaCambio = cambiPasto ? Object.keys(cambiPasto)[0] : null;
  const chiudiCambioPasto = () => { try { localStorage.setItem('medlymate.cambioPastoVisto', oggi); } catch { /* resta per questa visita */ } setPastoVisto(oggi); };
  const aggiornaImpostazioni = (cambia) => { const imp = leggi(CHIAVI.impostazioni, {}); scrivi(CHIAVI.impostazioni, { ...imp, ...cambia(imp) }); };
  // Riepilogo della settimana: una volta, domenica dalle 17 o lunedì e martedì, dopo il check-in e mai in Focus
  const [riepilogo, setRiepilogo] = useState(null); // lunedì della settimana mostrata
  const riepilogoAuto = riepilogoDaAprire({ oggi, oraMin, configurato: Boolean(d.imp.configurato) });
  useEffect(() => {
    if (!riepilogoAuto || sospesi || checkin || daChiedere || foglioHome || foglioGioco || vista === 'focus') return undefined;
    const t = setTimeout(() => setRiepilogo(riepilogoAuto), 1200);
    return () => clearTimeout(t);
  }, [riepilogoAuto, sospesi, checkin, daChiedere, foglioHome, foglioGioco, vista]);
  useEffect(() => {
    const apri = (e) => setRiepilogo(e.detail);
    window.addEventListener('medlymate:riepilogo', apri);
    return () => window.removeEventListener('medlymate:riepilogo', apri);
  }, []);
  useEffect(() => {
    if (!chiediGioco || sospesi || checkin || foglioHome || !['ospedale', 'oggi'].includes(vista)) return undefined;
    const t = setTimeout(() => setFoglioGioco(true), 1500);
    return () => clearTimeout(t);
  }, [chiediGioco, sospesi, checkin, foglioHome, vista]);

  // Cambiando pagina il fuoco passa al contenuto (chi usa tastiera o lettore di schermo riparte dall'inizio della pagina nuova)
  const primaVista = useRef(true);
  useEffect(() => {
    if (primaVista.current) { primaVista.current = false; return; }
    if (vista !== 'focus') document.getElementById('contenuto')?.focus({ preventScroll: true });
  }, [vista]);
  useEffect(() => { document.title = `${[...VOCI, { id: 'focus', nome: 'Focus' }].find((v) => v.id === vista)?.nome ?? 'Profilo'} · MedlyMate`; }, [vista]);

  // Dai link delle notifiche: il buongiorno apre il check-in nel turno, l'esito da segnare apre Esami
  const apriAzione = (a) => {
    if (a === 'checkin') { location.hash = '#oggi'; setCheckin(true); }
    if (a === 'esiti') location.hash = '#esami';
    if (a === 'novita') setNovitaAperte(true);
  };

  // Primo Focus del giorno, da qualunque punto parta (Oggi, Casa di Focus, notifica, stanza): l'ora d'inizio è quella
  // della sessione (non del render). Se la prima sessione ancora da fare era prevista almeno 5 minuti prima, le altre
  // slittano (src/core/giorno.js: registraPrimoAvvio). Mai una domanda allo studente. Una sessione già conclusa oggi
  // (storico o ore Focus) o un primoFocus già scritto lasciano il giorno com'è.
  const idSessione = f.sessione?.id;
  useEffect(() => {
    const s = leggi(CHIAVI.focus, null);
    if (!idSessione || !s || s.id !== idSessione || oggiLocale(new Date(s.inizio)) !== oggi) return;
    const imp = leggi(CHIAVI.impostazioni, {});
    const inizioMin = oraLocale(new Date(s.inizio));
    // ogni avvio riparte il piano di oggi dall'ora reale (registraRipartenza); il ritardo solo al primo del giorno
    let nuovo = modificaGiorno(imp.perGiorno ?? {}, oggi, (g) => registraRipartenza(g, inizioMin));
    if (imp.perGiorno?.[oggi]?.primoFocus == null) {
      const giaAvviato = leggi(CHIAVI.sessioni, []).some((x) => x.data === oggi && x.id !== s.id)
        || Object.entries(leggi(CHIAVI.fatti, {})).some(([k, v]) => v?.data === oggi && k.includes('|focus|') && !k.includes(`|focus|${s.id}|`));
      nuovo = modificaGiorno(nuovo, oggi, (g) => registraPrimoAvvio(g, d.g.daFare, inizioMin, { giaAvviato }));
    }
    // avvio oltre la fine abituale della giornata: si conta per la proposta di estendere la giornata (giorno.js)
    const fineAbituale = imp.giornata?.fineMin ?? FINE_MIN;
    const tardivo = inizioMin > fineAbituale ? { avviiTardivi: { ...(imp.avviiTardivi ?? {}), [oggi]: inizioMin } } : {};
    if (nuovo[oggi] !== imp.perGiorno?.[oggi] || tardivo.avviiTardivi) scrivi(CHIAVI.impostazioni, { ...imp, perGiorno: nuovo, ...tardivo });
  }, [idSessione]); // eslint-disable-line react-hooks/exhaustive-deps

  // Prima di avviare Focus si controlla se serve la domanda "Hai pranzato / cenato?" (mai con una sessione aperta, mai nelle
  // stanze): il pasto va scritto prima dell'avvio, così il ricalcolo del primo avvio lo comprende.
  const [domanda, setDomanda] = useState(null); // { dati: { fascia, daMin, aMin }, avvio }
  const avviaConControllo = (avvio) => {
    if (!f.sessione) {
      const dati = domandaPasto(leggi(CHIAVI.impostazioni, {}), oggi, oraMin);
      if (dati) { setDomanda({ dati, avvio }); return; }
    }
    avvio();
  };

  // "Avvia Focus" da Oggi: la sessione parte subito sul blocco scelto, con il suo tempo come obiettivo.
  const avviaDaOggi = ({ esameId, argomento, bloccoId, minuti }) => {
    avviaConControllo(() => {
      // formato predefinito scelto in Profilo (impostazioni.formatoFocus); senza scelta: il tempo del blocco come obiettivo, o studio libero
      const cicli = { 'cicli-50-10': { studioMin: 50, pausaMin: 10 }, 'cicli-25-5': { studioMin: 25, pausaMin: 5 } }[d.imp.formatoFocus];
      if (!leggi(CHIAVI.focus, null)) f.avvia({ attivita: { esameId, argomento, bloccoId }, ...(cicli ? { modo: 'cicli', ciclo: cicli } : minuti ? { modo: 'programmato', obiettivoMin: minuti } : { modo: 'libero' }) });
      location.hash = '#focus';
    });
  };

  useEffect(() => { precarica(); }, []);
  useEffect(() => {
    if (!AZIONE || azioneFatta || !d.imp.configurato) return;
    azioneFatta = true;
    if (AZIONE === 'checkin' || AZIONE === 'esiti' || AZIONE === 'novita') { apriAzione(AZIONE); return; }
    const a = AZIONE === 'avvia' && !f.sessione ? prossimaAttivita(d.g, oraMin) : null;
    if (a && !a.fatto) avviaDaOggi({ esameId: a.esameId, argomento: a.etichetta, bloccoId: a.id, minuti: a.minuti });
    else location.hash = '#focus';
  }, [d.imp.configurato]); // eslint-disable-line react-hooks/exhaustive-deps

  // Focus si apre sopra l'app: l'app resta sotto, ferma dove era. L'ultima pagina diversa da Focus è quella a cui si torna.
  const inFocus = vista === 'focus';
  const ultima = useRef('oggi');
  if (!inFocus) ultima.current = vista;
  // direzione del cambio pagina (indici del dock): calcolata una volta per pagina mostrata, anche con tocchi rapidi
  const mostrata = ultima.current;
  const passo = useRef({ vista: mostrata, dir: 0 });
  if (passo.current.vista !== mostrata) passo.current = { vista: mostrata, dir: direzione(passo.current.vista, mostrata) };
  const cambio = { dir: passo.current.dir, vista: mostrata };
  const esciDaFocus = () => { location.hash = `#${ultima.current}`; };

  return (
    <AvvioFocus.Provider value={{ avvia: avviaDaOggi, inCorso: Boolean(f.sessione) }}>
    {provaAttiva() && <div role="status" className="pointer-events-none fixed left-1/2 top-0 z-[60] -translate-x-1/2 rounded-b-xl bg-recupero px-3 py-0.5 text-xs font-bold text-white">Modalità prova: nulla va all’account · ?prova=off per uscire</div>}
    <div className="min-h-dvh" aria-hidden={inFocus || undefined} inert={inFocus || undefined}>
      <a href="#contenuto" onClick={(e) => { e.preventDefault(); document.getElementById('contenuto')?.focus(); }}
        className="fixed left-3 top-3 z-50 inline-flex min-h-[44px] -translate-y-24 items-center rounded-full bg-azione px-4 py-2 font-bold text-su-azione focus:translate-y-0">Salta al contenuto</a>
      <Intestazione vista={vista} iniziale={iniziale} gioco={gioco} saldo={gioco ? ospedale.saldo : null} focusAttiva={Boolean(f.sessione)}
        novita={{ nonLette: novita.nonLette.totale, aperta: novitaAperte, onApri: () => { novita.chiudiToast(); setNovitaAperte(true); } }} />
      <DockMobile vista={vista} gioco={gioco} />
      <div className="min-w-0">
        <StatoRete />
        <AnimatePresence mode="wait" initial={false} custom={cambio}>
          <motion.main key={mostrata} id="contenuto" tabIndex={-1} custom={cambio}
            variants={variantiPagina(ridotto)}
            initial="entra" animate="visibile" exit="esce"
            className={`gutter mx-auto w-full pb-[calc(120px+env(safe-area-inset-bottom))] outline-none tablet:pb-16 tablet:pt-6 max-w-[1280px]`}>
            {(inFocus ? ultima.current : vista) === 'amici' && gioco ? (
              <Suspense fallback={<Attesa />}><Amici giocatore={giocatore} percorso={percorso} insieme={insieme} stanza={stanza} onStudia={(id) => nuovaStanza([id])} mostraStudio={d.imp.mostraStudio !== false} onInvita={() => setFoglioInvita(true)} /></Suspense>
            ) : ['ospedale', 'amici'].includes(inFocus ? ultima.current : vista) && gioco ? (
              <Ospedale d={d} oraMin={oraMin} percorso={percorso} eco={{ ...eco, corso: d.imp.corso }} adesso={ora} giocatore={giocatore} insieme={insieme} onInvita={() => setFoglioInvita(true)} />
            ) : ['oggi', 'ospedale'].includes(inFocus ? ultima.current : vista) ? (
              <div className="grid gap-4">
                {proposta.proposta === 'promemoria' && <div className="pt-2"><PromemoriaInstalla oggi={oggi} onApri={() => setFoglioHome('proposta')} /></div>}
                <Oggi d={d} oggi={oggi} oraMin={oraMin} onAvvia={avviaDaOggi} inCorso={Boolean(f.sessione)} percorso={percorso} onCheckin={() => setCheckin(true)} insieme={gioco && giocatore.profilo ? insieme : null} stanza={stanza} />
              </div>
            ) : (inFocus ? ultima.current : vista) === 'esami' ? <Suspense fallback={<Attesa />}><Esami d={d} oggi={oggi} /></Suspense> : (inFocus ? ultima.current : vista) === 'profilo' ? <Suspense fallback={<Attesa />}><Profilo onEsci={onEsci} installata={proposta.installata} onIstruzioniHome={() => setFoglioHome('profilo')} percorso={percorso} oggi={oggi} giocatore={giocatore} /></Suspense> : <Planner d={d} oggi={oggi} />}
          </motion.main>
        </AnimatePresence>
      </div>
      {f.sessione && !inFocus && <PillolaFocus sessione={f.sessione} nomeDi={nomeDi} />}
      {!passoSequenza && !checkin && <FestaPercorso p={percorso} nomeDi={nomeDi} />}
      <AnimatePresence>{riepilogo && !checkin && <FoglioRiepilogo key={riepilogo} dal={riepilogo} d={d} oggi={oggi} gioco={gioco} onChiudi={() => setRiepilogo(null)} />}</AnimatePresence>
      <AnimatePresence>{checkin && !foglioHome && <FoglioCheckin d={d} oggi={oggi} onChiudi={() => setCheckin(false)} />}</AnimatePresence>
      <AnimatePresence>
        {fasciaCambio && (
          <FoglioCambioPasti key={fasciaCambio} fascia={fasciaCambio} cambio={cambiPasto[fasciaCambio]} onChiudi={chiudiCambioPasto}
            onSi={() => aggiornaImpostazioni((imp) => accettaCambio(imp, fasciaCambio, cambiPasto[fasciaCambio], oggi))}
            onAltro={(daMin, durata) => aggiornaImpostazioni((imp) => accettaCambio(imp, fasciaCambio, { daMin, aMin: daMin + durata }, oggi))}
            onNo={() => aggiornaImpostazioni((imp) => rifiutaCambio(imp, fasciaCambio, cambiPasto[fasciaCambio].daMin))} />
        )}
      </AnimatePresence>
      <AnimatePresence>
        {propostaFine && (
          <Foglio titolo="Allungare la giornata?" onChiudi={rifiutaFine}>
            <p className="text-[0.95rem] text-testo-2">Hai iniziato a studiare spesso dopo la fine della tua giornata. Vuoi che il piano arrivi fino alle {Math.floor(propostaFine.fine / 60)}:{String(propostaFine.fine % 60).padStart(2, '0')}?</p>
            <div className="mt-4 flex gap-2">
              <Pulsante onClick={() => { cambiaFine(propostaFine.fine); rifiutaFine(); }}>Sì, allunga</Pulsante>
              <Pulsante variante="secondario" onClick={rifiutaFine}>No</Pulsante>
            </div>
          </Foglio>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {foglioGioco && !checkin && (
          <Foglio titolo="Il tuo ospedale" onChiudi={() => { setFoglioGioco(false); }}>
            <p className="text-[0.95rem] text-testo-2">{invito
              ? `${chiInvitaNome ?? 'Un amico'} ti ha invitato: scegli il tuo nome utente e diventate subito amici.`
              : 'Ora puoi sfidare i tuoi amici e vedere i loro ospedali. Scegli il tuo nome utente, il nome e la facciata del tuo ospedale.'}</p>
            <ProfiloGioco profilo={null} punti={percorso.punti.totale} livello={percorso.livello.livello} testoSalva="Salva" conRimanda onFatto={() => setFoglioGioco(false)} />
          </Foglio>
        )}
      </AnimatePresence>
      <AnimatePresence>{novitaAperte && <PannelloNovita key="novita" n={novita} onChiudi={() => setNovitaAperte(false)} />}</AnimatePresence>
      {!inFocus && !novitaAperte && <ToastNovita voce={novita.toast} onApri={() => { novita.chiudiToast(); setNovitaAperte(true); }} onChiudi={novita.chiudiToast} />}
      <AnimatePresence>{foglioInvita && <FoglioInvita profilo={giocatore.profilo} onChiudi={() => setFoglioInvita(false)} onCreaProfilo={() => { setFoglioInvita(false); setFoglioGioco(true); }} />}</AnimatePresence>
      <AnimatePresence>
        {avviso && (
          <motion.p role="status" {...motoAvviso(ridotto)}
            className="fixed inset-x-4 bottom-[calc(96px+env(safe-area-inset-bottom))] z-40 mx-auto flex max-w-[420px] items-center gap-3 rounded-full bg-superficie px-4 py-3 font-bold shadow-scheda tablet:bottom-8">
            <Icona nome="amici" size={20} className="shrink-0 text-grafica" />{avviso}
          </motion.p>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {passoSequenza === 'notifiche' && foglioSequenza === 'notifiche' && (
          <FoglioNotifiche stato={notifiche.stato}
            onNonOra={() => { rimandaNotifiche(); segnaSequenza({ notifiche: true }); }}
            onSenza={() => { rinunciaNotifiche(); segnaSequenza({ notifiche: true }); }}
            onAttivate={(pronto) => { segnaSequenza({ notifiche: true }); notifiche.segnaAttive(); pronto?.then((f) => { if (!f.ok) notifiche.rileggi(); }); }} />
        )}
      </AnimatePresence>
      <AnimatePresence>
        {passoSequenza === 'home' && foglioSequenza === 'home' && <FoglioInstalla key="sequenza" oggi={oggi} perNotifiche onChiudi={() => segnaSequenza({ home: true })} />}
      </AnimatePresence>
      <AnimatePresence>{foglioHome && <FoglioInstalla oggi={oggi} conScelte={foglioHome === 'proposta'} onChiudi={() => setFoglioHome(null)} />}</AnimatePresence>
    </div>
    <AvvisoStanza avviso={stanze.avviso} onEntra={() => { const v = stanze.avviso.voce; stanze.chiudiAvviso(); apriStanza(v); }} onChiudi={stanze.chiudiAvviso} />
    <AnimatePresence>
      {inFocus && <PassaggioFocus key="focus"><Focus f={{ ...f, avvia: (x) => avviaConControllo(() => f.avvia(x)) }} d={d} nomeDi={nomeDi} onEsci={esciDaFocus} insieme={gioco && giocatore.profilo ? insieme : null} stanza={stanza} avvisoEsterno={avvisoFocus} /></PassaggioFocus>}
    </AnimatePresence>
    <AnimatePresence>
      {domanda && <DomandaPasto key={domanda.dati.fascia} domanda={domanda.dati} oggi={oggi} onFine={() => { const { avvio } = domanda; setDomanda(null); avvio(); }} />}
    </AnimatePresence>
    </AvvioFocus.Provider>
  );
}

// Fasi dell'app: caricamento → accesso | nuova password | configurazione | app.
// Link d'invito (?invito=codice): si tiene sul dispositivo finché non si può usare (dopo accesso e nome utente)
// e si toglie dall'indirizzo, così non resta nella cronologia né si condivide per sbaglio.
(() => {
  const c = codiceDaIndirizzo(location.search);
  if (!c) return;
  scrivi(CHIAVI.invito, c);
  const q = new URLSearchParams(location.search); q.delete('invito');
  history.replaceState(null, '', `${location.pathname}${q.toString() ? `?${q}` : ''}${location.hash}`);
})();

// Scorciatoia (Siri, Comandi rapidi, tenendo premuta l'icona su Android): ?azione=avvia avvia la prossima sessione
// in Focus, ?azione=focus apre Focus. Si legge una volta e si toglie dall'indirizzo.
const AZIONE = (() => {
  const q = new URLSearchParams(location.search);
  const a = q.get('azione');
  if (!a) return null;
  q.delete('azione');
  history.replaceState(null, '', `${location.pathname}${q.toString() ? `?${q}` : ''}${location.hash}`);
  return ['avvia', 'focus', 'checkin', 'esiti', 'novita'].includes(a) ? a : null;
})();
let azioneFatta = false;

// Notifica di una stanza di studio insieme (?stanza=id): si entra appena il profilo di gioco è pronto
const STANZA_DA_LINK = (() => {
  const q = new URLSearchParams(location.search);
  const id = q.get('stanza');
  if (!id) return null;
  q.delete('stanza');
  history.replaceState(null, '', `${location.pathname}${q.toString() ? `?${q}` : ''}${location.hash}`);
  return /^[0-9a-f-]{36}$/.test(id) ? id : null;
})();
let stanzaLinkFatta = false;

export default function App() {
  return <Fasi />;
}

function Fasi() {
  const [fase, setFase] = useState('caricamento');
  const [esitoAccesso, setEsitoAccesso] = useState(null);

  const dopoAccesso = async () => {
    setFase('caricamento');
    const r = await entra();
    if (!r.ok) { setEsitoAccesso({ errore: r.errore }); setFase('accesso'); return; }
    const imp = { ...IMPOSTAZIONI_INIZIALI, ...leggi(CHIAVI.impostazioni, {}) };
    setFase(serveConfigurazione(imp) ? 'configurazione' : 'app');
    if (orariDaAggiornare()) aggiornaOrari({ silenzioso: true });
  };

  // Avvio: link dalle email di Supabase (#access_token=…), sessione salvata, oppure accesso.
  useEffect(() => {
    const avvia = async () => {
      const daLink = tokenDaHash(location.hash);
      if (daLink) {
        history.replaceState(null, '', `${location.pathname}${location.search}`);
        if (daLink.errore) { setEsitoAccesso({ errore: daLink.errore }); setFase('accesso'); return; }
        try { await account.sessioneDaLink(daLink); } catch (e) { setEsitoAccesso({ errore: e.message }); setFase('accesso'); return; }
        if (daLink.type === 'recovery') { setFase('nuova-password'); return; }
      }
      if (!account.utente()) { setFase('accesso'); return; }
      await dopoAccesso();
    };
    avvia();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Con l'app aperta: sincronizzazione continua con l'account (src/dati/sincronia.js) e orari ogni 6 ore.
  useEffect(() => {
    if (fase !== 'app') return undefined;
    const smetti = ascoltaDispositivo();
    const visibile = () => { if (document.visibilityState === 'visible' && orariDaAggiornare()) aggiornaOrari({ silenzioso: true }); };
    document.addEventListener('visibilitychange', visibile);
    return () => { smetti(); document.removeEventListener('visibilitychange', visibile); };
  }, [fase]);

  const onEsci = async (eliminato = false, forza = false) => {
    if (!eliminato) {
      const r = await esci({ forza });
      if (r && !r.ok) return r; // modifiche non ancora salvate: si resta dentro e il Profilo lo spiega
    }
    setEsitoAccesso({ ok: eliminato ? 'Account eliminato, con tutti i tuoi dati' : 'Sei uscito. I tuoi dati restano nel tuo account' });
    history.replaceState(null, '', `${location.pathname}${location.search}`);
    setFase('accesso');
    setTimeout(pulisciDispositivo, 0); // di nuovo, a pagine chiuse
  };

  if (fase === 'caricamento') {
    return (
      <Caricamento />
    );
  }
  const caricando = <Caricamento />;
  if (fase === 'accesso') return <Suspense fallback={caricando}><Accesso esitoIniziale={esitoAccesso} onEntrato={() => { setEsitoAccesso(null); dopoAccesso(); }} /></Suspense>;
  if (fase === 'nuova-password') return <Suspense fallback={caricando}><NuovaPassword onFatto={() => dopoAccesso()} /></Suspense>;
  if (fase === 'configurazione') return <Suspense fallback={caricando}><Configurazione onFinita={() => { location.hash = '#oggi'; setFase('app'); }} /></Suspense>;
  return <AppPrincipale onEsci={onEsci} />;
}
