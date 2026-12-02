// Modifiche rapide di oggi: ora d'inizio, pasti (previsti dalle abitudini, modificabili per un giorno o "di solito"),
// impegni e uscite improvvise (gli stessi impegni personali del Profilo, qui anche per date future) e cambio di materia
// su un blocco ("oggi preferisco studiare…", "ho studiato altro"). Ogni modifica ricalcola il piano con lo stesso motore.
import { useState } from 'react';
import { AnimatePresence } from 'motion/react';
import { FASCE_PASTI, REGISTRAZIONI_MINIME, apprendimento, pastiDelGiorno, storicoPasti, modificaPastoOccasionale, modificaPastoRicorrente, rifiutaPasto } from '@core/abitudini.js';
import { modificaGiorno, togliEvento, aggiungiScelta, togliScelta, contaPer } from '@core/giorno.js';
import { nuoviRischi } from '@core/stato.js';
import { idBlocco } from '@core/oggi.js';
import { formatoDurata, orario } from '@core/testi.js';
import { Pulsante } from '../componenti/base.jsx';
import { Campo, Segmenti, Esito } from '../componenti/moduli.jsx';
import { Icona } from '../componenti/Icona.jsx';
import { Foglio } from '../componenti/Foglio.jsx';
import { Impegni } from '../componenti/ImpegniPersonali.jsx';
import { CHIAVI, leggi, scrivi } from '../dati/archivio.js';

const hhmm = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const minuti = (t) => { const x = /^(\d{1,2}):(\d{2})$/.exec(t ?? ''); return x ? Number(x[1]) * 60 + Number(x[2]) : NaN; };
const NOME = { pranzo: 'Pranzo', cena: 'Cena' };
const nuovoId = () => `e${Date.now().toString(36)}`;

function cambiaGiorno(oggi, fn) {
  const imp = leggi(CHIAVI.impostazioni, {});
  scrivi(CHIAVI.impostazioni, { ...imp, perGiorno: modificaGiorno(imp.perGiorno ?? {}, oggi, fn) });
}
// Pasto di un giorno: "solo oggi" è un'eccezione e non tocca le abitudini; "di solito" conta come una registrazione.
function scriviPasto(oggi, fascia, orarioNuovo, soloOggi) {
  const imp = leggi(CHIAVI.impostazioni, {});
  const id = nuovoId();
  const giorno = imp.perGiorno?.[oggi] ?? { eventi: [] };
  if (soloOggi) { cambiaGiorno(oggi, (g) => modificaPastoOccasionale(g, fascia, orarioNuovo, id)); return; }
  const r = modificaPastoRicorrente(imp, giorno, fascia, orarioNuovo, id);
  scrivi(CHIAVI.impostazioni, { ...imp, pastiStorico: r.pastiStorico, perGiorno: modificaGiorno(imp.perGiorno ?? {}, oggi, () => r.giorno) });
}

function FormPasto({ fascia, inizio, perDefault, onFatto }) {
  const [x, setX] = useState({ da: hhmm(inizio.daMin), a: hhmm(inizio.aMin), quando: perDefault });
  const [esito, setEsito] = useState(null);
  const [da0, da1] = FASCE_PASTI[fascia];
  const invia = (e) => {
    e.preventDefault();
    const daMin = minuti(x.da), aMin = minuti(x.a);
    if (!Number.isFinite(daMin) || !Number.isFinite(aMin) || aMin <= daMin) return setEsito({ errore: 'L’ora di fine deve venire dopo l’inizio' });
    if (daMin < da0 || daMin > da1) return setEsito({ errore: `${NOME[fascia]} inizia tra le ${orario(da0)} e le ${orario(da1)}` });
    scriviPasto(inizio.oggi, fascia, { daMin, aMin }, x.quando === 'oggi');
    onFatto();
  };
  return (
    <form onSubmit={invia} noValidate className="grid gap-3 rounded-riga p-3 bordo-sottile">
      <div className="grid grid-cols-2 gap-3">
        <Campo etichetta="Dalle" type="time" step={300} value={x.da} onChange={(e) => setX({ ...x, da: e.target.value })} />
        <Campo etichetta="Alle" type="time" step={300} value={x.a} onChange={(e) => setX({ ...x, a: e.target.value })} />
      </div>
      <Segmenti etichetta="Vale" valore={x.quando} onCambia={(v) => setX({ ...x, quando: v })}
        opzioni={[{ valore: 'oggi', testo: 'Solo oggi' }, { valore: 'solito', testo: 'Di solito' }]} />
      <p className="text-dettaglio text-testo-3">{x.quando === 'oggi' ? 'Un’eccezione di oggi: le tue abitudini non cambiano.' : 'Conta come una tua abitudine: MedlyMate la usa per prevedere i giorni dopo.'}</p>
      <Esito esito={esito} />
      <div className="flex flex-wrap gap-2"><Pulsante type="submit">Salva</Pulsante><Pulsante variante="testo" onClick={onFatto}>Annulla</Pulsante></div>
    </form>
  );
}

