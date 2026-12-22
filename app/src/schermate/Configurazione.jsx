// Configurazione iniziale: corso e coorte, lezioni e insegnamenti seguiti, quando e quanto studiare.
import { useEffect } from 'react';
import { PASSI, passoConfigurazione } from '@core/sincronia.js';
import { elencoInsegnamenti } from '@core/orari.js';
import { migraSeguiti } from '@core/importazione.js';
import { formatoDurata, nomeLeggibile, GIORNI } from '@core/testi.js';
import { IMPOSTAZIONI_INIZIALI } from '@core/impostazioni.js';
import { basePasti, cambiaDurata } from '@core/abitudini.js';
import { superatiDi, segnaSuperato, togliSuperato } from '@core/superati.js';
import { pianiDi } from '../dati/piani.js';
import { oggiLocale } from '../dati/tempo.js';
import { Pulsante } from '../componenti/base.jsx';
import { Scelta, Segmenti, Spunta } from '../componenti/moduli.jsx';
import { Icona, Monogramma } from '../componenti/Icona.jsx';
import { ProfiloGioco } from '../componenti/ProfiloGioco.jsx';
import { cacheGiocatore, rimandaProfilo } from '../dati/gioco.js';
import { CHIAVI, leggi, scrivi, useVersioneDati } from '../dati/archivio.js';
import { aggiornaOrari, orariValidi, useStatoOrari } from '../dati/orari.js';
import { annoDaCoorte } from '@core/annoCorso.js';

export const CORSI = { medicina: 'Medicina e Chirurgia', odontoiatria: 'Odontoiatria e Protesi Dentaria' };
const ORDINE_GIORNI = [1, 2, 3, 4, 5, 6, 0];
const TUTTO = 24; // come TUTTO_IL_GIORNO in src/core/occupazioni.js
const SCELTE_ORE = [...Array.from({ length: 25 }, (_, i) => i / 2), TUTTO];
const etichettaOre = (h) => (h === 0 ? 'Niente' : h === TUTTO ? 'Tutto il giorno' : formatoDurata(h * 60));
const orarioOpz = (m) => (m === 1440 ? '24:00' : `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`);
const tra = (da, a, passo) => Array.from({ length: Math.floor((a - da) / passo) + 1 }, (_, i) => da + i * passo);
const TITOLI = { corso: 'Il tuo corso', esami: 'I tuoi esami', lezioni: 'Le tue lezioni', ore: 'Quando e quanto studiare', ospedale: 'Il tuo ospedale' };
const NOMI_PASSI = { corso: 'Corso', esami: 'Esami', lezioni: 'Lezioni', ore: 'Ore', ospedale: 'Ospedale' };
const PERCHE = {
  corso: 'Da qui arrivano gli esami e le lezioni. La coorte dice in che anno sei: l’anno passa da solo a settembre.',
  esami: 'Gli esami del tuo anno. Segna quelli che hai già superato: non entrano più nel piano. Puoi saltare questo passo.',
  lezioni: 'Le scarico da orari.units.it: togli quelle che non segui.',
  ore: 'Il piano mette lo studio solo dentro questi orari.',
  ospedale: 'Studiando guadagni MedlyPoints e costruisci il tuo ospedale. Scegli come ti vedranno gli amici.',
};

const impostazioni = () => ({ ...IMPOSTAZIONI_INIZIALI, ...leggi(CHIAVI.impostazioni, {}) });
const salva = (cambi) => scrivi(CHIAVI.impostazioni, { ...leggi(CHIAVI.impostazioni, {}), ...cambi });

const DETTAGLI_CORSI = { medicina: '6 anni · 360 CFU', odontoiatria: '6 anni · 360 CFU' };

