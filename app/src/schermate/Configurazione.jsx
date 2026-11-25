// Configurazione iniziale in tre passi: corso e anno, lezioni e insegnamenti seguiti, quando e quanto studiare.
import { useEffect } from 'react';
import { PASSI, passoConfigurazione } from '@core/sincronia.js';
import { elencoInsegnamenti } from '@core/orari.js';
import { formatoDurata, nomeLeggibile, GIORNI } from '@core/testi.js';
import { IMPOSTAZIONI_INIZIALI } from '@core/impostazioni.js';
import { Pulsante } from '../componenti/base.jsx';
import { Scelta, Segmenti, Spunta } from '../componenti/moduli.jsx';
import { Monogramma } from '../componenti/Icona.jsx';
import { ProfiloGioco } from '../componenti/ProfiloGioco.jsx';
import { cacheGiocatore } from '../dati/gioco.js';
import { CHIAVI, leggi, scrivi, useVersioneDati } from '../dati/archivio.js';
import { aggiornaOrari, orariValidi, useStatoOrari } from '../dati/orari.js';

export const CORSI = { medicina: 'Medicina e Chirurgia', odontoiatria: 'Odontoiatria e Protesi Dentaria' };
const ORDINE_GIORNI = [1, 2, 3, 4, 5, 6, 0];
const TUTTO = 24; // come TUTTO_IL_GIORNO in src/core/occupazioni.js
const SCELTE_ORE = [...Array.from({ length: 25 }, (_, i) => i / 2), TUTTO];
const etichettaOre = (h) => (h === 0 ? 'Niente' : h === TUTTO ? 'Tutto il giorno' : formatoDurata(h * 60));
const orarioOpz = (m) => (m === 1440 ? '24:00' : `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`);
const tra = (da, a, passo) => Array.from({ length: Math.floor((a - da) / passo) + 1 }, (_, i) => da + i * passo);
const TITOLI = { corso: 'Il tuo corso', lezioni: 'Le tue lezioni', ore: 'Quando e quanto studiare', ospedale: 'Il tuo ospedale' };

const impostazioni = () => ({ ...IMPOSTAZIONI_INIZIALI, ...leggi(CHIAVI.impostazioni, {}) });
const salva = (cambi) => scrivi(CHIAVI.impostazioni, { ...leggi(CHIAVI.impostazioni, {}), ...cambi });

export function PassoCorso({ imp }) {
  return (
    <div className="grid gap-4">
      <Scelta etichetta="Corso di laurea" valore={imp.corso} onCambia={(v) => { salva({ corso: v, seguiti: null }); aggiornaOrari(); }}
        opzioni={Object.entries(CORSI).map(([valore, testo]) => ({ valore, testo }))} />
      <Scelta etichetta="Anno" valore={String(imp.anno)} onCambia={(v) => { salva({ anno: Number(v), seguiti: null }); aggiornaOrari(); }}
        opzioni={[1, 2, 3, 4, 5, 6].map((a) => ({ valore: String(a), testo: `${a}° anno` }))} />
      <p className="text-dettaglio text-testo-3">Gli esami arrivano dal piano di studi 2025/26 di UniTS.</p>
    </div>
  );
}