function PastiDiOggi({ d, oggi }) {
  const [modifica, setModifica] = useState(null); // fascia aperta
  const pasti = pastiDelGiorno(d.imp, oggi);
  const impara = apprendimento(storicoPasti(d.imp));
  const proposta = { pranzo: { daMin: 13 * 60, aMin: 13 * 60 + 45 }, cena: { daMin: 20 * 60, aMin: 20 * 60 + 45 } };
  return (
    <section aria-label="Pasti di oggi" className="grid gap-2">
      <h3 className="font-sans text-[0.95rem] font-bold tracking-normal">Pasti di oggi</h3>
      {Object.keys(FASCE_PASTI).map((fascia) => {
        const p = pasti.find((x) => x.fascia === fascia);
        const nome = NOME[fascia];
        const giornoNo = (d.imp.perGiorno?.[oggi]?.pastiNo ?? []).includes(fascia);
        const stato = impara[fascia];
        return (
          <div key={fascia} className="grid gap-2 border-b border-linea pb-2 last:border-0">
            <div className="flex items-center justify-between gap-3">
              <span className="grid min-w-0">
                <b>{nome} {p ? <span className="numeri font-normal text-testo-2">{orario(p.daMin)}–{orario(p.aMin)}</span> : <span className="font-normal text-testo-3">{giornoNo ? 'non oggi' : 'non in programma'}</span>}</b>
                <span className="text-dettaglio text-testo-3">
                  {p?.origine === 'previsto' ? 'Previsto dalle tue abitudini'
                    : p?.occasionale ? 'Solo oggi, le tue abitudini non cambiano'
                    : p ? 'Segnato per oggi'
                    : stato.mancano > 0 ? `MedlyMate impara i tuoi orari: ${stato.n} su ${REGISTRAZIONI_MINIME} registrazioni`
                    : 'Nessuna previsione per oggi'}
                </span>
              </span>
              <span className="flex shrink-0 gap-1">
                {p && <Pulsante variante="testo" className="!h-11" aria-label={`Cambia ${nome.toLowerCase()}`} onClick={() => setModifica(modifica === fascia ? null : fascia)}>Cambia</Pulsante>}
                {p?.origine === 'previsto' && <Pulsante variante="testo" className="!h-11" aria-label={`Non oggi, niente ${nome.toLowerCase()}`} onClick={() => cambiaGiorno(oggi, (g) => rifiutaPasto(g, fascia))}>Non oggi</Pulsante>}
                {p?.origine === 'del-giorno' && <Pulsante variante="testo" className="!h-11" aria-label={`Togli ${nome.toLowerCase()} di oggi`} onClick={() => cambiaGiorno(oggi, (g) => togliEvento(g, p.id))}>Togli</Pulsante>}
                {!p && <Pulsante variante="testo" className="!h-11" aria-label={`Aggiungi ${nome.toLowerCase()}`} onClick={() => setModifica(modifica === fascia ? null : fascia)}>Aggiungi</Pulsante>}
              </span>
            </div>
            {modifica === fascia && <FormPasto fascia={fascia} inizio={{ ...(p ?? proposta[fascia]), oggi }} perDefault={p ? 'oggi' : 'solito'} onFatto={() => setModifica(null)} />}
          </div>
        );
      })}
    </section>
  );
}

