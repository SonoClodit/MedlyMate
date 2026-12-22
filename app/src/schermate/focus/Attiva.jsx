// Active e Paused Focus: il quadrante al centro con la luce, l'attività sotto, tre comandi a portata di pollice.
// In pausa l'ambiente si spegne verso il grigio-verde, il tempo di studio resta fermo e si vede quanto dura la pausa.
import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { tempi, pausaDovuta, statoCiclo } from '@core/focus.js';
import { studioPerEsame, conStudio } from '@core/avanzamento.js';
import { formatoDurata } from '@core/testi.js';
import { curvaUscita } from '@sistema/movimento.js';
import { Icona } from '../../componenti/Icona.jsx';
import { useOrologio } from '../../dati/tempo.js';
import { Quadrante, letturaQuadrante } from './Quadrante.jsx';
import { SceltaAttivita } from './Attivita.jsx';
import { CHIAVI, leggi } from '../../dati/archivio.js';
import { Conferma, FPulsante, FoglioScuro, MarchioFocus, TastoEsci, TastoTondo, cronometro, oraDi } from './parti.jsx';
import { vistaMembri, proposteVisibili } from '@core/stanza.js';
import { Volto } from './Stanza.jsx';

// Lo schermo resta acceso durante la sessione, dove il browser lo permette.
function useSchermoAcceso(attivo) {
  useEffect(() => {
    if (!attivo || !('wakeLock' in navigator)) return undefined;
    let blocco = null;
    const chiedi = () => navigator.wakeLock.request('screen').then((b) => { blocco = b; }).catch(() => {});
    chiedi();
    const visibile = () => { if (document.visibilityState === 'visible') chiedi(); };
    document.addEventListener('visibilitychange', visibile);
    return () => { document.removeEventListener('visibilitychange', visibile); blocco?.release().catch(() => {}); };
  }, [attivo]);
}

// Barra live: quanto della quota di oggi della materia in corso è già studiato (nei cicli, il tratto in corso).
// Si riempie con il tempo di studio: la lettura viene dai timestamp, come il quadrante.
// Conta il già registrato più lo studio della sessione: se la sessione non viene confermata a fine, la parte in
// corso sparisce e la barra torna a quanto era prima.
function barraStudio(sessione, l, d, ora) {
  if (l.ciclo) return { quota: l.quota, etichetta: `Ciclo ${l.ciclo.numero}° · ${Math.round(l.quota * 100)}%` };
  const corrente = [...sessione.segmenti].reverse().find((x) => x.tipo === 'studio');
  const materia = d.avanzamento.materie.find((m) => m.esameId === corrente?.esameId && !corrente?.bloccoId?.endsWith('|richiamo'));
  const [nome, fattoMs, traguardoMin] = materia
    ? ['Quota di oggi', materia.fatto * 60_000 + (studioPerEsame(sessione.segmenti, ora)[materia.esameId] ?? 0), materia.quota]
    : sessione.obiettivoMin
      ? ['Obiettivo', l.t.studioMs, sessione.obiettivoMin]
      : ['Oggi', d.registratoOggi * 60_000 + l.t.studioMs, d.pianificatoOggi];
  if (!traguardoMin) return null;
  const quota = Math.min(1, fattoMs / (traguardoMin * 60_000));
  return { quota, etichetta: `${nome} ${formatoDurata(Math.floor(fattoMs / 60_000))} su ${formatoDurata(traguardoMin)} · ${Math.round(quota * 100)}%` };
}

