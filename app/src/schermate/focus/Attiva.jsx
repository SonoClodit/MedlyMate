// Active e Paused Focus: il quadrante al centro con la luce, l'attività sotto, tre comandi a portata di pollice.
// In pausa l'ambiente si spegne verso il grigio-verde, il tempo di studio resta fermo e si vede quanto dura la pausa.
import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { tempi, studioCorrenteMs } from '@core/focus.js';
import { fattoOggiDi } from '@core/avanzamento.js';
import { studioPerEsame, conStudio } from '@core/avanzamento.js';
import { formatoDurata } from '@core/testi.js';
import { curvaUscita } from '@sistema/movimento.js';
import { Icona } from '../../componenti/Icona.jsx';
import { useOrologio } from '../../dati/tempo.js';
import { Quadrante, letturaQuadrante } from './Quadrante.jsx';
import { SceltaAttivita } from './Attivita.jsx';
import { CHIAVI, leggi } from '../../dati/archivio.js';
import { Conferma, FPulsante, FoglioScuro, MarchioFocus, TastoComando, TastoEsci, cronometro, oraDi } from './parti.jsx';
import { vistaMembri, proposteVisibili } from '@core/stanza.js';
import { BarraStanza, FoglioStanza, Richieste, UscitaStanza } from './InStanza.jsx';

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

// Barra live: quanto della materia in corso è già fatto oggi (fatto più la sessione), contro la sua quota di oggi.
// Senza una materia nel piano, quanto della giornata è fatto. Si legge dai timestamp, come il quadrante.
function barraStudio(sessione, l, d, materia, ora, esameId) {
  // materia in corso non nel piano di oggi: la barra mostra comunque i suoi minuti, senza quota
  if (!materia && esameId && sessione.modo === 'libero') {
    const fattoMs = fattoOggiDi(d.fatti, d.oggi, esameId) * 60_000 + studioCorrenteMs(sessione, ora);
    return { quota: 0, etichetta: `Oggi ${formatoDurata(Math.floor(fattoMs / 60_000))} di questa materia · non è nel piano di oggi` };
  }
  const fattoMs = materia
    ? materia.fatto * 60_000 + studioCorrenteMs(sessione, ora)
    : d.registratoOggi * 60_000 + l.t.studioMs;
  const traguardoMin = materia ? materia.quota : d.pianificatoOggi;
  if (!traguardoMin) return null;
  const quota = Math.min(1, fattoMs / (traguardoMin * 60_000));
  const fatto = formatoDurata(Math.floor(fattoMs / 60_000));
  return { quota, etichetta: materia ? `Oggi ${fatto} su ${formatoDurata(traguardoMin)} di questa materia` : `Oggi ${fatto} su ${formatoDurata(traguardoMin)}` };
}

function Avanzamento({ sessione, d, materia, esameId, onDettagli }) {
  const ora = useOrologio(1000);
  const l = letturaQuadrante(sessione, ora);
  const t = tempi(sessione, ora);
  const barra = barraStudio(sessione, l, d, materia, ora, esameId);
  const pct = barra ? Math.round(barra.quota * 100) : 0;
  const pausa = t.pausaMs + t.interruzioniMs;
  // tutta la scheda è il pulsante dei dettagli: barra e numeri di oggi, e cosa c'è dietro
  return (
    <button type="button" onClick={onDettagli} aria-haspopup="dialog"
      className="focus-premi focus-scheda grid w-full max-w-[560px] gap-2 rounded-[20px] px-4 py-3 text-left hover:bg-focus-elevata">
      {barra && barra.quota > 0 && (
        <span className="block h-2 w-full overflow-hidden rounded-full" aria-hidden="true" style={{ background: 'var(--focus-linea)' }}>
          <span className="block h-full rounded-full bg-focus-accento transition-[width] duration-1000 ease-linear motion-reduce:transition-none" style={{ width: `${pct}%` }} />
        </span>
      )}
      <span className="flex items-center justify-between gap-3">
        <span className="min-w-0 text-[0.88rem] font-semibold leading-snug text-focus-testo numeri">
          {barra?.etichetta ?? 'Questa sessione'}{pausa > 0 && <span className="font-normal text-focus-testo-2"> · pausa {cronometro(pausa)}</span>}
        </span>
        <span className="inline-flex shrink-0 items-center gap-0.5 text-[0.88rem] font-bold text-focus-accento">Dettagli<Icona nome="freccia" size={16} /></span>
      </span>
    </button>
  );
}

