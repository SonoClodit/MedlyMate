// Classifica e amici (base, da sviluppare insieme): classifica degli amici e di tutti (solo chi lo sceglie),
// richieste per nome utente, amici, ospedale di un amico in 3D, segnalazione di un nome.
// Dati da src/dati/gioco.js; gli altri vedono solo dati di gioco, mai lo studio (supabase/gioco.sql).
import { terrenoAttivo } from '../dati/terreno.js';
import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { curvaUscita, molle } from '@sistema/movimento.js';
import { esitoAmicizia, statoDaProfilo } from '@core/gioco.js';
import { STADI } from '@core/ospedale.js';
import { moderaNome } from '@core/moderazione.js';
import { statoAmico } from '@core/insieme.js';
import { scrivi as scriviDato, leggi as leggiDato, CHIAVI } from '../dati/archivio.js';
import { ChiStudia, InterruttoreNotifiche } from '../componenti/Insieme.jsx';
import { ElencoStanze } from '../componenti/Stanze.jsx';
import { ascolta } from '../dati/tempoReale.js';
import { utente } from '../dati/supabase.js';
import { chiediAmicizia, classifica, classificaSettimana, leMieAmicizie, mieiInvitati, profiloDi, rispondiAmicizia, segnala, togliAmicizia } from '../dati/gioco.js';
import { traguardiSociali } from '@core/inviti.js';
import { Pulsante } from '../componenti/base.jsx';
import { Campo, Segmenti } from '../componenti/moduli.jsx';
import { Foglio } from '../componenti/Foglio.jsx';
import { Icona } from '../componenti/Icona.jsx';
import { useAvviso } from '../componenti/Avviso.jsx';
import { Moneta } from '../componenti/Moneta.jsx';
import { ProfiloGioco } from '../componenti/ProfiloGioco.jsx';
import { Interruttore } from '../componenti/Interruttore.jsx';

const Ospedale3D = lazy(() => import('../ospedale3d/Ospedale3D.jsx'));
const SCHEDA = 'grid gap-4 rounded-scheda bg-superficie p-4 shadow-scheda tablet:p-5';

function useCarica(fn, deps) {
  const [stato, setStato] = useState({ dati: null, errore: null, inCorso: true });
  const carica = useCallback(() => {
    setStato((s) => ({ ...s, inCorso: true }));
    fn().then((dati) => setStato({ dati, errore: null, inCorso: false }))
      .catch((e) => setStato((s) => ({ ...s, errore: e?.message ?? 'Non riesco a caricare', inCorso: false })));
  }, deps); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { carica(); }, [carica]);
  return { ...stato, carica };
}

// Le righe entrano una dopo l'altra quando arrivano i dati (ferme con "riduci movimento")
function Riga({ i, className, children, as = 'li' }) {
  const ridotto = useReducedMotion();
  const M = as === 'div' ? motion.div : motion.li;
  return (
    <M className={className} initial={ridotto ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: curvaUscita, delay: Math.min(i, 5) * 0.03 }}>
      {children}
    </M>
  );
}
// Segnaposto della stessa altezza delle righe, mentre si caricano: la pagina non salta
function Segnaposto({ quante = 3, alta = 64 }) {
  return (
    <div className="grid gap-1.5" aria-hidden="true">
      {Array.from({ length: quante }, (_, i) => (
        <div key={i} className="flex items-center gap-3 rounded-riga bg-superficie-2 px-3" style={{ height: alta, opacity: 1 - i * 0.22 }}>
          <span className="h-11 w-11 rounded-full bg-traccia" />
          <span className="grid flex-1 gap-1.5"><span className="h-3 w-2/5 rounded-full bg-traccia" /><span className="h-2.5 w-3/5 rounded-full bg-traccia" /></span>
        </div>
      ))}
    </div>
  );
}

function Iniziale({ nome, io = false }) {
  return (
    <span aria-hidden="true" className={`grid h-11 w-11 shrink-0 place-items-center rounded-full font-display text-[1.05rem] font-bold uppercase ${io ? 'bg-azione text-su-azione' : 'bg-tenue text-azione'}`}>
      {(nome ?? '?').slice(0, 1)}
    </span>
  );
}

