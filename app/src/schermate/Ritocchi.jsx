// Modifiche rapide di oggi (ora d'inizio, pause, pasti, uscite) e cambio di materia su un blocco
// ("oggi preferisco studiare…", "ho studiato altro"). Ogni modifica ricalcola il piano con lo stesso motore.
import { useState } from 'react';
import { AnimatePresence } from 'motion/react';
import { pastiAbituali, rifiutaPasto } from '@core/abitudini.js';
import { modificaGiorno, aggiungiEvento, togliEvento, aggiungiScelta, togliScelta, contaPer } from '@core/giorno.js';
import { nuoviRischi } from '@core/stato.js';
import { idBlocco } from '@core/oggi.js';
import { formatoDurata, orario } from '@core/testi.js';
import { Pulsante } from '../componenti/base.jsx';
import { Campo, Segmenti, Esito } from '../componenti/moduli.jsx';
import { Icona } from '../componenti/Icona.jsx';
import { Foglio } from '../componenti/Foglio.jsx';
import { CHIAVI, leggi, scrivi } from '../dati/archivio.js';

const hhmm = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const minuti = (t) => { const x = /^(\d{1,2}):(\d{2})$/.exec(t ?? ''); return x ? Number(x[1]) * 60 + Number(x[2]) : NaN; };
const TIPI = [['pausa', 'Pausa'], ['pasto', 'Pasto'], ['uscita', 'Uscita']];

function cambiaGiorno(oggi, fn) {
  const imp = leggi(CHIAVI.impostazioni, {});
  scrivi(CHIAVI.impostazioni, { ...imp, perGiorno: modificaGiorno(imp.perGiorno ?? {}, oggi, fn) });
}

// Proposta dai giorni passati: "Di solito pranzi dalle 13:00 alle 13:45". Niente cambia finché non tocchi Aggiungi.
export function PastiAbituali({ d, oggi, oraMin }) {
  const proposte = pastiAbituali(d.imp.perGiorno ?? {}, oggi, oraMin);
  if (!proposte.length) return null;
  return proposte.map((p) => {
    const quando = `dalle ${orario(p.daMin)} alle ${orario(p.aMin)}`;
    const verbo = p.pasto === 'pranzo' ? 'pranzi' : 'ceni';
    return (
      <section key={p.pasto} aria-label={`Proposta: ${p.pasto}`} className="grid gap-3 rounded-scheda bg-superficie p-4 shadow-scheda">
        <div className="grid gap-0.5">
          <p className="font-bold">Di solito {verbo} {quando}</p>
          <p className="text-dettaglio text-testo-3">L’hai segnato {p.giorni} volte negli ultimi 7 giorni. Lo aggiungo a oggi? Lo studio si ricalcola attorno.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Pulsante className="!h-11" aria-label={`Aggiungi ${p.pasto} ${quando}`}
            onClick={() => cambiaGiorno(oggi, (g) => aggiungiEvento(g, { tipo: 'pasto', daMin: p.daMin, aMin: p.aMin }, `e${Date.now().toString(36)}`).giorno)}>
            Aggiungi
          </Pulsante>
          <Pulsante variante="testo" className="!h-11" aria-label={`Non oggi, niente ${p.pasto} ${quando}`}
            onClick={() => cambiaGiorno(oggi, (g) => rifiutaPasto(g, p.pasto))}>
            Non oggi
          </Pulsante>
        </div>
      </section>
    );
  });
}

export function OggiCambia({ d, oggi, oraMin }) {
  const giorno = d.imp.perGiorno?.[oggi] ?? {};
  const base = d.calcolo.opzioni.inizioMin ?? 480;
  const fineMin = d.calcolo.opzioni.fineMin ?? 1320;
  const da = Math.ceil(Math.max(oraMin, base) / 15) * 15;
  const [x, setX] = useState({ tipo: 'pausa', da: hhmm(Math.min(da, fineMin - 30)), a: hhmm(Math.min(da + 30, fineMin)) });
  const [esito, setEsito] = useState(null);
  const inizio = Number.isFinite(giorno.inizioMin) ? giorno.inizioMin : base;
  const aggiungi = (e) => {
    e.preventDefault();
    const evento = { tipo: x.tipo, daMin: minuti(x.da), aMin: x.a === '00:00' || x.a === '23:59' ? 1440 : minuti(x.a) };
    let errore = null;
    cambiaGiorno(oggi, (g) => { const r = aggiungiEvento(g, evento, `e${Date.now().toString(36)}`); errore = r.errore; return r.giorno; });
    setEsito(errore ? { errore } : { ok: `${TIPI.find(([t]) => t === x.tipo)[1]} aggiunta: lo studio di oggi è ricalcolato` });
  };
  return (
    <details className="group rounded-scheda bg-superficie shadow-scheda" open={Boolean(giorno.eventi?.length || Number.isFinite(giorno.inizioMin)) || undefined}>
      <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 px-4">
        <span className="grid">
          <span className="font-bold">Oggi cambia qualcosa?</span>
          <span className="text-dettaglio text-testo-3">Ora d’inizio, pause, pasti, uscite</span>
        </span>
        <Icona nome="freccia" size={18} className="rotate-90 text-testo-3 transition-transform group-open:-rotate-90" />
      </summary>
      <div className="grid gap-4 border-t border-linea p-4">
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
        {giorno.eventi?.length > 0 && (
          <ul className="m-0 grid list-none divide-y divide-linea p-0">
            {giorno.eventi.map((e) => (
              <li key={e.id} className="flex items-center justify-between gap-3 py-1.5">
                <span><b>{TIPI.find(([t]) => t === e.tipo)?.[1] ?? (e.tipo === 'impegno' ? 'Impegno' : 'Evento')}</b> <span className="text-testo-2 numeri">{orario(e.daMin)}–{e.aMin === 1440 ? '24:00' : orario(e.aMin)}</span></span>
                <Pulsante variante="testo" className="!h-11" aria-label={`Togli ${e.tipo} delle ${orario(e.daMin)}`} onClick={() => { cambiaGiorno(oggi, (g) => togliEvento(g, e.id)); setEsito(null); }}>Togli</Pulsante>
              </li>
            ))}
          </ul>
        )}
        <form onSubmit={aggiungi} noValidate className="grid gap-3">
          <Segmenti etichetta="Aggiungi a oggi" valore={x.tipo} onCambia={(v) => setX({ ...x, tipo: v })} opzioni={TIPI.map(([valore, testo]) => ({ valore, testo }))} />
          <div className="grid grid-cols-2 gap-3">
            <Campo etichetta="Dalle" type="time" step={300} value={x.da} onChange={(e) => setX({ ...x, da: e.target.value })} />
            <Campo etichetta="Alle" type="time" step={300} value={x.a} onChange={(e) => setX({ ...x, a: e.target.value })} />
          </div>
          <Esito esito={esito} />
          <div><Pulsante type="submit">Aggiungi</Pulsante></div>
        </form>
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