function Segmenti({ sessione, nomeDi }) {
  const ora = useOrologio(15_000);
  return (
    <section aria-labelledby="segmenti" className="focus-scheda grid min-h-[220px] min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-3 rounded-scheda p-4 opacity-90">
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
    <section aria-labelledby="resto" className="focus-scheda grid min-h-[220px] min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-3 rounded-scheda p-4 opacity-90">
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

// Le pause proposte da chi segue, sopra i comandi dell'host: decide lui
function Proposte({ proposte, onPausa, onNonOra }) {
  const ridotto = useReducedMotion();
  return (
    <AnimatePresence>
      {proposte.length > 0 && (
        <motion.div role="status" initial={ridotto ? { opacity: 0 } : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.3, ease: curvaUscita }}
          className="focus-scheda flex w-full max-w-[560px] flex-wrap items-center gap-x-3 gap-y-2 rounded-[20px] p-2 pl-4">
          <span className="min-w-0 flex-1 text-[0.92rem]"><b>{proposte.map((p) => p.nome_utente).join(', ')}</b> {proposte.length === 1 ? 'propone' : 'propongono'} una pausa</span>
          <span className="ml-auto flex gap-2">
            <FPulsante variante="secondario" className="!h-11 !px-4 text-[0.9rem]" onClick={onNonOra}>Non ora</FPulsante>
            <FPulsante className="!h-11 !px-4 text-[0.9rem]" onClick={onPausa}>Metti in pausa</FPulsante>
          </span>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

// stanza: la stanza di studio insieme (app/src/dati/stanze.js) se questa sessione la segue. L'host mette in pausa,
// riprende e termina per tutti; chi segue propone pause all'host, finisce quando vuole (solo per sé, resta nella
// stanza per il turno dopo) o esce dalla stanza e continua da solo.
export function Attiva({ f, d, storico, nomeDi, onEsci, onCambiata, stanza = null }) {
  const s = f.sessione;
  const dentro = Boolean(stanza?.stato && ['host', 'membro'].includes(stanza.stato.io)); // nella stanza, anche con una sessione solo mia
  const inStanza = Boolean(s.stanza && stanza?.stato && stanza.stato.id === s.stanza.id) && dentro;
  const guida = dentro && stanza.stato.io === 'host';
  const membri = dentro ? vistaMembri(stanza.stato.membri, Date.now() + (stanza.scarto ?? 0)) : [];
  const nomeHost = membri.find((m) => m.host)?.nome_utente ?? 'chi guida';
  const [uscita, setUscita] = useState(false);
  const [foglioStanza, setFoglioStanza] = useState(false);
  const [segui, setSegui] = useState(false);
  const adessoServer = Date.now() + (stanza?.scarto ?? 0);
  const proposte = inStanza ? proposteVisibili(stanza.stato, adessoServer) : [];
  const ioId = stanza?.io;
  const hoProposto = proposte.some((p) => p.user_id === ioId);
  const stanzaInPausa = inStanza && stanza.stato.fase === 'pausa';
  const proponi = () => stanza.proponi().then((r) => onCambiata(r === 'proposta' || r === 'gia_proposta' ? `Pausa proposta a ${nomeHost}: decide lui` : 'Ora non si può proporre una pausa')).catch(() => onCambiata('Non riesco a raggiungere la stanza: riprova'));
  // l'host: la decisione vale subito qui e parte per tutti; la versione della stanza evita di riapplicarla
  const perTutti = (locale, azione) => () => {
    locale();
    if (!inStanza) return;
    if (!guida) { if (azione === 'termina') stanza.finisci(); return; } // chi segue finisce solo per sé: la stanza lo sa
    stanza.comanda(azione).then((v) => f.versioneStanza(v)).catch(() => onCambiata('Non riesco a raggiungere la stanza: gli altri non lo vedono ancora'));
  };
  const ridotto = useReducedMotion();
  const ora = useOrologio(5_000);
  const corrente = [...s.segmenti].reverse().find((x) => x.tipo === 'studio');
  // la materia di oggi di chi si studia: il cerchio in studio libero va fino alla sua quota
  const materiaCorrente = d.avanzamento.materie.find((m) => m.esameId === corrente?.esameId && !corrente?.bloccoId?.endsWith('|richiamo')) ?? null;
  const inPausa = s.stato === 'pausa';
  const vivoMin = Math.floor(tempi(s, ora).studioMs / 60_000);
  const [foglio, setFoglio] = useState(false);
  const [conferma, setConferma] = useState(false);
  const [cambio, setCambio] = useState(null); // materia scelta, in attesa di sapere se è un cambio o una correzione
  const [dettagli, setDettagli] = useState(false);
  const [pronto, setPronto] = useState(false); // "Termina" chiede un secondo tocco entro 3 secondi
  useEffect(() => {
    if (!pronto) return undefined;
    const t = setTimeout(() => setPronto(false), 3000);
    return () => clearTimeout(t);
  }, [pronto]);
  useSchermoAcceso(s.stato === 'attiva');
  const studioOra = tempi(s, Date.now()).studioMs;

  const nome = nomeDi(corrente?.esameId);
  const attesaPausa = stanzaInPausa || hoProposto;
  return (
    <div className="focus-attiva isolate mx-auto w-full max-w-[1280px] overflow-x-clip pb-[max(16px,env(safe-area-inset-bottom))] pt-[max(12px,env(safe-area-inset-top))] gutter">
      <header className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 [grid-area:testa] tablet:gap-3">
        <div className="min-w-0"><MarchioFocus piccolo /></div>
        <span className={`inline-flex h-8 items-center gap-2 justify-self-center whitespace-nowrap rounded-full px-3 text-[0.8rem] font-bold shadow-[inset_0_0_0_1px_var(--focus-linea)] ${inPausa ? 'text-focus-testo-2' : 'text-focus-accento'}`} role="status">
          <span className={`h-2 w-2 rounded-full ${inPausa ? 'bg-focus-testo-2' : 'bg-focus-accento focus-respiro'}`} aria-hidden="true" />
          {inPausa ? 'In pausa' : 'Sessione attiva'}
        </span>
        <div className="col-start-3 flex items-center justify-end gap-2">
          <TastoEsci onClick={onEsci} sessione />
        </div>
      </header>

      <div className="relative z-10 grid content-start justify-items-center gap-3 [grid-area:titolo]">
        {dentro && <BarraStanza membri={membri} guida={guida} collegata={inStanza} onApri={() => setFoglioStanza(true)} onEsci={() => setUscita(true)} />}
        {dentro && !inStanza && (
          <div className="focus-scheda flex w-full max-w-[560px] flex-wrap items-center gap-x-3 gap-y-2 rounded-[20px] p-2 pl-4">
            <span className="min-w-0 flex-1 basis-[11rem] text-[0.9rem]">Questa sessione è solo tua: chiudila per seguire la stanza.</span>
            <FPulsante className="ml-auto !h-11 !px-4 text-[0.9rem]" onClick={() => setSegui(true)}>Segui la stanza</FPulsante>
          </div>
        )}
        <div className="grid justify-items-center gap-0.5 text-center">
          <h1 title={nome} className={`line-clamp-2 [@media(min-height:760px)]:line-clamp-3 text-balance font-[650] leading-tight ${nome.length > 40 ? 'text-[1.15rem] tablet:text-[1.4rem]' : 'text-[1.35rem] tablet:text-[1.6rem]'}`}>{nome}</h1>
          <p className="text-[0.88rem] text-focus-testo-2">{corrente?.argomento && corrente.argomento !== 'Studio' ? `${corrente.argomento} · ` : ''}{inStanza ? 'Insieme' : inPausa ? 'In pausa' : 'Studio'} · dalle {oraDi(s.inizio)}</p>
        </div>
      </div>

      {/* il quadrante misura il suo spazio (cqw e cqh): non copre mai quello che ha sopra e sotto */}
      <div className="grid min-h-0 w-full place-items-center [container-type:size] [grid-area:quadrante]">
        <div className="relative aspect-square" style={{ width: 'min(100cqw, 100cqh, 520px)' }}>
          {/* Luce ambientale: respira piano in sessione, si spegne in pausa. */}
          <div aria-hidden="true" data-stato={inPausa ? 'pausa' : 'attiva'} className={`focus-luce pointer-events-none absolute inset-[-12%] rounded-full ${inPausa || ridotto ? '' : 'focus-respiro'}`} />
          <motion.div className="relative h-full w-full" initial={ridotto ? false : { opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.5, ease: curvaUscita, delay: 0.08 }}>
            <Quadrante sessione={s} materia={materiaCorrente} />
          </motion.div>
        </div>
      </div>

      <div className="relative z-10 grid justify-items-center [grid-area:avanti]">
        <Avanzamento sessione={s} d={d} materia={materiaCorrente} esameId={corrente?.esameId} onDettagli={() => setDettagli(true)} />
      </div>

      <div className="relative z-10 grid content-start justify-items-center gap-3 [grid-area:comandi]">
        {guida && <Richieste richieste={stanza.stato.richieste ?? []} onRispondi={(u, si) => stanza.rispondi(u, si).catch(() => onCambiata('Non riesco a raggiungere la stanza: riprova'))} />}
        {guida && inStanza && <Proposte proposte={proposte} onPausa={perTutti(f.pausa, 'pausa')} onNonOra={() => proposte.forEach((p) => stanza.lascia(p.user_id))} />}
        {s.prossima && (
          <div role="status" className="focus-scheda flex w-full max-w-[560px] flex-wrap items-center gap-x-3 gap-y-2 rounded-[20px] p-2 pl-4 text-[0.9rem]">
            <span className="min-w-0 flex-1 basis-[11rem]">Dopo la pausa: <b>{nomeDi(s.prossima.esameId)}</b></span>
            <FPulsante variante="secondario" className="ml-auto !h-11 !px-4 text-[0.9rem]" onClick={() => f.scartaAttesa()}>Annulla il cambio</FPulsante>
          </div>
        )}
        <div className="grid w-full max-w-[560px] grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)_minmax(0,1fr)] gap-2.5 tablet:gap-3">
          <TastoComando etichetta="Cambia materia" onClick={() => setFoglio(true)} icona={<Icona nome="scambia" size={22} />}>Cambia</TastoComando>
          {inStanza && !guida ? (
            attesaPausa ? (
              <div className="grid h-[72px] place-items-center rounded-[22px] px-2 text-center text-[0.84rem] font-semibold leading-snug text-focus-testo shadow-[inset_0_0_0_1.5px_var(--focus-linea)]" role="status">
                <span className="line-clamp-3 [overflow-wrap:anywhere]">{stanzaInPausa ? `Riprende ${nomeHost}` : `Pausa proposta a ${nomeHost}`}</span>
              </div>
            ) : <TastoComando tipo="guida" etichetta={`Proponi pausa a ${nomeHost}`} onClick={proponi} icona={<Icona nome="pausa" size={24} />}>Proponi pausa</TastoComando>
          ) : inPausa
            ? <TastoComando tipo="riprendi" etichetta={guida && inStanza ? 'Riprendi per tutti' : s.prossima ? `Riprendi con ${nomeDi(s.prossima.esameId)}` : 'Riprendi'} onClick={perTutti(f.riprendi, 'riprendi')} icona={<Icona nome="avvia" size={24} />}>Riprendi</TastoComando>
            : <TastoComando tipo="guida" etichetta={guida && inStanza ? 'Pausa per tutti' : 'Pausa'} onClick={perTutti(f.pausa, 'pausa')} icona={<Icona nome="pausa" size={24} />}>Pausa</TastoComando>}
          <TastoComando tipo={pronto ? 'conferma' : 'normale'} etichetta={pronto ? 'Confermi? Termina la sessione' : guida && inStanza ? 'Termina la sessione per tutti' : inStanza ? 'Termina la tua sessione' : 'Termina la sessione'} icona={<Icona nome="ferma" size={20} />}
            onClick={() => {
              if (inStanza) { setConferma(true); return; } // in stanza la finestra spiega cosa succede agli altri; da solo basta il doppio tocco
              if (pronto) { setPronto(false); perTutti(f.termina, 'termina')(); } else setPronto(true);
            }}>{pronto ? 'Confermi?' : 'Termina'}</TastoComando>
        </div>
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
            onSi={() => { setCambio(null); f.cambia(cambio.attivita, cambio.quando); onCambiata(inPausa ? `In attesa: ${cambio.nome}. Riprendi quando vuoi` : `Ora: ${cambio.nome}`); }}
            onNo={() => { setCambio(null); f.correggi(cambio.attivita); onCambiata(`Materia corretta: ${cambio.nome}`); }}>
            Hai iniziato a studiare altro, oppure hai corretto la materia che stavi studiando e continui con questa?
            <span className="mt-2 block">Se hai iniziato altro, il tempo fatto finora resta su {nomeDi(corrente?.esameId)}. Se hai corretto, passa a {cambio.nome}.</span>
            <button type="button" onClick={() => setCambio(null)} className="focus-premi mt-2 h-11 font-semibold underline">Annulla il cambio</button>
          </Conferma>
        )}
        {segui && (
          <Conferma titolo="Seguire la stanza?" si="Chiudi la mia e segui la stanza" no="Continua la mia" onNo={() => setSegui(false)} onSi={() => { setSegui(false); f.termina(); }}>
            La tua sessione finisce qui, con {formatoDurata(Math.floor(studioOra / 60_000))} di studio: la salvi nel riepilogo e poi {stanza?.stato?.fase === 'attesa' ? 'vai in sala d’attesa' : 'parti con gli altri'}.
          </Conferma>
        )}
        {dentro && foglioStanza && <FoglioStanza stanza={stanza} membri={membri} onChiudi={() => setFoglioStanza(false)} onEsci={() => { setFoglioStanza(false); setUscita(true); }} />}
        {dentro && uscita && <UscitaStanza stanza={stanza} membri={membri} adesso={adessoServer} sessione onChiudi={() => setUscita(false)} onTermina={f.termina} onUscito={(t) => t && onCambiata(t)} />}
      </AnimatePresence>
    </div>
  );
}
