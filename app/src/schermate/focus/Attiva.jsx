// Active e Paused Focus: il quadrante al centro con la luce, l'attività sotto, tre comandi a portata di pollice.
// In pausa l'ambiente si spegne verso il grigio-verde, il tempo di studio resta fermo e si vede quanto dura la pausa.
import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { tempi } from '@core/focus.js';
import { formatoDurata, orario } from '@core/testi.js';
import { curvaUscita } from '@sistema/movimento.js';
import { Icona } from '../../componenti/Icona.jsx';
import { useOrologio } from '../../dati/tempo.js';
import { Quadrante, letturaQuadrante } from './Quadrante.jsx';
import { SceltaAttivita } from './Attivita.jsx';
import { FoglioScuro } from './parti.jsx';
import { materialiDi } from '@core/materiali.js';
import { ElencoMateriali } from '../../componenti/Materiali.jsx';
import { CHIAVI, leggi } from '../../dati/archivio.js';
import { Conferma, MarchioFocus, TastoEsci, TastoTondo, cronometro, oraDi } from './parti.jsx';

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

function Avanzamento({ sessione }) {
  const ora = useOrologio(1000);
  const l = letturaQuadrante(sessione, ora);
  const t = tempi(sessione, ora);
  const voci = [['Studio', cronometro(t.studioMs)], ['Pausa', cronometro(t.pausaMs + t.interruzioniMs)]];
  if (l.obiettivoMs) voci.push(['Obiettivo', `${Math.min(100, Math.round(l.quota * 100))}%`]);
  else if (l.ciclo) voci.push(['Ciclo', `${l.ciclo.numero}°`]);
  return (
    <dl className="m-0 flex justify-center gap-7 text-center">
      {voci.map(([k, v]) => (
        <div key={k} className="grid gap-0.5">
          <dt className="text-[0.72rem] font-semibold text-focus-testo-2">{k}</dt>
          <dd className="m-0 font-display text-[1.05rem] font-semibold numeri">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

function Segmenti({ sessione, nomeDi }) {
  const ora = useOrologio(15_000);
  return (
    <section aria-labelledby="segmenti" className="focus-scheda grid content-start gap-3 rounded-[24px] p-5">
      <h2 id="segmenti" className="font-sans text-[0.85rem] font-bold tracking-normal text-focus-testo-2">Questa sessione</h2>
      <ol className="m-0 grid list-none gap-2.5 p-0">
        {sessione.segmenti.map((x, i) => (
          <li key={i} className="grid grid-cols-[10px_minmax(0,1fr)_auto] items-baseline gap-3 text-[0.88rem]">
            <i className={`h-2 w-2 translate-y-[-1px] rounded-full ${x.tipo === 'studio' ? 'bg-focus-accento' : 'bg-focus-testo-2/50'}`} aria-hidden="true" />
            <span className="min-w-0 truncate">{x.tipo === 'studio' ? nomeDi(x.esameId) : x.tipo === 'pausa' ? 'Pausa' : 'Assenza'}</span>
            <span className="text-dettaglio text-focus-testo-2 numeri">{oraDi(x.da)} · {formatoDurata(Math.max(0, Math.floor(((x.a ?? ora) - x.da) / 60_000)))}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

function RestoDelGiorno({ d, nomeDi }) {
  const aperti = d.g.daFare.filter((a) => !a.fatto).slice(0, 4);
  return (
    <section aria-labelledby="resto" className="focus-scheda grid content-start gap-3 rounded-[24px] p-5">
      <h2 id="resto" className="font-sans text-[0.85rem] font-bold tracking-normal text-focus-testo-2">Oggi</h2>
      <p className="font-display text-[1.8rem] font-light leading-none numeri">{formatoDurata(d.registratoOggi)}<span className="ml-2 font-sans text-[0.8rem] font-semibold text-focus-testo-2">registrate su {formatoDurata(d.pianificatoOggi)}</span></p>
      {aperti.length > 0 && (
        <ul className="m-0 grid list-none gap-2 p-0 text-[0.88rem]">
          {aperti.map((a) => (
            <li key={a.id} className="flex justify-between gap-3"><span className="truncate">{nomeDi(a.esameId)}</span><span className="text-focus-testo-2 numeri">{orario(a.daMin)} · {formatoDurata(a.minuti)}</span></li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function Attiva({ f, d, storico, nomeDi, onEsci, onCambiata }) {
  const s = f.sessione;
  const ridotto = useReducedMotion();
  const corrente = [...s.segmenti].reverse().find((x) => x.tipo === 'studio');
  // materiali dell'esame in corso (anche per un gruppo di moduli: quelli dell'insegnamento)
  const [apertoMat, setApertoMat] = useState(false);
  const chiaveMat = d?.chiave ?? `${d?.imp?.corso}|${d?.imp?.anno}`;
  const esameMat = (corrente?.esameId ?? '').split(' › ')[0];
  const materiali = { aperto: apertoMat, chiave: chiaveMat, esame: esameMat, voci: esameMat ? materialiDi(leggi(CHIAVI.impostazioni, {}), chiaveMat, esameMat) : [] };
  const setMateriali = (fn) => setApertoMat(fn(materiali).aperto);
  const inPausa = s.stato === 'pausa';
  const [foglio, setFoglio] = useState(false);
  const [conferma, setConferma] = useState(false);
  useSchermoAcceso(s.stato === 'attiva');
  const studioOra = tempi(s, Date.now()).studioMs;
  const obiettivo = s.ciclo ? `Cicli ${formatoDurata(s.ciclo.studioMin)} + ${formatoDurata(s.ciclo.pausaMin)}` : s.obiettivoMin ? `Obiettivo ${formatoDurata(s.obiettivoMin)}` : 'Studio libero';

  return (
    <div className="mx-auto grid h-dvh w-full max-w-[1280px] grid-cols-[minmax(0,1fr)] grid-rows-[auto_minmax(0,1fr)] pb-[max(16px,env(safe-area-inset-bottom))] pt-[max(12px,env(safe-area-inset-top))] gutter">
      <header className="flex items-center justify-between gap-3">
        <MarchioFocus piccolo />
        <span className={`inline-flex h-8 items-center gap-2 whitespace-nowrap rounded-full px-3 text-[0.72rem] font-bold tracking-[0.06em] shadow-[inset_0_0_0_1px_var(--focus-linea)] ${inPausa ? 'text-focus-testo-2' : 'text-focus-accento'}`} role="status">
          <span className={`h-2 w-2 rounded-full ${inPausa ? 'bg-focus-testo-2' : 'bg-focus-accento focus-respiro'}`} aria-hidden="true" />
          {inPausa ? 'IN PAUSA' : 'SESSIONE ATTIVA'}
        </span>
        <TastoEsci onClick={onEsci} sessione />
      </header>

      <div className="grid min-h-0 grid-cols-[minmax(0,1fr)] desktop:grid-cols-[280px_minmax(0,1fr)_280px] desktop:items-center desktop:gap-10">
        <div className="hidden desktop:block"><Segmenti sessione={s} nomeDi={nomeDi} /></div>

        <div className="grid min-h-0 grid-cols-[minmax(0,1fr)] grid-rows-[auto_minmax(0,1fr)_auto_auto] justify-items-center gap-3 pt-3 tablet:gap-4">
          <div className="grid justify-items-center gap-0.5 text-center">
            <h1 className="text-[1.35rem] font-[650] leading-tight tablet:text-[1.6rem]">{nomeDi(corrente?.esameId)}</h1>
            <p className="text-[0.88rem] text-focus-testo-2">{corrente?.argomento || 'Studio'} · {obiettivo} · dalle {oraDi(s.inizio)}</p>
            {materiali.voci.length > 0 && (
              <button type="button" onClick={() => setMateriali((m) => ({ ...m, aperto: true }))}
                className="mt-1 inline-flex min-h-11 items-center gap-2 rounded-full px-4 text-[0.88rem] font-semibold text-focus-testo-2 hover:bg-white/5">
                <Icona nome="documento" size={16} />{materiali.voci.length === 1 ? '1 materiale' : `${materiali.voci.length} materiali`}
              </button>
            )}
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

          <Avanzamento sessione={s} />

          <div className="flex items-start justify-center gap-6 pt-1 tablet:gap-8">
            <TastoTondo etichetta="Cambia attività" sotto="Cambia" onClick={() => setFoglio(true)}><Icona nome="cambia" /></TastoTondo>
            {inPausa
              ? <TastoTondo grande attivo etichetta="Riprendi" sotto="Riprendi" onClick={f.riprendi}><Icona nome="avvia" size={28} /></TastoTondo>
              : <TastoTondo grande etichetta="Pausa" sotto="Pausa" onClick={f.pausa}><Icona nome="pausa" size={28} /></TastoTondo>}
            <TastoTondo etichetta="Termina sessione" sotto="Termina" onClick={() => setConferma(true)}><Icona nome="ferma" size={18} /></TastoTondo>
          </div>
        </div>

        <div className="hidden desktop:block"><RestoDelGiorno d={d} nomeDi={nomeDi} /></div>
      </div>

      <AnimatePresence>
        {materiali.aperto && (
          <FoglioScuro titolo={`Materiali di ${nomeDi(corrente?.esameId)}`} onChiudi={() => setMateriali((m) => ({ ...m, aperto: false }))}>
            <ElencoMateriali voci={materiali.voci} chiave={materiali.chiave} esame={materiali.esame} modifica={false} scuro />
            <p className="text-dettaglio text-focus-testo-2">Si aprono in un’altra finestra: il tempo di Focus continua a contare. Si aggiungono dalla pagina Esami.</p>
          </FoglioScuro>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {foglio && (
          <SceltaAttivita titolo="Cambia attività" d={d} storico={storico} attuale={corrente} onChiudi={() => setFoglio(false)}
            nota={`Il tempo fatto finora resta su ${nomeDi(corrente?.esameId)}; da adesso conta per la nuova attività.`}
            onScegli={(o) => {
              setFoglio(false);
              if (o.esameId === corrente?.esameId && (o.bloccoId ?? null) === (corrente?.bloccoId ?? null)) return;
              f.cambia({ esameId: o.esameId, argomento: o.argomento, bloccoId: o.bloccoId });
              onCambiata(`Ora: ${o.nome}${inPausa ? ' · sessione ripresa' : ''}`);
            }} />
        )}
        {conferma && (
          <Conferma titolo="Terminare la sessione?" si="Termina e vedi il riepilogo" no="Continua a studiare"
            onNo={() => setConferma(false)} onSi={() => { setConferma(false); f.termina(); }}>
            Hai studiato {formatoDurata(Math.floor(studioOra / 60_000))}{s.segmenti.length > 1 ? ` in ${s.segmenti.filter((x) => x.tipo === 'studio').length} tratti` : ''}. Nel riepilogo potrai dire cosa hai fatto prima di registrarlo.
          </Conferma>
        )}
      </AnimatePresence>
    </div>
  );
}