export function PassoLezioni({ imp }) {
  const { inCorso, esito } = useStatoOrari();
  const orari = orariValidi();
  const insegnamenti = elencoInsegnamenti(orari?.lezioni ?? []);
  const seguiti = imp.seguiti ?? insegnamenti;
  const stato = inCorso ? 'Scarico le lezioni da orari.units.it…'
    : orari?.lezioni?.length ? `${orari.etichetta}: ${orari.messaggio}.`
    : esito?.errore ?? 'Lezioni non ancora scaricate.';
  return (
    <div className="grid gap-4">
      <div className="grid gap-2">
        <p role="status" aria-live="polite" className={`text-[0.95rem] ${esito?.errore && !orari?.lezioni?.length ? 'font-semibold text-recupero' : 'text-testo-2'}`}>{stato}</p>
        {!inCorso && !orari?.lezioni?.length && <div><Pulsante variante="secondario" onClick={() => aggiornaOrari()}>Riprova</Pulsante></div>}
      </div>
      {orari?.lezioni?.length ? (
        <section aria-labelledby="titolo-seguiti" className="grid gap-1">
          <h2 id="titolo-seguiti" className="font-sans text-[1rem] font-bold tracking-normal">Insegnamenti seguiti</h2>
          <p className="pb-1 text-dettaglio text-testo-3">Togli la spunta a quelli che non segui: le loro lezioni non occuperanno la giornata.</p>
          {insegnamenti.map((n) => (
            <Spunta key={n} etichetta={nomeLeggibile(n)} checked={seguiti.includes(n)}
              onChange={(si) => { const nuovi = si ? [...new Set([...seguiti, n])] : seguiti.filter((x) => x !== n); salva({ seguiti: nuovi.length === insegnamenti.length ? null : nuovi }); }} />
          ))}
        </section>
      ) : !inCorso && <p className="text-dettaglio text-testo-3">Puoi andare avanti lo stesso: le lezioni arrivano appena il sito risponde.</p>}
    </div>
  );
}

export function PassoOre({ imp, inProfilo = false }) {
  const g = { inizioMin: 480, fineMin: 1320, preparazioneMin: 60, preferenza: 'sera', ...(imp.giornata ?? {}) };
  const giornata = (cambi) => salva({ giornata: { ...(imp.giornata ?? {}), ...cambi } });
  const liberi = ORDINE_GIORNI.filter((d) => imp.oreStudio[d] === TUTTO).length;
  const totale = ORDINE_GIORNI.reduce((t, d) => t + (imp.oreStudio[d] === TUTTO ? 0 : imp.oreStudio[d] ?? 0), 0);
  const riepilogo = liberi === 7 ? 'Tutti i giorni senza limite' : `In tutto ${formatoDurata(totale * 60)} a settimana${liberi ? `, più ${liberi} ${liberi === 1 ? 'giorno' : 'giorni'} senza limite` : ''}`;
  const opzOre = SCELTE_ORE.map((h) => ({ valore: String(h), testo: etichettaOre(h) }));
  return (
    <div className="grid gap-7">
      <section aria-labelledby="titolo-giornata" className="grid gap-3">
        <h2 id="titolo-giornata" className="font-sans text-[1rem] font-bold tracking-normal">La tua giornata</h2>
        <p className="text-dettaglio text-testo-3">Lo studio va solo in questi orari, attorno a lezioni e impegni.</p>
        <Segmenti etichetta="Nei giorni di lezione studi" valore={g.preferenza === 'mattina' ? 'mattina' : 'sera'} onCambia={(v) => giornata({ preferenza: v })}
          opzioni={[{ valore: 'mattina', testo: 'Prima delle lezioni' }, { valore: 'sera', testo: 'Dopo le lezioni' }]} />
        <div className="grid divide-y divide-linea">
          <Scelta inRiga etichetta="La giornata inizia alle" valore={String(g.inizioMin)} onCambia={(v) => giornata({ inizioMin: Number(v) })}
            opzioni={tra(240, 660, 30).map((m) => ({ valore: String(m), testo: orarioOpz(m) }))} />
          <Scelta inRiga etichetta="e finisce alle" valore={String(g.fineMin)} onCambia={(v) => giornata({ fineMin: Number(v) })}
            opzioni={tra(1080, 1440, 30).map((m) => ({ valore: String(m), testo: orarioOpz(m) }))} />
          <Scelta inRiga etichetta="Per prepararti prima della prima lezione" valore={String(g.preparazioneMin)} onCambia={(v) => giornata({ preparazioneMin: Number(v) })}
            opzioni={[0, 30, 45, 60, 90, 120].map((m) => ({ valore: String(m), testo: m ? formatoDurata(m) : 'Niente' }))} />
        </div>
      </section>
      <section aria-labelledby="titolo-ore" className="grid gap-3">
        <h2 id="titolo-ore" className="font-sans text-[1rem] font-bold tracking-normal">Ore di studio</h2>
        <p className="text-dettaglio text-testo-3">Il massimo che vuoi studiare ogni giorno. {riepilogo}.</p>
        <Scelta etichetta="Stesse ore tutti i giorni" valore="" onCambia={(v) => { if (v !== '') salva({ oreStudio: Object.fromEntries(ORDINE_GIORNI.map((d) => [d, Number(v)])) }); }}
          opzioni={[{ valore: '', testo: 'Scegli…' }, ...opzOre]} />
        <div className="grid divide-y divide-linea">
          {ORDINE_GIORNI.map((d) => (
            <Scelta key={d} inRiga etichetta={GIORNI[d]} valore={String(imp.oreStudio[d] ?? 0)} onCambia={(v) => salva({ oreStudio: { ...imp.oreStudio, [d]: Number(v) } })} opzioni={opzOre} />
          ))}
        </div>
        {!inProfilo && <p className="text-dettaglio text-testo-3">Impegni personali e tirocini li aggiungi poi in Profilo.</p>}
      </section>
    </div>
  );
}