// Impegni di oggi: gli stessi del Profilo (tolti da lì), più gli eventi salvati con la versione precedente.
function ImpegniDiOggi({ d, oggi, oraMin }) {
  const [foglio, setFoglio] = useState(null);
  const eventi = (d.imp.perGiorno?.[oggi]?.eventi ?? []).filter((e) => e.tipo !== 'pasto');
  const impegniOggi = d.calcolo.occupazioni.filter((o) => o.data === oggi && o.tipo === 'impegno');
  const da = Math.ceil(oraMin / 15) * 15;
  const nomi = { pausa: 'Pausa', uscita: 'Uscita', impegno: 'Impegno' };
  return (
    <section aria-label="Impegni e uscite di oggi" className="grid gap-2">
      <h3 className="font-sans text-[0.95rem] font-bold tracking-normal">Impegni e uscite</h3>
      {(impegniOggi.length > 0 || eventi.length > 0) && (
        <ul className="m-0 grid list-none divide-y divide-linea p-0">
          {impegniOggi.map((o, i) => <li key={`i${i}`} className="py-1.5"><b>{o.titolo}</b> <span className="numeri text-testo-2">{orario(o.daMin)}–{o.aMin === 1440 ? '24:00' : orario(o.aMin)}</span> <span className="text-dettaglio text-testo-3">· in Profilo puoi toglierlo</span></li>)}
          {eventi.map((e) => (
            <li key={e.id} className="flex items-center justify-between gap-3 py-1.5">
              <span><b>{nomi[e.tipo] ?? 'Evento'}</b> <span className="numeri text-testo-2">{orario(e.daMin)}–{e.aMin === 1440 ? '24:00' : orario(e.aMin)}</span></span>
              <Pulsante variante="testo" className="!h-11" aria-label={`Togli ${e.tipo} delle ${orario(e.daMin)}`} onClick={() => cambiaGiorno(oggi, (g) => togliEvento(g, e.id))}>Togli</Pulsante>
            </li>
          ))}
        </ul>
      )}
      <div className="flex flex-wrap gap-2">
        <Pulsante variante="secondario" onClick={() => setFoglio({ da: hhmm(Math.min(da, 1380)), a: hhmm(Math.min(da + 60, 1410)), senzaMargine: false })}><Icona nome="piu" size={18} />Aggiungi un impegno</Pulsante>
        <Pulsante variante="secondario" onClick={() => setFoglio({ da: hhmm(Math.min(da, 1320)), a: hhmm(Math.min(da + 180, 1439)), senzaMargine: true })}>Uscita improvvisa</Pulsante>
      </div>
      <AnimatePresence>
        {foglio && (
          <Foglio titolo={foglio.senzaMargine ? 'Uscita improvvisa' : 'Nuovo impegno'} onChiudi={() => setFoglio(null)}>
            <p className="text-dettaglio text-testo-3">È un impegno personale come quelli del Profilo: lo studio si ricalcola attorno. Per un altro giorno scegli «Una volta sola» e la data.</p>
            <Impegni imp={d.imp} oggi={oggi} inizio={{ data: oggi, ...foglio }} />
          </Foglio>
        )}
      </AnimatePresence>
    </section>
  );
}

export function OggiCambia({ d, oggi, oraMin }) {
  const giorno = d.imp.perGiorno?.[oggi] ?? {};
  const base = d.calcolo.opzioni.inizioMin ?? 480;
  const inizio = Number.isFinite(giorno.inizioMin) ? giorno.inizioMin : base;
  return (
    <details className="group rounded-scheda bg-superficie shadow-scheda" open={Boolean(giorno.eventi?.length || Number.isFinite(giorno.inizioMin)) || undefined}>
      <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 px-4">
        <span className="grid">
          <span className="font-bold">Oggi cambia qualcosa?</span>
          <span className="text-dettaglio text-testo-3">Ora d’inizio, pasti, impegni e uscite</span>
        </span>
        <Icona nome="freccia" size={18} className="rotate-90 text-testo-3 transition-transform group-open:-rotate-90" />
      </summary>
      <div className="grid gap-5 border-t border-linea p-4">
        <div className="grid gap-2">
          <div className="flex flex-wrap items-end gap-2">
            <Campo className="w-[150px]" etichetta="Oggi inizio a studiare alle" type="time" step={300} value={hhmm(inizio)}
              onChange={(e) => { const m = minuti(e.target.value); if (Number.isFinite(m)) cambiaGiorno(oggi, (g) => ({ ...g, inizioMin: m })); }} />
            <Pulsante variante="secondario" onClick={() => cambiaGiorno(oggi, (g) => ({ ...g, inizioMin: Math.ceil(oraMin / 5) * 5 }))}>Adesso</Pulsante>
          </div>
          {Number.isFinite(giorno.inizioMin) && (
            <div><Pulsante variante="testo" className="!px-0" onClick={() => cambiaGiorno(oggi, ({ inizioMin: _x, ...g }) => g)}>Come al solito ({hhmm(base)})</Pulsante></div>
          )}
        </div>
        <PastiDiOggi d={d} oggi={oggi} />
        <ImpegniDiOggi d={d} oggi={oggi} oraMin={oraMin} />
      </div>
    </details>
  );
}