// Corso e coorte, uguali nel setup e in Profilo › Corso e lezioni. L'anno non si sceglie: deriva dalla coorte e cambia a ottobre.
export function PassoCorso({ imp }) {
  const coorte = imp.coorte ?? '2025';
  const corso = (v) => {
    // nel setup l'anno si calcola dalla data; dopo, si tiene quello che il caricamento degli orari ha confermato
    const anno = imp.configurato ? imp.anno : (annoDaCoorte(coorte, oggiLocale(new Date())) ?? 1);
    salva({ corso: v, coorte, anno, seguiti: null, nonSeguiti: [] });
    aggiornaOrari();
  };
  return (
    <div className="grid gap-6">
      <div role="radiogroup" aria-labelledby="etichetta-corso" className="grid gap-2">
        <span id="etichetta-corso" className="text-[0.9rem] font-semibold text-testo-2">Corso di laurea</span>
        {Object.entries(CORSI).map(([valore, testo]) => {
          const scelto = imp.corso === valore;
          return (
            <button key={valore} type="button" role="radio" aria-checked={scelto} onClick={() => corso(valore)}
              className={`flex min-h-[68px] items-center gap-3 rounded-riga px-4 py-3 text-left transition-shadow ${scelto ? 'bg-tenue shadow-[inset_0_0_0_2px_var(--grafica)]' : 'bg-superficie-2'}`}>
              <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-full ${scelto ? 'bg-grafica text-su-azione' : 'bordo-sottile bg-superficie'}`} aria-hidden="true">
                {scelto && <span className="h-2.5 w-2.5 rounded-full bg-su-azione" />}
              </span>
              <span className="grid min-w-0">
                <span className="font-bold leading-tight">{testo}</span>
                <span className="text-dettaglio text-testo-3">{DETTAGLI_CORSI[valore]}</span>
              </span>
            </button>
          );
        })}
      </div>
      <div className="grid gap-2">
        <div role="radiogroup" aria-labelledby="etichetta-coorte" className="grid gap-2">
          <span id="etichetta-coorte" className="text-[0.9rem] font-semibold text-testo-2">Coorte</span>
          <button type="button" role="radio" aria-checked={coorte === '2025'} onClick={() => salva({ coorte: '2025' })}
            className={`flex min-h-12 items-center rounded-riga px-4 py-3 text-left font-bold transition-shadow ${coorte === '2025' ? 'bg-tenue shadow-[inset_0_0_0_2px_var(--grafica)]' : 'bg-superficie-2'}`}>
            2025/26
          </button>
        </div>
        {/* le coorte future non si scelgono ancora: una riga spenta, niente pulsanti */}
        <div className="flex min-h-12 items-center justify-between gap-3 rounded-riga bordo-sottile px-4 py-3 text-testo-3" aria-disabled="true">
          <span className="font-semibold">Altre coorti</span>
          <span className="text-dettaglio">In arrivo</span>
        </div>
      </div>
      <p className="text-dettaglio text-testo-3">Gli esami arrivano dal piano di studi 2025/26 di UniTS.</p>
    </div>
  );
}

// Esami dell'anno scelto: spuntati quelli già superati (salvati come nella pagina Esami, con la data di oggi).
export function PassoEsami({ imp }) {
  const chiave = `${imp.corso}|${imp.anno}`;
  const esami = pianiDi(imp).filter((e) => e.corso === imp.corso && e.anno === imp.anno);
  const superati = superatiDi(imp, chiave);
  return (
    <div className="grid gap-1">
      {esami.length ? esami.map((e) => (
        <Spunta key={e.nome} etichetta={nomeLeggibile(e.nome)} checked={superati.includes(e.nome)}
          onChange={(si) => {
            const attuali = leggi(CHIAVI.impostazioni, {});
            const nuovo = si ? segnaSuperato(attuali, chiave, e.nome, oggiLocale()) : togliSuperato(attuali, chiave, e.nome);
            salva({ superati: nuovo.superati, superatiQuando: nuovo.superatiQuando });
          }} />
      )) : <p className="text-dettaglio text-testo-3">Nessun esame per questo anno: puoi andare avanti.</p>}
    </div>
  );
}

export function PassoLezioni({ imp }) {
  const { inCorso, esito } = useStatoOrari();
  const orari = orariValidi();
  const insegnamenti = elencoInsegnamenti(orari?.lezioni ?? []);
  // segue tutto tranne le lezioni tolte (nonSeguiti); la vecchia lista dei seguiti vale finché non viene convertita
  const segue = (n) => !(imp.nonSeguiti ?? []).includes(n) && (!Array.isArray(imp.seguiti) || imp.seguiti.includes(n));
  const stato = inCorso ? 'Scarico le lezioni da orari.units.it…'
    : orari?.lezioni?.length ? (orari.etichetta && orari.messaggio ? `${orari.etichetta}: ${orari.messaggio}.` : `${orari.lezioni.length} ${orari.lezioni.length === 1 ? 'lezione scaricata' : 'lezioni scaricate'}.`)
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
          <p className="max-w-[68ch] pb-1 text-dettaglio text-testo-3">Togli la spunta a quelli che non segui: le loro lezioni non occuperanno la giornata. Qui ci sono le lezioni già pubblicate su orari.units.it: quelle del semestre dopo arrivano quando escono, e sono seguite da sole.</p>
          {insegnamenti.map((n) => (
            <Spunta key={n} etichetta={nomeLeggibile(n)} checked={segue(n)}
              onChange={(si) => {
                const base = migraSeguiti(imp, insegnamenti).nonSeguiti;
                salva({ seguiti: null, nonSeguiti: si ? base.filter((x) => x !== n) : [...new Set([...base, n])] });
              }} />
          ))}
        </section>
      ) : !inCorso && <p className="text-dettaglio text-testo-3">Puoi andare avanti lo stesso: le lezioni arrivano appena il sito risponde.</p>}
    </div>
  );
}

export function PassoOre({ imp, inProfilo = false }) {
  const scheda = inProfilo ? 'grid gap-3' : 'grid gap-3 rounded-scheda bg-superficie p-5 shadow-scheda';
  const g = { inizioMin: 480, fineMin: 1320, preparazioneMin: 60, preferenza: 'sera', ...(imp.giornata ?? {}) };
  const giornata = (cambi) => salva({ giornata: { ...(imp.giornata ?? {}), ...cambi } });
  const liberi = ORDINE_GIORNI.filter((d) => imp.oreStudio[d] === TUTTO).length;
  const totale = ORDINE_GIORNI.reduce((t, d) => t + (imp.oreStudio[d] === TUTTO ? 0 : imp.oreStudio[d] ?? 0), 0);
  const riepilogo = liberi === 7 ? 'Tutti i giorni senza limite' : `In tutto ${formatoDurata(totale * 60)} a settimana${liberi ? `, più ${liberi} ${liberi === 1 ? 'giorno' : 'giorni'} senza limite` : ''}`;
  const opzOre = SCELTE_ORE.map((h) => ({ valore: String(h), testo: etichettaOre(h) }));
  return (
    <div className={inProfilo ? 'grid gap-7' : 'grid gap-4'}>
      <section aria-labelledby="titolo-giornata" className={scheda}>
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
      <section aria-labelledby="titolo-pasti" className={scheda}>
        <h2 id="titolo-pasti" className="font-sans text-[1rem] font-bold tracking-normal">I tuoi pasti</h2>
        <p className="text-dettaglio text-testo-3">Conta solo quanto durano: queste ore si tolgono ogni giorno prima di contare quelle di studio, a qualunque ora tu mangi.</p>
        <div className="grid divide-y divide-linea">
          {Object.entries({ pranzo: 'Durata del pranzo', cena: 'Durata della cena' }).map(([fascia, etichetta]) => {
            const p = basePasti(imp)[fascia];
            const durata = p.aMin - p.daMin;
            const durate = [...new Set([0, 15, 30, 45, 60, 75, 90, 120, durata])].sort((x, y) => x - y);
            return (
              <Scelta key={fascia} inRiga etichetta={etichetta} valore={String(durata)} onCambia={(v) => salva(cambiaDurata(imp, fascia, Number(v)))}
                opzioni={durate.map((m) => ({ valore: String(m), testo: m ? formatoDurata(m) : 'Niente' }))} />
            );
          })}
        </div>
      </section>
      <section aria-labelledby="titolo-ore" className={scheda}>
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
    // le durate di pranzo e cena mostrate si salvano quando lo studente prosegue
    if (verso > 0 && passo === 'ore' && !leggi(CHIAVI.impostazioni, {}).pastiAbituali) salva({ pastiAbituali: basePasti(leggi(CHIAVI.impostazioni, {})) });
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

  const i = PASSI.indexOf(passo);
  const ultimo = passo === 'ospedale';
  // computer e iPad in orizzontale: tutto alto quanto lo schermo, colonna ferma e scorre solo la parte destra (su iPad
  // Safari l'altezza cambia con la barra degli indirizzi e la colonna "appiccicata" restava staccata dalla barra in basso)
  return (
        <div className="min-h-dvh desktop:fixed desktop:inset-0 desktop:grid desktop:min-h-0 desktop:grid-cols-[minmax(320px,400px)_1fr]">
      {/* computer: colonna scura con i passi in verticale */}
      <aside className="sempre-scuro relative isolate hidden overflow-hidden bg-fondo text-testo desktop:flex desktop:h-full desktop:flex-col desktop:gap-10 desktop:p-10" aria-label="Passi della configurazione">
        <div aria-hidden="true" className="pointer-events-none absolute left-1/2 top-[-120px] -z-10 h-[340px] w-[420px] -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,rgba(244,251,248,0.22),rgba(244,251,248,0)_70%)]" />
        <span className="inline-flex items-center gap-2"><Monogramma size={28} className="text-grafica" />
          <span className="text-[0.95rem] font-semibold tracking-[0.06em]">MEDLY<span className="text-marchio">MATE</span></span></span>
        <ol className="grid gap-1">
          {PASSI.map((p, k) => (
            <li key={p} aria-current={k === i ? 'step' : undefined} className={`flex gap-3 rounded-riga p-3 ${k === i ? 'bg-superficie' : ''}`}>
              <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-full font-display text-[0.95rem] font-bold ${k < i ? 'bg-grafica text-su-azione' : k === i ? 'bg-azione text-su-azione' : 'bordo-sottile text-testo-3'}`} aria-hidden="true">
                {k < i ? <Icona nome="spunta" size={16} /> : k + 1}
              </span>
              <span className="grid">
                <span className={`font-bold ${k > i ? 'text-testo-3' : ''}`}>{NOMI_PASSI[p]}</span>
                <span className="text-dettaglio text-testo-3">{PERCHE[p]}</span>
              </span>
            </li>
          ))}
        </ol>
        <p className="mt-auto text-dettaglio text-testo-3">Tutto si cambia anche dopo, dal Profilo.</p>
      </aside>

      <div className="flex min-h-dvh flex-col desktop:h-full desktop:min-h-0 desktop:overflow-y-auto desktop:overscroll-contain">
        <main className="gutter mx-auto grid w-full max-w-[600px] flex-1 content-start gap-6 pt-5 pb-8 desktop:pt-14">
          <header className="grid gap-5">
            <div className="flex items-center justify-between desktop:hidden">
              <span className="inline-flex items-center gap-2"><Monogramma size={26} className="text-grafica" />
                <span className="text-[0.95rem] font-semibold tracking-[0.06em]">MEDLY<span className="text-marchio">MATE</span></span></span>
              <span className="text-dettaglio font-semibold text-testo-3 numeri">Passo {n} di {PASSI.length}</span>
            </div>
            <ol className="grid gap-1.5 desktop:hidden" style={{ gridTemplateColumns: `repeat(${PASSI.length}, minmax(0, 1fr))` }} aria-label={`Passo ${n} di ${PASSI.length}`}>
              {PASSI.map((p, k) => (
                <li key={p} className="grid gap-1.5" aria-current={k === i ? 'step' : undefined}>
                  <span className={`h-1.5 rounded-full ${k <= i ? 'bg-grafica' : 'bg-traccia'}`} aria-hidden="true" />
                  <span className={`text-[0.75rem] font-semibold ${k === i ? 'text-testo' : 'text-testo-3'}`}>{NOMI_PASSI[p]}</span>
                </li>
              ))}
            </ol>
            <div className="grid gap-1.5">
              <span className="hidden text-dettaglio font-semibold text-testo-3 numeri desktop:block">Passo {n} di {PASSI.length}</span>
              <h1 id="titolo-passo" tabIndex={-1} className="text-titolo font-[650] outline-none">{TITOLI[passo]}</h1>
              <p className="text-[0.98rem] text-testo-2">{PERCHE[passo]}</p>
            </div>
          </header>
          {passo === 'ore' ? <PassoOre imp={imp} /> : (
            <section className="rounded-scheda bg-superficie p-5 shadow-scheda">
              {passo === 'corso' ? <PassoCorso imp={imp} /> : passo === 'esami' ? <PassoEsami imp={imp} /> : passo === 'lezioni' ? <PassoLezioni imp={imp} />
                : <ProfiloGioco profilo={cacheGiocatore().profilo} onFatto={() => vai(1)} idForm="form-profilo-gioco" senzaPulsanti />}
            </section>
          )}
        </main>
        {/* azioni sempre allo stesso posto, in basso */}
        <div className="vetro sticky bottom-0 z-10 border-t border-linea">
          <div className="gutter mx-auto flex w-full max-w-[600px] items-center justify-between gap-3 py-3 pb-[max(12px,env(safe-area-inset-bottom))]">
            {n > 1 ? <Pulsante variante="testo" className="!px-2" onClick={() => vai(-1)}><Icona nome="indietro" size={18} />Indietro</Pulsante> : <span />}
            <span className="flex items-center gap-1">
              {ultimo && <Pulsante variante="testo" onClick={() => { rimandaProfilo(); vai(1); }}>Salta</Pulsante>}
              {/* gli esami si salvano appena spuntati: Salta va avanti senza toccare nulla */}
              {passo === 'esami' && <Pulsante variante="testo" onClick={() => vai(1)}>Salta</Pulsante>}
              {ultimo
                // chiavi diverse: Avanti non diventa "Entra" durante il tocco (altrimenti il modulo partirebbe da solo)
                ? <Pulsante key="entra" type="submit" form="form-profilo-gioco">Entra in MedlyMate</Pulsante>
                : <Pulsante key="avanti" onClick={() => vai(1)} disabled={passo === 'lezioni' && inCorso}>Avanti<Icona nome="freccia" size={18} /></Pulsante>}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