export function Configurazione({ onFinita }) {
  useVersioneDati();
  const imp = impostazioni();
  const passo = passoConfigurazione(imp);
  const n = PASSI.indexOf(passo) + 1;
  const { inCorso } = useStatoOrari();

  // Al passo delle lezioni lo scaricamento parte da solo.
  useEffect(() => { if (passo === 'lezioni' && !orariValidi() && !inCorso) aggiornaOrari(); }, [passo]); // eslint-disable-line react-hooks/exhaustive-deps

  const vai = (verso) => {
    const i = PASSI.indexOf(passo);
    if (verso < 0) salva({ passo: PASSI[Math.max(0, i - 1)] });
    else if (i < PASSI.length - 1) salva({ passo: PASSI[i + 1] });
    else {
      const { passo: _p, ...resto } = leggi(CHIAVI.impostazioni, {});
      scrivi(CHIAVI.impostazioni, { ...resto, configurato: true });
      onFinita();
      return;
    }
    window.scrollTo(0, 0);
    document.getElementById('titolo-passo')?.focus();
  };

  return (
    <main className="gutter mx-auto grid min-h-dvh w-full max-w-[560px] content-start gap-6 py-6 pb-[max(24px,env(safe-area-inset-bottom))]">
      <header className="grid gap-4">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-2"><Monogramma size={26} className="text-grafica" />
            <span className="text-[0.95rem] font-semibold tracking-[0.06em]">MEDLY<span className="text-grafica">MATE</span></span></span>
          <span className="text-dettaglio font-semibold text-testo-3 numeri">Passo {n} di {PASSI.length}</span>
        </div>
        <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${PASSI.length}, minmax(0, 1fr))` }} aria-hidden="true">
          {PASSI.map((p, i) => <span key={p} className={`h-1.5 rounded-full ${i < n ? 'bg-grafica' : 'bg-traccia'}`} />)}
        </div>
        <h1 id="titolo-passo" tabIndex={-1} className="text-titolo font-[650] outline-none">{TITOLI[passo]}</h1>
      </header>
      <section className="rounded-scheda bg-superficie p-5 shadow-scheda">
        {passo === 'ospedale' && (
          <p className="pb-4 text-[0.95rem] text-testo-2">Studiando guadagni MedlyPoints e costruisci il tuo ospedale. Scegli come ti vedranno gli amici: tutto si cambia anche dopo.</p>
        )}
        {passo === 'corso' ? <PassoCorso imp={imp} /> : passo === 'lezioni' ? <PassoLezioni imp={imp} /> : passo === 'ore' ? <PassoOre imp={imp} />
          : <ProfiloGioco profilo={cacheGiocatore().profilo} onFatto={() => vai(1)} testoSalva="Entra in MedlyMate" conRimanda testoRimanda="Salta" />}
      </section>
      <div className="flex items-center justify-between gap-3">
        {n > 1 ? <Pulsante variante="testo" onClick={() => vai(-1)}>Indietro</Pulsante> : <span />}
        {passo !== 'ospedale' && <Pulsante onClick={() => vai(1)} disabled={passo === 'lezioni' && inCorso}>{n === PASSI.length ? 'Entra in MedlyMate' : 'Avanti'}</Pulsante>}
      </div>
    </main>
  );
}