function Classifica({ amiciIds, onVedi, onSegnala, versione }) {
  const [chi, setChi] = useState('amici');
  const [quando, setQuando] = useState('settimana'); // la classifica della settimana riparte ogni lunedì
  const c = useCarica(() => (quando === 'settimana' ? classificaSettimana(chi) : classifica(chi)), [chi, quando, versione]);
  const righe = c.dati ?? [];
  return (
    <section aria-labelledby="titolo-classifica" className={SCHEDA}>
      <h2 id="titolo-classifica" className="text-sezione font-[650]">Classifica</h2>
      {/* i due filtri stanno sulla stessa riga già da telefono: la classifica resta in vista */}
      <div className="grid grid-cols-2 gap-2 tablet:gap-3">
        <Segmenti etichetta="Chi vedi" valore={chi} onCambia={setChi} opzioni={[{ valore: 'amici', testo: 'Amici' }, { valore: 'tutti', testo: 'Tutti' }]} />
        <Segmenti etichetta="Punti" valore={quando} onCambia={setQuando} opzioni={[{ valore: 'settimana', testo: 'Settimana' }, { valore: 'sempre', testo: 'Sempre' }]} />
      </div>
      {quando === 'settimana' && <p className="-mt-1 text-dettaglio text-testo-3">Punti di studio da lunedì: ogni settimana si riparte da zero.</p>}
      {c.errore && <p role="alert" className="text-[0.92rem] font-semibold text-recupero">{c.errore}</p>}
      {!c.errore && !c.inCorso && righe.length <= 1 && (
        <p className="text-[0.92rem] text-testo-2">{chi === 'amici' ? 'Per ora ci sei solo tu. Aggiungi un amico con il suo nome utente.' : 'Per ora nessun altro ha scelto di comparire nella classifica di tutti.'}</p>
      )}
      {c.inCorso && !c.dati && <Segnaposto quante={3} />}
      <ol className="grid gap-1.5" aria-busy={c.inCorso || undefined}>
        {righe.map((r, i) => {
          const amico = amiciIds.has(r.user_id);
          const nascosto = r.nome_utente === null;
          return (
            <Riga key={`${chi}-${quando}-${r.user_id}`} i={i} className={`flex min-h-[64px] items-center gap-3 rounded-riga px-3 py-2 ${r.sono_io ? 'bg-tenue' : 'bg-superficie-2'}`}>
              <span className="w-7 shrink-0 text-center font-display text-[1.05rem] font-bold text-testo-3 numeri">{i + 1}</span>
              <Iniziale nome={r.nome_utente} io={r.sono_io} />
              <span className="grid min-w-0 flex-1">
                <span className="truncate font-bold">{nascosto ? 'Nome in revisione' : r.nome_utente}{r.sono_io && <span className="font-semibold text-testo-3"> · tu</span>}</span>
                <span className="truncate text-dettaglio text-testo-3">{nascosto ? 'Segnalato da più persone' : r.nome_ospedale}</span>
              </span>
              <span className="grid shrink-0 justify-items-end">
                <span className="inline-flex items-center gap-1 font-display font-bold text-moneta-testo numeri" aria-label={`${r.punti} MedlyPoints`}><Moneta size={18} />{r.punti.toLocaleString('it-IT')}</span>
                <span className="text-dettaglio font-semibold text-testo-2 numeri">livello {r.livello}</span>
              </span>
              {!r.sono_io && (amico
                ? <button type="button" onClick={() => onVedi(r.user_id)} className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-superficie text-azione bordo-sottile transition-colors hover:bg-tenue active:bg-tenue" aria-label={`Vedi l’ospedale di ${r.nome_utente ?? 'questo amico'}`}><Icona nome="ospedale" size={20} /></button>
                : !nascosto && <button type="button" onClick={() => onSegnala(r)} className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-superficie text-testo-3 bordo-sottile transition-colors hover:bg-tenue active:bg-tenue" aria-label={`Segnala il nome di ${r.nome_utente}`}><Icona nome="segnala" size={18} /></button>)}
            </Riga>
          );
        })}
      </ol>
    </section>
  );
}

function AggiungiAmico({ onFatto }) {
  const [nome, setNome] = useState('');
  const [esito, setEsito] = useState(null);
  const [inCorso, setInCorso] = useState(false);
  const invia = async () => {
    const m = moderaNome(nome, 'utente');
    const chiaro = m.ok ? m.nome : nome.trim().toLowerCase();
    if (!chiaro) return;
    setInCorso(true);
    try {
      const codice = await chiediAmicizia(chiaro);
      setEsito({ testo: esitoAmicizia(codice, chiaro), ok: ['inviata', 'accettata'].includes(codice) });
      if (['inviata', 'accettata'].includes(codice)) { setNome(''); onFatto(); }
    } catch (e) {
      setEsito({ testo: e?.message ?? esitoAmicizia('', chiaro), ok: false });
    }
    setInCorso(false);
  };
  return (
    <form className="grid gap-2" onSubmit={(e) => { e.preventDefault(); invia(); }}>
      <div className="grid grid-cols-[1fr_auto] items-end gap-2">
        <Campo etichetta="Aggiungi un amico" placeholder="Il suo nome utente" value={nome} onChange={(e) => setNome(e.target.value)} autoCapitalize="none" autoCorrect="off" spellCheck={false} maxLength={20} />
        <Pulsante type="submit" disabled={inCorso || !nome.trim()}>Chiedi</Pulsante>
      </div>
      <p role="status" aria-live="polite" className={`text-dettaglio ${esito ? (esito.ok ? 'font-semibold text-grafica' : 'font-semibold text-recupero') : 'text-testo-3'}`}>
        {esito?.testo ?? 'Chiedi all’amico il suo nome utente: lo trova in Community.'}
      </p>
    </form>
  );
}

// Pulsante "Invita a studiare": apre la mia stanza (o usa quella che guido già) e invita l'amico; poi si va nella sala d'attesa
function StudiaCon({ amico, nome, onStudia }) {
  const [invio, setInvio] = useState(false);
  if (!onStudia) return null;
  return (
    <Pulsante variante="secondario" disabled={invio} onClick={() => { setInvio(true); Promise.resolve(onStudia(amico)).finally(() => setInvio(false)); }}
      className="!h-11 shrink-0 !px-3.5" aria-label={`Invita ${nome} nella tua stanza a studiare insieme`}>
      <Icona nome="stanza" size={16} />Invita a studiare
    </Pulsante>
  );
}

function Amicizie({ a, onVedi, onCambia, presenze = [], onStudia }) {
  const presenzaDi = new Map(presenze.map((x) => [x.user_id, statoAmico(x)]));
  const righe = a.dati ?? [];
  const ricevute = righe.filter((r) => r.stato === 'attesa' && r.verso === 'ricevuta');
  const inviate = righe.filter((r) => r.stato === 'attesa' && r.verso === 'inviata');
  const amici = righe.filter((r) => r.stato === 'accettata');
  const mostra = useAvviso();
  const azione = (p, testo) => p.then(() => { mostra(testo); onCambia(); }).catch(() => { mostra('Non è andata: riprova', 'errore'); onCambia(); });
  return (
    <section aria-labelledby="titolo-amici" className={SCHEDA}>
      <h2 id="titolo-amici" className="text-sezione font-[650]">Amici</h2>
      <AggiungiAmico onFatto={onCambia} />
      {a.errore && <p role="alert" className="text-[0.92rem] font-semibold text-recupero">{a.errore}</p>}
      {ricevute.length > 0 && (
        <div className="grid gap-1.5">
          <h3 className="text-[0.95rem] font-bold">Ti hanno chiesto l’amicizia</h3>
          {ricevute.map((r) => (
            <div key={r.user_id} className="grid gap-2 rounded-riga bg-superficie-2 p-3 tablet:flex tablet:items-center">
              <span className="flex min-w-0 flex-1 items-center gap-3"><Iniziale nome={r.nome_utente} /><span className="truncate font-bold">{r.nome_utente ?? 'Nome in revisione'}</span></span>
              <span className="grid grid-cols-2 gap-2">
                <Pulsante variante="secondario" onClick={() => azione(rispondiAmicizia(r.user_id, false), 'Richiesta rifiutata')}>Rifiuta</Pulsante>
                <Pulsante onClick={() => azione(rispondiAmicizia(r.user_id, true), 'Amicizia accettata')}>Accetta</Pulsante>
              </span>
            </div>
          ))}
        </div>
      )}
      {amici.length > 0 && (
        <ul className="grid gap-1.5" aria-label="I tuoi amici">
          {amici.map((r, i) => (
            <Riga key={r.user_id} i={i} className="flex min-h-[60px] items-center gap-3 rounded-riga bg-superficie-2 px-3 py-2">
              <span className="relative shrink-0">
                <Iniziale nome={r.nome_utente} />
                {presenzaDi.get(r.user_id) && <span aria-hidden="true" className={`absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 rounded-full shadow-[0_0_0_2px_var(--superficie-2)] ${presenzaDi.get(r.user_id).inPausa ? 'bg-testo-3' : 'bg-[#36D995]'}`} />}
              </span>
              <button type="button" onClick={() => onVedi(r.user_id)} className="grid min-h-11 min-w-0 flex-1 text-left" aria-label={`Vedi l’ospedale di ${r.nome_utente ?? 'questo amico'}`}>
                <span className="truncate font-bold">{r.nome_utente ?? 'Nome in revisione'}</span>
                <span className="text-dettaglio leading-snug text-testo-3">{presenzaDi.get(r.user_id)?.testo ?? 'Tocca per vedere il suo ospedale'}</span>
              </button>
              {r.nome_utente && <StudiaCon amico={r.user_id} nome={r.nome_utente} onStudia={onStudia} />}
            </Riga>
          ))}
        </ul>
      )}
      {a.inCorso && !a.dati && <Segnaposto quante={2} alta={60} />}
      {!a.inCorso && !a.errore && amici.length === 0 && ricevute.length === 0 && <p className="text-[0.92rem] text-testo-2">Ancora nessun amico. Quando qualcuno accetta, vedi il suo ospedale e chi studia di più.</p>}
      {inviate.length > 0 && (
        <div className="grid gap-1.5">
          <h3 className="text-[0.95rem] font-bold">In attesa di risposta</h3>
          {inviate.map((r) => (
            <div key={r.user_id} className="flex min-h-[56px] items-center gap-3 rounded-riga bg-superficie-2 px-3 py-1.5">
              <span className="min-w-0 flex-1 truncate font-semibold text-testo-2">{r.nome_utente ?? 'Nome in revisione'}</span>
              <Pulsante variante="testo" onClick={() => azione(togliAmicizia(r.user_id))}>Annulla</Pulsante>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

function OspedaleAmico({ id, onChiudi, onTolto }) {
  const p = useCarica(() => profiloDi(id), [id]);
  const [togliere, setTogliere] = useState(false);
  const [segnalato, setSegnalato] = useState(false);
  const stato = p.dati ? statoDaProfilo(p.dati, { terreno: terrenoAttivo() }) : null;
  return (
    <Foglio titolo={p.dati ? `L’ospedale di ${p.dati.nome_utente}` : 'Ospedale'} onChiudi={onChiudi}>
      {p.errore && <p role="alert" className="font-semibold text-recupero">{p.errore}</p>}
      {!p.inCorso && !p.dati && !p.errore && <p className="text-testo-2">Questo ospedale non è visibile: forse non siete più amici.</p>}
      {stato && (
        <>
          <div className="relative isolate h-[min(46dvh,340px)] overflow-hidden rounded-riga bg-scena-fondo text-luce">
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(120%_80%_at_50%_0%,var(--scena-alto)_0%,var(--scena-fondo)_65%)]" />
            <Suspense fallback={null}><Ospedale3D stato={stato} etichetta={`${stato.nome}: ${STADI[stato.indiceStadio].nome.toLowerCase()} con ${stato.reparti.length} reparti`} /></Suspense>
          </div>
          <div className="grid gap-1">
            <p className="font-display text-[1.3rem] font-bold leading-tight">{stato.nome}</p>
            <p className="text-dettaglio font-semibold text-testo-2 numeri">{STADI[stato.indiceStadio].nome} · {stato.reparti.length} {stato.reparti.length === 1 ? 'reparto' : 'reparti'} · livello {p.dati.livello} · {p.dati.punti.toLocaleString('it-IT')} MedlyPoints</p>
          </div>
          <div className="flex flex-wrap gap-2 border-t border-linea pt-3">
            {!togliere
              ? <Pulsante variante="testo" onClick={() => setTogliere(true)}>Togli dagli amici</Pulsante>
              : <Pulsante variante="secondario" onClick={() => togliAmicizia(id).finally(onTolto)}>Sì, togli {p.dati.nome_utente}</Pulsante>}
            <Pulsante variante="testo" disabled={segnalato} onClick={() => segnala(id, 'ospedale').then(() => setSegnalato(true)).catch(() => {})}>
              <Icona nome="segnala" size={16} />{segnalato ? 'Segnalato, grazie' : 'Segnala il nome dell’ospedale'}
            </Pulsante>
          </div>
        </>
      )}
    </Foglio>
  );
}

function SegnalaNome({ riga, onChiudi }) {
  const [fatto, setFatto] = useState(false);
  const [errore, setErrore] = useState(null);
  const invia = (motivo) => segnala(riga.user_id, motivo).then(() => setFatto(true)).catch((e) => setErrore(e?.message ?? 'Non è andata: riprova'));
  return (
    <Foglio titolo="Segnala un nome" onChiudi={onChiudi}>
      {fatto ? (
        <>
          <p className="text-testo-2">Grazie. Se più persone lo segnalano, il nome viene nascosto finché non lo cambia.</p>
          <Pulsante onClick={onChiudi}>Chiudi</Pulsante>
        </>
      ) : (
        <>
          <p className="text-testo-2">Cosa non va in <b>{riga.nome_utente}</b> · {riga.nome_ospedale}?</p>
          {errore && <p role="alert" className="font-semibold text-recupero">{errore}</p>}
          <div className="grid gap-2">
            <Pulsante variante="secondario" onClick={() => invia('nome')}>Il nome utente è offensivo</Pulsante>
            <Pulsante variante="secondario" onClick={() => invia('ospedale')}>Il nome dell’ospedale è offensivo</Pulsante>
          </div>
        </>
      )}
    </Foglio>
  );
}

// giocatore = cache del mio profilo (src/dati/gioco.js), percorso per punti e livello.
function TraguardiAmici({ amici, invitati }) {
  const t = traguardiSociali({ amici, invitati });
  return (
    <section aria-labelledby="titolo-traguardi-amici" className={SCHEDA}>
      <h2 id="titolo-traguardi-amici" className="text-sezione font-[650]">Traguardi da amico</h2>
      <ul className="m-0 grid list-none gap-2 p-0 tablet:grid-cols-3 desktop:grid-cols-1">
        {t.map((x) => (
          <li key={x.id} className={`flex items-start gap-3 rounded-riga p-3 ${x.ottenuto ? 'bg-tenue' : 'bordo-sottile'}`}>
            <span aria-hidden="true" className={`grid h-9 w-9 shrink-0 place-items-center rounded-full ${x.ottenuto ? 'bg-moneta text-[#3A2600]' : 'bordo-sottile text-testo-3'}`}>
              <Icona nome={x.ottenuto ? 'spunta' : 'amici'} size={18} />
            </span>
            <span className="grid min-w-0">
              <span className="font-bold">{x.titolo}</span>
              <span className="text-dettaglio text-testo-3">{x.ottenuto ? 'Ottenuto' : x.descrizione}</span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

// Testata: il titolo della pagina sta da solo, sopra; sotto una fascia scura con chi sei (avatar, nome utente, ospedale e
// "Modifica", che riguarda solo l'identità), la posizione della settimana, i tre numeri della community e l'invito.
function Testata({ p, settimana, caricando = false, onInvita, onModifica, numeri = [], numeriInLettura = false, inStudio = 0 }) {
  const ridotto = useReducedMotion();
  const io = settimana?.findIndex((r) => r.sono_io) ?? -1;
  // Mentre carica la frase resta vuota (con lo spazio riservato): niente testo che cambia dopo.
  const frase = !p ? 'Scegli il tuo nome utente: poi inviti gli amici, vedete i vostri ospedali e chi studia di più.'
    : caricando || (settimana && io < 0) ? null
    : !settimana ? 'Guarda come va la settimana con i tuoi amici.'
    : settimana.length <= 1 ? 'Ancora nessun amico: invitane uno e confrontate la settimana.'
    : `Settimana: ${io + 1}° su ${settimana.length} tra te e i tuoi amici · ${settimana[io]?.punti ?? 0} punti`;
  return (
    <header className="grid gap-3">
      <h1 className="pt-1 text-titolo font-[650] leading-tight">Community</h1>
      <motion.div initial={ridotto ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, ease: curvaUscita }}
        className="relative isolate grid gap-2.5 overflow-hidden rounded-scheda bg-scena-fondo p-4 text-luce shadow-scheda tablet:p-5">
        {p && (
          <div className="flex items-center gap-3">
            <span aria-hidden="true" className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#36D995] font-display text-[1.15rem] font-bold uppercase text-[#0B2223]">{p.nome_utente.slice(0, 1)}</span>
            <div className="grid min-w-0 flex-1 leading-tight">
              <span className="truncate text-[1.05rem] font-bold">{p.nome_utente}</span>
              <span className="truncate text-[0.85rem] text-[#B6CEC7]">{p.nome_ospedale}</span>
            </div>
            <button type="button" onClick={onModifica} aria-label="Modifica il tuo profilo di gioco"
              className="inline-flex h-11 shrink-0 items-center rounded-full px-4 text-[0.88rem] font-semibold text-luce shadow-[inset_0_0_0_1px_rgba(244,251,248,0.28)] hover:bg-white/5">
              Modifica
            </button>
          </div>
        )}
        <p className={`min-h-[1.4rem] max-w-[52ch] text-[0.92rem] ${p ? 'text-[#DCEBE6]' : 'text-[1rem]'}`} aria-live="polite">{frase ?? '\u00A0'}</p>
        {p && inStudio > 0 && (
          <a href="#focus" className="focus-premi inline-flex min-h-11 w-fit max-w-full items-center gap-2.5 rounded-full bg-[#36D995]/20 py-2 pl-4 pr-4 text-[0.9rem] font-bold text-[#D7FBEA] no-underline shadow-[inset_0_0_0_1px_rgba(54,217,149,0.55)] transition-colors hover:bg-[#36D995]/30">
            <span className="h-2 w-2 shrink-0 rounded-full bg-[#36D995] focus-respiro" aria-hidden="true" />
            <span>{inStudio === 1 ? '1 amico sta studiando in Focus' : `${inStudio} amici stanno studiando in Focus`} · <span className="underline underline-offset-2">Studia anche tu</span></span>
          </a>
        )}
        {p && (
          <div className="grid gap-3 tablet:grid-cols-[minmax(0,1fr)_auto] tablet:items-center">
            {numeri.length > 0 && (
              <dl className="m-0 grid grid-cols-3 divide-x divide-white/15 tablet:max-w-[420px]" aria-label="La tua community in breve">
                {numeri.map(([v, k], i) => {
                  const live = !numeriInLettura && k === 'in Focus ora' && v > 0;
                  return (
                    <div key={k} className={`grid gap-0.5 ${i === 0 ? 'pr-3' : i === numeri.length - 1 ? 'pl-3' : 'px-3'}`}>
                      <dt className="order-2 text-[0.75rem] font-semibold leading-tight text-[#DCEBE6]">{k}</dt>
                      <dd className="m-0 order-1 font-display text-[1.35rem] font-bold leading-none numeri">
                        {live ? (
                          <button type="button" onClick={() => document.getElementById('chi-studia')?.scrollIntoView({ behavior: 'smooth', block: 'center' })}
                            aria-label={`${v} amici in Focus ora: vedi chi sta studiando`}
                            className="-mx-1 -my-2 inline-flex h-11 min-w-11 items-center gap-2 rounded-full px-1 text-[#36D995] focus-premi">
                            <span className="h-2 w-2 rounded-full bg-[#36D995] focus-respiro" aria-hidden="true" />{v}
                          </button>
                        ) : numeriInLettura ? '–' : v}
                      </dd>
                    </div>
                  );
                })}
              </dl>
            )}
            <button type="button" onClick={onInvita}
              className="inline-flex h-12 w-fit items-center justify-center gap-2 rounded-full bg-[#36D995] px-6 font-bold text-[#0B2223] shadow-[0_10px_24px_-14px_rgba(0,0,0,0.8)] transition-transform active:scale-[0.97]">
              <Icona nome="condividi" size={18} />Invita un amico
            </button>
          </div>
        )}
      </motion.div>
    </header>
  );
}

// Impostazioni dello studio insieme: visibilità agli amici (sincronizzata) e notifiche (su questo dispositivo)
function QuandoStudi({ mostra, notifiche }) {
  return (
    <section aria-labelledby="titolo-quando-studi" className={SCHEDA}>
      <h2 id="titolo-quando-studi" className="text-sezione font-[650]">Quando studi</h2>
      <div className="grid gap-1">
        <h3 className="font-sans text-[0.95rem] font-bold tracking-normal">Visibilità agli amici</h3>
        <label className="flex min-h-12 cursor-pointer items-center justify-between gap-3 py-1">
          <span className="grid"><span className="text-[0.95rem]">Mostra agli amici quando sei in Focus</span><span className="text-dettaglio text-testo-3">Solo che studi e da quanto, mai l’esame.</span></span>
          <Interruttore role="switch" checked={mostra}
            onChange={(e) => scriviDato(CHIAVI.impostazioni, { ...leggiDato(CHIAVI.impostazioni, {}), mostraStudio: e.target.checked })} />
        </label>
      </div>
      <div className="grid gap-1 border-t border-linea pt-3">
        <h3 className="font-sans text-[0.95rem] font-bold tracking-normal">Avvisi sul dispositivo</h3>
        {notifiche}
      </div>
    </section>
  );
}

// Le tre parti di Community. Su telefono e iPad si scelgono con le schede (#amici-insieme, #amici-classifica,
// #amici-amici); da 1180 px stanno tutte in vista, in due colonne. Gli id interni restano quelli di sempre (#amici).
const SCHEDE = [['insieme', 'Insieme'], ['classifica', 'Classifica'], ['amici', 'Amici']];

export function Amici({ giocatore, percorso, insieme, stanza = null, onStudia, mostraStudio = true, onInvita }) {
  const [versione, setVersione] = useState(0);
  const [vedi, setVedi] = useState(null);
  const [daSegnalare, setDaSegnalare] = useState(null);
  const [modifica, setModifica] = useState(false);
  const daHash = () => { const v = location.hash.slice(1).split('-')[1]; return SCHEDE.some(([k]) => k === v) ? v : null; };
  const [scheda, setScheda] = useState(() => daHash() ?? 'insieme');
  // Pillola delle schede: una sola, misurata sul bottone attivo (niente layoutId: su questa pagina scendeva dall'alto).
  const ridottoSchede = useReducedMotion();
  const schedaRef = useRef({});
  const [sotto, setSotto] = useState(null);
  useLayoutEffect(() => {
    const misura = () => { const el = schedaRef.current[scheda]; if (el) setSotto({ x: el.offsetLeft, w: el.offsetWidth }); };
    misura();
    window.addEventListener('resize', misura);
    return () => window.removeEventListener('resize', misura);
  }, [scheda]);
  const prima = useRef(SCHEDE.findIndex(([k]) => k === scheda));
  const dx = 14 * (Math.sign(SCHEDE.findIndex(([k]) => k === scheda) - prima.current) || 0); // da che parte arriva il contenuto
  useEffect(() => { prima.current = SCHEDE.findIndex(([k]) => k === scheda); }, [scheda]);
  const scegli = (v) => { setScheda(v); history.replaceState(null, '', `#amici-${v}`); };
  useEffect(() => {
    const cambia = () => { const v = daHash(); if (v) setScheda(v); };
    window.addEventListener('hashchange', cambia);
    return () => window.removeEventListener('hashchange', cambia);
  }, []);
  const a = useCarica(() => (giocatore.profilo ? leMieAmicizie() : Promise.resolve([])), [versione, giocatore.profilo?.nome_utente]);
  const inv = useCarica(() => (giocatore.profilo ? mieiInvitati() : Promise.resolve(0)), [versione, giocatore.profilo?.nome_utente]);
  const sett = useCarica(() => (giocatore.profilo ? classificaSettimana('amici') : Promise.resolve(null)), [versione, giocatore.profilo?.nome_utente]);
  const amiciIds = new Set((a.dati ?? []).filter((r) => r.stato === 'accettata').map((r) => r.user_id));
  const richieste = (a.dati ?? []).filter((r) => r.stato === 'attesa' && r.verso === 'ricevuta').length;
  const ricarica = () => setVersione((v) => v + 1);
  // richieste, accettazioni e rimozioni arrivano subito, senza cambiare pagina (supabase/live.sql)
  useEffect(() => {
    const id = utente()?.id;
    if (!id) return undefined;
    return ascolta(`utente:${id}`, (e) => { if (e.evento === 'amicizie' || e.evento === 'unito') setVersione((v) => v + 1); });
  }, []);
  const p = giocatore.profilo;
  const conto = { punti: percorso.punti.totale, livello: percorso.livello.livello };
  const inStudio = (insieme?.amici ?? []).filter((x) => statoAmico(x)).length;
  const stanzeAperte = stanza?.elenco?.length ?? 0;
  const tuttiNumeri = [[amiciIds.size, amiciIds.size === 1 ? 'amico' : 'amici'], [inStudio, 'in Focus ora'], [stanzeAperte, stanzeAperte === 1 ? 'stanza aperta' : 'stanze aperte']];
  // la riga resta sempre: con i conteggi ancora in lettura mostra «–», così la testata non cambia forma quando arrivano i dati
  const numeri = tuttiNumeri;
  const numeriInLettura = a.dati === null;
  const mostra = (k) => (scheda === k ? 'grid pannello-entra' : 'hidden tablet:grid');

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4 pt-2">
      <Testata p={p} settimana={sett.dati} caricando={sett.inCorso} onInvita={onInvita} onModifica={() => setModifica(true)} numeri={numeri} numeriInLettura={numeriInLettura} inStudio={inStudio} />

      {!p ? (
        <section aria-labelledby="titolo-crea" className={SCHEDA}>
          <h2 id="titolo-crea" className="text-sezione font-[650]">Scegli come ti vedranno</h2>
          <p className="text-[0.95rem] text-testo-2">Per la classifica e gli amici serve un nome utente. Gli altri vedono solo il tuo ospedale, i punti e il livello: mai esami, ore o email.</p>
          <ProfiloGioco profilo={null} punti={conto.punti} livello={conto.livello} testoSalva="Crea il profilo" />
        </section>
      ) : (
        <>
          <div role="tablist" aria-label="Sezioni di Community" className="relative grid grid-cols-3 gap-1 rounded-full bg-superficie-2 p-1 tablet:hidden">
            {sotto && <motion.span aria-hidden="true" initial={false} animate={{ x: sotto.x, width: sotto.w }} transition={ridottoSchede ? { duration: 0 } : molle.indicatore} className="absolute bottom-1 left-0 top-1 rounded-full bg-azione" />}
            {SCHEDE.map(([k, n]) => (
              <button key={k} ref={(el) => { schedaRef.current[k] = el; }} type="button" role="tab" id={`tab-com-${k}`} tabIndex={scheda === k ? 0 : -1} aria-selected={scheda === k} aria-controls={`pannello-com-${k}`} onClick={() => scegli(k)}
                className={`relative inline-flex h-11 items-center justify-center gap-1.5 rounded-full px-3 text-[0.9rem] font-bold transition-colors duration-200 ${scheda === k ? 'text-su-azione' : 'text-testo-2'}`}>
                <span className="relative">{n}</span>
                {k === 'amici' && richieste > 0 && <span className="relative grid h-5 min-w-5 place-items-center rounded-full bg-[#C7343A] px-1 text-[0.75rem] font-bold text-white numeri" aria-label={`${richieste} richieste`}>{richieste}</span>}
              </button>
            ))}
          </div>
          <div className="grid gap-4 tablet:grid-cols-2 tablet:items-start" style={{ '--dx': `${dx}px` }}>
            <div className="grid content-start gap-4">
              <div role="tabpanel" id="pannello-com-insieme" aria-labelledby="tab-com-insieme" className={`${mostra('insieme')} content-start gap-4`}>
                {stanza && <ElencoStanze elenco={stanza.elenco} io={stanza.io} onEntra={stanza.apri} onNuova={stanza.nuova} titolo="Stanze di studio" nota="Studiando in stanza almeno 25 minuti insieme a un amico, la sessione vale il 10% di punti in più." />}
                {insieme && <div id="chi-studia" className="scroll-mt-20"><ChiStudia amici={insieme.amici} conBonus={false} /></div>}
                {!stanza && !insieme && <p className="rounded-scheda bg-superficie p-4 text-[0.95rem] text-testo-2 shadow-scheda">Le stanze di studio si aprono dopo aver scelto il nome utente.</p>}
                <QuandoStudi mostra={mostraStudio} notifiche={<InterruttoreNotifiche />} />
              </div>
              <div role="tabpanel" id="pannello-com-amici" aria-labelledby="tab-com-amici" className={`${mostra('amici')} content-start gap-4`}>
                <Amicizie a={a} onVedi={setVedi} onCambia={ricarica} presenze={insieme?.amici ?? []} onStudia={onStudia} />
              </div>
            </div>
            <div role="tabpanel" id="pannello-com-classifica" aria-labelledby="tab-com-classifica" className={`${mostra('classifica')} content-start gap-4`}>
              <Classifica amiciIds={amiciIds} onVedi={setVedi} onSegnala={setDaSegnalare} versione={versione} />
              <TraguardiAmici amici={amiciIds.size} invitati={inv.dati ?? 0} />
            </div>
          </div>
        </>
      )}

      <AnimatePresence>{vedi && <OspedaleAmico key={vedi} id={vedi} onChiudi={() => setVedi(null)} onTolto={() => { setVedi(null); ricarica(); }} />}</AnimatePresence>
      <AnimatePresence>{daSegnalare && <SegnalaNome riga={daSegnalare} onChiudi={() => setDaSegnalare(null)} />}</AnimatePresence>
      <AnimatePresence>
        {modifica && (
          <Foglio titolo="Il tuo profilo di gioco" onChiudi={() => setModifica(false)}>
            <ProfiloGioco profilo={p} punti={conto.punti} livello={conto.livello} onFatto={() => { setModifica(false); ricarica(); }} />
          </Foglio>
        )}
      </AnimatePresence>
    </div>
  );
}