// Foglio "Cambia materia" su un blocco di oggi.
export function CambiaMateria({ a, d, oggi, onChiudi }) {
  const nome = new Map(d.calcolo.esami.map((e) => [e.id, d.esami.find((r) => r.id === e.id)?.nome ?? e.id]));
  const candidati = d.calcolo.conData.filter((e) => e.data > oggi && e.id !== a.esameId).map((e) => ({ esameId: e.id, nome: nome.get(e.id) }));
  // "Oggi preferisco studiare…" vale per tutto il blocco; "ho studiato altro" per questa sessione.
  const minutiBlocco = d.calcolo.piano.blocchi.filter((b) => idBlocco(b) === (a.blocco ?? a.id)).reduce((t, b) => t + b.minuti, 0) || a.minuti;
  const effetto = (esameId) => {
    const rischi = nuoviRischi(d.calcolo.piano, d.calcolo.simula({ esameId, minuti: minutiBlocco }));
    if (!rischi.length) return 'Nessun esame va a rischio';
    return `Attenzione: così ${rischi.map((r) => `${nome.get(r.esameId)} va a rischio di ${formatoDurata(Math.round(r.mancantiMin / 15) * 15 || r.mancantiMin)}`).join(', ')}`;
  };
  const contato = d.fatti[a.id]?.esameId && d.fatti[a.id].esameId !== a.esameId ? nome.get(d.fatti[a.id].esameId) : null;
  const studiato = a.fatto ? [{ esameId: a.esameId, nome: a.esame }, ...candidati] : candidati;
  const Voce = ({ titolo, sotto, onClick }) => (
    <li><button type="button" onClick={onClick} className="grid min-h-14 w-full gap-0.5 rounded-2xl px-3 py-2 text-left hover:bg-superficie-2">
      <span className="font-bold">{titolo}</span><span className="text-dettaglio text-testo-3">{sotto}</span>
    </button></li>
  );
  return (
    <Foglio titolo={a.fatto ? (contato ? `Contato per ${contato}` : 'Ho studiato altro') : 'Cambia materia'} onChiudi={onChiudi}>
      <p className="text-dettaglio text-testo-3">{a.esame} · {a.etichetta} · {formatoDurata(a.minuti)} in questa sessione{minutiBlocco > a.minuti ? `, ${formatoDurata(minutiBlocco)} oggi in tutto` : ''}</p>
      {a.tipo === 'scelto' && !a.fatto && (
        <Pulsante variante="secondario" onClick={() => { cambiaGiorno(oggi, (g) => togliScelta(g, a.esameId)); onChiudi(); }}>Annulla la scelta</Pulsante>
      )}
      {!a.fatto && candidati.length > 0 && (
        <section className="grid gap-1">
          <h3 className="font-sans text-[0.95rem] font-bold tracking-normal">Oggi preferisco studiare</h3>
          <ul className="m-0 grid list-none p-0">
            {candidati.map((c) => <Voce key={c.esameId} titolo={c.nome} sotto={effetto(c.esameId)} onClick={() => { cambiaGiorno(oggi, (g) => aggiungiScelta(g, c.esameId, minutiBlocco)); onChiudi(); }} />)}
          </ul>
        </section>
      )}
      {studiato.length > 0 && (
        <section className="grid gap-1">
          <h3 className="font-sans text-[0.95rem] font-bold tracking-normal">{a.fatto ? 'In realtà ho studiato' : 'Ho già studiato altro'}</h3>
          <ul className="m-0 grid list-none p-0">
            {studiato.map((c) => <Voce key={c.esameId} titolo={c.nome} sotto={a.fatto ? 'Conta queste ore per questo esame' : 'Segna come fatto e conta le ore per questo esame'}
              onClick={() => { scrivi(CHIAVI.fatti, contaPer(leggi(CHIAVI.fatti, {}), a.id, c.esameId, d.fatti[a.id]?.minuti ?? a.minuti, oggi)); onChiudi(); }} />)}
          </ul>
        </section>
      )}
      {!candidati.length && <p className="text-[0.92rem] text-testo-2">Non ci sono altri esami in programma tra cui scegliere.</p>}
    </Foglio>
  );
}

export function useCambiaMateria() {
  const [blocco, setBlocco] = useState(null);
  const foglio = (d, oggi) => (
    <AnimatePresence>{blocco && <CambiaMateria key={blocco.id} a={blocco} d={d} oggi={oggi} onChiudi={() => setBlocco(null)} />}</AnimatePresence>
  );
  return { apri: setBlocco, foglio };
}