function Avanzamento({ sessione, d }) {
  const ora = useOrologio(1000);
  const l = letturaQuadrante(sessione, ora);
  const t = tempi(sessione, ora);
  const barra = barraStudio(sessione, l, d, ora);
  const pct = barra ? Math.round(barra.quota * 100) : 0;
  const voci = [['Studio', cronometro(t.studioMs)], ['Pausa', cronometro(t.pausaMs + t.interruzioniMs)]];
  if (sessione.obiettivoMin && !l.ciclo) voci.push(['Obiettivo', formatoDurata(sessione.obiettivoMin)]);
  else if (l.ciclo) voci.push(['Ciclo', `${l.ciclo.numero}°`]);
  return (
    <div className="grid w-full max-w-[420px] justify-items-center gap-3">
      <dl className="m-0 flex justify-center gap-7 text-center">
        {voci.map(([k, v]) => (
          <div key={k} className="grid gap-0.5">
            <dt className="text-[0.72rem] font-semibold text-focus-testo-2">{k}</dt>
            <dd className="m-0 font-display text-[1.05rem] font-semibold numeri">{v}</dd>
          </div>
        ))}
      </dl>
      {barra && (
        <div className="grid w-full gap-1.5">
          <div role="progressbar" aria-label={`Avanzamento: ${barra.etichetta}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}
            className="h-2 w-full overflow-hidden rounded-full" style={{ background: 'var(--focus-linea)' }}>
            <div className="h-full rounded-full bg-focus-accento transition-[width] duration-1000 ease-linear motion-reduce:transition-none" style={{ width: `${pct}%` }} />
          </div>
          <p className="m-0 text-center text-dettaglio text-focus-testo-2 numeri" aria-hidden="true">{barra.etichetta}</p>
        </div>
      )}
    </div>
  );
}

function Segmenti({ sessione, nomeDi }) {
  const ora = useOrologio(15_000);
  return (
    <section aria-labelledby="segmenti" className="focus-scheda grid min-h-[220px] min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-3 rounded-[24px] p-4 opacity-90">
      <h2 id="segmenti" className="font-sans text-[0.85rem] font-bold tracking-normal text-focus-testo-2">Questa sessione</h2>
      <ol className="m-0 grid list-none gap-2.5 p-0">
        {sessione.segmenti.length > 4 && <li className="text-dettaglio text-focus-testo-2">+ {sessione.segmenti.length - 4} tratti precedenti</li>}
        {sessione.segmenti.slice(-4).map((x, i) => (
          <li key={i} className="grid grid-cols-[10px_minmax(0,1fr)_auto] items-baseline gap-3 text-[0.88rem]">
            <i className={`h-2 w-2 translate-y-[-1px] rounded-full ${x.tipo === 'studio' ? 'bg-focus-accento' : 'bg-focus-testo-2/50'}`} aria-hidden="true" />
            <span className="min-w-0 line-clamp-2 leading-snug">{x.tipo === 'studio' ? nomeDi(x.esameId) : x.tipo === 'pausa' ? 'Pausa' : 'Assenza'}</span>
            <span className="text-dettaglio text-focus-testo-2 numeri">{oraDi(x.da)} · {formatoDurata(Math.max(0, Math.floor(((x.a ?? ora) - x.da) / 60_000)))}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

// Oggi: le sessioni già chiuse più il tempo di studio della sessione in corso (si aggiorna con l'orologio).
function RestoDelGiorno({ d, nomeDi, sessione, vivoMin = 0 }) {
  const vivo = studioPerEsame(sessione.segmenti, Date.now());
  const aperti = d.avanzamento.materie
    .map((m) => ({ ...m, resta: conStudio(m, Math.floor((vivo[m.esameId] ?? 0) / 60_000)).resta }))
    .filter((m) => m.resta > 0).slice(0, 4);
  return (
    <section aria-labelledby="resto" className="focus-scheda grid min-h-[220px] min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-3 rounded-[24px] p-4 opacity-90">
      <h2 id="resto" className="font-sans text-[0.85rem] font-bold tracking-normal text-focus-testo-2">Oggi</h2>
      <p className="font-display text-[1.5rem] font-light leading-none numeri">{formatoDurata(d.registratoOggi + vivoMin)}<span className="ml-2 font-sans text-[0.8rem] font-semibold text-focus-testo-2">registrate su {formatoDurata(d.pianificatoOggi)}</span></p>
      {aperti.length > 0 && (
        <ul className="m-0 grid min-w-0 grid-cols-[minmax(0,1fr)] list-none gap-2 p-0 text-[0.88rem]">
          {aperti.map((m) => (
            <li key={m.esameId} className="flex min-w-0 items-start justify-between gap-3" title={nomeDi(m.esameId)}><span className="min-w-0 line-clamp-2 leading-snug">{nomeDi(m.esameId)}</span><span className="shrink-0 whitespace-nowrap text-focus-testo-2 numeri">ancora {formatoDurata(m.resta)}</span></li>
          ))}
        </ul>
      )}
    </section>
  );
}

// Chi studia nella stanza, sotto il titolo: i volti in fila e chi guida
function InStanza({ membri, guida }) {
  const host = membri.find((m) => m.host);
  const studiano = membri.filter((m) => !m.finito).length;
  return (
    <p className="flex items-center gap-2.5 text-[0.85rem] text-focus-testo-2">
      <span className="flex -space-x-2" aria-hidden="true">{membri.slice(0, 5).map((m) => <span key={m.user_id} className="rounded-full ring-2 ring-[var(--focus-fondo)]"><Volto m={m} size={26} /></span>)}</span>
      <span>{guida ? 'Guidi tu' : `Stanza di ${host?.nome_utente ?? ''}`} · {studiano === membri.length ? `${membri.length} ${membri.length === 1 ? 'persona' : 'persone'}` : `${studiano} di ${membri.length} studiano`}</span>
    </p>
  );
}

// Le pause proposte da chi segue, sopra i comandi dell'host: decide lui
function Proposte({ proposte, onPausa, onNonOra }) {
  const ridotto = useReducedMotion();
  return (
    <AnimatePresence>
      {proposte.length > 0 && (
        <motion.div role="alert" initial={ridotto ? { opacity: 0 } : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.3, ease: curvaUscita }}
          className="focus-scheda flex w-full max-w-[440px] flex-wrap items-center gap-x-3 gap-y-2 rounded-[22px] p-2.5 pl-4">
          <span className="min-w-0 flex-1 text-[0.92rem]"><b>{proposte.map((p) => p.nome_utente).join(', ')}</b> {proposte.length === 1 ? 'propone' : 'propongono'} una pausa</span>
          <span className="flex gap-1.5">
            <button type="button" onClick={onNonOra} className="focus-premi h-11 rounded-full px-3.5 text-[0.88rem] font-semibold text-focus-testo-2 hover:text-focus-testo">Non ora</button>
            <button type="button" onClick={onPausa} className="focus-premi relative z-10 h-11 rounded-full bg-focus-accento px-4 text-[0.88rem] font-bold text-[#0B1511]">Metti in pausa</button>
          </span>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

// Modo cicli: a fine tratto di studio compare l'avviso, e resta finché lo studente non lo conferma.
// Non mette in pausa da solo: la pausa la decide lui.
function AvvisoPausa({ minuti, onOk }) {
  return (
    <div role="alert" className="focus-scheda flex w-full max-w-[440px] flex-wrap items-center gap-x-3 gap-y-2 rounded-[22px] p-3 pl-4">
      <span className="min-w-0 flex-1 text-[0.92rem]"><b>È ora di fare pausa</b><span className="block text-focus-testo-2">Hai studiato {minuti} min. La pausa la decidi tu.</span></span>
      <FPulsante className="h-11 px-4 text-[0.9rem]" onClick={onOk}>Ho capito</FPulsante>
    </div>
  );
}

// stanza: la stanza di studio insieme (app/src/dati/stanze.js) se questa sessione la segue. L'host mette in pausa,
// riprende e termina per tutti; chi segue propone pause all'host, finisce quando vuole (solo per sé, resta nella
// stanza per il turno dopo) o esce dalla stanza e continua da solo.
export function Attiva({ f, d, storico, nomeDi, onEsci, onCambiata, stanza = null }) {
  const s = f.sessione;
  const inStanza = Boolean(s.stanza && stanza?.stato && stanza.stato.id === s.stanza.id && ['host', 'membro'].includes(stanza.stato.io));
  const guida = inStanza && stanza.stato.io === 'host';
  const membri = inStanza ? vistaMembri(stanza.stato.membri, Date.now() + (stanza.scarto ?? 0)) : [];
  const nomeHost = membri.find((m) => m.host)?.nome_utente ?? 'chi guida';
  const [uscita, setUscita] = useState(false);
  const adessoServer = Date.now() + (stanza?.scarto ?? 0);
  const proposte = inStanza ? proposteVisibili(stanza.stato, adessoServer) : [];
  const ioId = stanza?.io;
  const hoProposto = proposte.some((p) => p.user_id === ioId);
  const stanzaInPausa = inStanza && stanza.stato.fase === 'pausa';
  const proponi = () => stanza.proponi().then((r) => onCambiata(r === 'proposta' || r === 'gia_proposta' ? `Pausa proposta a ${nomeHost}: decide lui` : 'Ora non si può proporre una pausa')).catch(() => onCambiata('Non riesco a raggiungere la stanza: riprova'));
  // l'host: la decisione vale subito qui e parte per tutti; la versione della stanza evita di riapplicarla
  const perTutti = (locale, azione) => () => {
    locale();
    if (!guida) { if (inStanza && azione === 'termina') stanza.finisci(); return; } // chi segue finisce solo per sé: la stanza lo sa
    stanza.comanda(azione).then((v) => f.versioneStanza(v)).catch(() => onCambiata('Non riesco a raggiungere la stanza: gli altri non lo vedono ancora'));
  };
  const ridotto = useReducedMotion();
  const ora = useOrologio(5_000);
  const dovuta = s.modo === 'cicli' ? pausaDovuta(s, ora) : null;
  const minutiCiclo = dovuta ? Math.round(statoCiclo(s, ora).durataMs / 60_000) : 0;
  const corrente = [...s.segmenti].reverse().find((x) => x.tipo === 'studio');
  const inPausa = s.stato === 'pausa';
  const vivoMin = Math.floor(tempi(s, ora).studioMs / 60_000);
  const [foglio, setFoglio] = useState(false);
  const [conferma, setConferma] = useState(false);
  const [cambio, setCambio] = useState(null); // materia scelta, in attesa di sapere se è un cambio o una correzione
  const [dettagli, setDettagli] = useState(false);
  const [minima, setMinima] = useState(false); // vista minima: solo il timer, senza le schede laterali
  const [pronto, setPronto] = useState(false); // "Termina" chiede un secondo tocco entro 3 secondi
  useEffect(() => {
    if (!pronto) return undefined;
    const t = setTimeout(() => setPronto(false), 3000);
    return () => clearTimeout(t);
  }, [pronto]);
  useSchermoAcceso(s.stato === 'attiva');
  const studioOra = tempi(s, Date.now()).studioMs;
  const obiettivo = s.ciclo ? `Cicli ${formatoDurata(s.ciclo.studioMin)} + ${formatoDurata(s.ciclo.pausaMin)}` : s.obiettivoMin ? `Obiettivo ${formatoDurata(s.obiettivoMin)}` : 'Studio libero';

  return (
    <div className="mx-auto grid h-dvh w-full max-w-[1280px] grid-cols-[minmax(0,1fr)] grid-rows-[auto_minmax(0,1fr)] pb-[max(16px,env(safe-area-inset-bottom))] pt-[max(12px,env(safe-area-inset-top))] gutter">
      <header className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 tablet:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] tablet:gap-3">
        <div className="min-w-0"><MarchioFocus piccolo /></div>
        <span className={`inline-flex h-8 items-center gap-2 justify-self-center whitespace-nowrap rounded-full px-3 text-[0.8rem] font-bold shadow-[inset_0_0_0_1px_var(--focus-linea)] ${inPausa ? 'text-focus-testo-2' : 'text-focus-accento'}`} role="status">
          <span className={`h-2 w-2 rounded-full ${inPausa ? 'bg-focus-testo-2' : 'bg-focus-accento focus-respiro'}`} aria-hidden="true" />
          {inPausa ? 'In pausa' : 'Sessione attiva'}
        </span>
        <div className="col-start-3 flex items-center justify-end gap-2">
          <button type="button" onClick={() => setMinima((v) => !v)} aria-pressed={minima} aria-label="Vista minima: solo il timer"
            className={`focus-premi inline-flex h-11 min-w-11 shrink-0 items-center justify-center gap-2 rounded-full px-3 text-[0.85rem] font-semibold shadow-[inset_0_0_0_1px_var(--focus-linea)] hover:bg-white/5 ${minima ? 'bg-white/10 text-focus-testo' : 'text-focus-testo-2'}`}>
            <Icona nome={minima ? 'occhioBarrato' : 'occhio'} size={18} /><span className="hidden desktop:inline">Vista minima</span>
          </button>
          <TastoEsci onClick={onEsci} sessione />
        </div>
      </header>

      <div className={`grid min-h-0 grid-cols-[minmax(0,1fr)] desktop:items-center desktop:gap-10 ${minima ? '' : 'desktop:grid-cols-[260px_minmax(0,1fr)_260px]'}`}>
        {!minima && <div className="hidden min-w-0 desktop:block"><Segmenti sessione={s} nomeDi={nomeDi} /></div>}

        <div className="grid min-h-0 grid-cols-[minmax(0,1fr)] grid-rows-[auto_minmax(0,1fr)_auto_auto] justify-items-center gap-3 pt-3 tablet:gap-4">
          <div className="grid justify-items-center gap-0.5 text-center">
            <h1 className="text-[1.35rem] font-[650] leading-tight tablet:text-[1.6rem]">{nomeDi(corrente?.esameId)}</h1>
            <p className="text-[0.88rem] text-focus-testo-2">{corrente?.argomento || 'Studio'} · {inStanza ? 'insieme' : obiettivo} · dalle {oraDi(s.inizio)}</p>
            {inStanza && <div className="pt-1.5"><InStanza membri={membri} guida={guida} /></div>}
          </div>

          <div className="relative grid min-h-0 w-full place-items-center">
            <div className="relative aspect-square" style={{ width: 'min(100%, 520px, calc(100dvh - 390px))', minWidth: 220 }}>
              {/* Luce ambientale: respira piano in sessione, si spegne in pausa. */}
              <div aria-hidden="true" data-stato={inPausa ? 'pausa' : 'attiva'} className={`focus-luce absolute inset-[-18%] rounded-full ${inPausa || ridotto ? '' : 'focus-respiro'}`} />
              <svg aria-hidden="true" viewBox="0 0 400 400" className={`absolute inset-[-8%] h-[116%] w-[116%] opacity-60 ${inPausa ? '' : 'focus-orbita'}`}>
                <circle cx="200" cy="200" r="196" fill="none" stroke="var(--focus-linea)" strokeWidth="1" strokeDasharray="2 10" />
              </svg>
              <motion.div className="relative h-full w-full" initial={ridotto ? false : { opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.5, ease: curvaUscita, delay: 0.08 }}>
                <Quadrante sessione={s} />
              </motion.div>
            </div>
          </div>

          <Avanzamento sessione={s} d={d} />

          <div className="grid w-full justify-items-center gap-3">
            {dovuta && <AvvisoPausa minuti={minutiCiclo} onOk={f.confermaAvviso} />}
            {guida && <Proposte proposte={proposte} onPausa={perTutti(f.pausa, 'pausa')} onNonOra={() => proposte.forEach((p) => stanza.lascia(p.user_id))} />}
            <div className="flex items-start justify-center gap-8 pt-1 tablet:gap-14">
              <TastoTondo etichetta="Cambia attività" sotto="Cambia" onClick={() => setFoglio(true)}><Icona nome="scambia" size={22} /></TastoTondo>
              {inStanza && !guida ? (
                stanzaInPausa || hoProposto ? (
                  <div className="grid h-[84px] w-[150px] place-items-center rounded-full px-4 text-center text-[0.8rem] leading-snug text-focus-testo-2 shadow-[inset_0_0_0_1px_var(--focus-linea)]" role="status">
                    {stanzaInPausa ? `In pausa: riprende ${nomeHost}` : `Pausa proposta: decide ${nomeHost}`}
                  </div>
                ) : <TastoTondo grande etichetta={`Proponi una pausa a ${nomeHost}`} sotto="Proponi pausa" onClick={proponi}><Icona nome="pausa" size={28} /></TastoTondo>
              ) : inPausa
                ? <TastoTondo grande attivo etichetta={guida ? 'Riprendi per tutti' : 'Riprendi'} sotto="Riprendi" onClick={perTutti(f.riprendi, 'riprendi')}><Icona nome="avvia" size={28} /></TastoTondo>
                : <TastoTondo grande etichetta={guida ? 'Pausa per tutti' : 'Pausa'} sotto="Pausa" onClick={perTutti(f.pausa, 'pausa')}><Icona nome="pausa" size={28} /></TastoTondo>}
              <TastoTondo avviso={pronto} etichetta={pronto ? 'Conferma: termina la sessione' : guida ? 'Termina la sessione per tutti' : inStanza ? 'Termina la tua sessione' : 'Termina sessione'} sotto={pronto ? 'Confermi?' : 'Termina'}
                onClick={() => {
                  if (inStanza) { setConferma(true); return; } // in stanza la finestra spiega cosa succede agli altri; da solo basta il doppio tocco
                  if (pronto) { setPronto(false); perTutti(f.termina, 'termina')(); } else setPronto(true);
                }}><Icona nome="ferma" size={18} /></TastoTondo>
            </div>
            {/* telefono e iPad: le schede laterali del computer stanno qui, a richiesta, così il timer resta solo in scena */}
            <button type="button" onClick={() => setDettagli(true)} aria-haspopup="dialog" className={`focus-premi inline-flex h-11 items-center gap-2 rounded-full px-4 text-[0.85rem] font-semibold text-focus-testo-2 hover:text-focus-testo desktop:hidden ${minima ? 'hidden' : ''}`}>
              <Icona nome="info" size={16} />Dettagli della sessione
            </button>
            {inStanza && !guida && (
              <button type="button" onClick={() => setUscita(true)} className="focus-premi inline-flex h-11 items-center gap-2 rounded-full px-4 text-[0.85rem] font-semibold text-focus-testo-2 hover:text-focus-testo">
                <Icona nome="esci" size={16} />Esci dalla stanza e continua da solo
              </button>
            )}
          </div>
        </div>

        {!minima && <div className="hidden min-w-0 desktop:block"><RestoDelGiorno d={d} nomeDi={nomeDi} sessione={s} vivoMin={vivoMin} /></div>}
      </div>

      <AnimatePresence>
        {dettagli && (
          <FoglioScuro titolo="Dettagli della sessione" onChiudi={() => setDettagli(false)}>
            <Segmenti sessione={s} nomeDi={nomeDi} />
            <RestoDelGiorno d={d} nomeDi={nomeDi} sessione={s} vivoMin={vivoMin} />
          </FoglioScuro>
        )}
        {foglio && (
          <SceltaAttivita titolo="Cambia attività" d={d} storico={storico} attuale={corrente} onChiudi={() => setFoglio(false)}
            onScegli={(o) => {
              setFoglio(false);
              if (o.esameId === corrente?.esameId && (o.bloccoId ?? null) === (corrente?.bloccoId ?? null)) return;
              setCambio({ quando: Date.now(), nome: o.nome, attivita: { esameId: o.esameId, argomento: o.argomento, bloccoId: o.bloccoId } });
            }} />
        )}
        {conferma && (
          <Conferma titolo={guida ? 'Terminare la sessione per tutti?' : 'Finire qui la tua sessione?'} si="Termina e vedi il riepilogo" no="Continua a studiare"
            onNo={() => setConferma(false)} onSi={() => { setConferma(false); perTutti(f.termina, 'termina')(); }}>
            {guida ? `Finisce anche per chi è nella stanza (${membri.length}). ` : 'Gli altri continuano; tu resti nella stanza per il prossimo turno. '}Hai studiato {formatoDurata(Math.floor(studioOra / 60_000))}{s.segmenti.length > 1 ? ` in ${s.segmenti.filter((x) => x.tipo === 'studio').length} tratti` : ''}. Nel riepilogo potrai dire cosa hai fatto prima di registrarlo.
          </Conferma>
        )}
        {cambio && (
          <Conferma titolo="Cosa è successo?" si="Ho iniziato a studiare altro" no="Ho corretto la materia" onEsc={() => setCambio(null)}
            onSi={() => { setCambio(null); f.cambia(cambio.attivita, cambio.quando); onCambiata(`Ora: ${cambio.nome}${inPausa ? ' · sessione ripresa' : ''}`); }}
            onNo={() => { setCambio(null); f.correggi(cambio.attivita); onCambiata(`Materia corretta: ${cambio.nome}`); }}>
            Hai iniziato a studiare altro, oppure hai corretto la materia che stavi studiando e continui con questa?
            <span className="mt-2 block">Se hai iniziato altro, il tempo fatto finora resta su {nomeDi(corrente?.esameId)}. Se hai corretto, passa a {cambio.nome}.</span>
            <button type="button" onClick={() => setCambio(null)} className="focus-premi mt-2 h-11 font-semibold underline">Annulla il cambio</button>
          </Conferma>
        )}
        {uscita && (
          <Conferma titolo="Uscire dalla stanza?" si="Esci e continua da solo" no="Resta"
            onNo={() => setUscita(false)} onSi={() => { setUscita(false); f.stacca(); stanza.esci(); onCambiata('Sei uscito dalla stanza: la sessione continua'); }}>
            La tua sessione continua: pause e fine le decidi tu. Nella stanza non segui più {nomeHost}.
          </Conferma>
        )}
      </AnimatePresence>
    </div>
  );
}
