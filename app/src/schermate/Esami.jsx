// Esami nel Planner: per ogni insegnamento del proprio anno le ore (fatto, nel piano, mancante), gli appelli
// con il verdetto di fattibilità e la scelta di quale dare. Semestre e moduli vengono dal piano di studi ufficiale:
// lo studente può solo unire i moduli che si fanno lo stesso giorno (o separarli di nuovo).
import { createContext, useContext, useId, useState } from 'react';
import { PulsanteFocus } from '../componenti/AvvioFocus.jsx';
import piani from '@dati-piani';
import { formatoDurata, dataLunga, nomeLeggibile } from '@core/testi.js';
import { aggiungiAppello, scegliAppello, togliAppello } from '@core/appelli.js';
import { gruppiModuli, idGruppo, cfuGruppo, cfuPraticiGruppo, unisciModuli, separaGruppo, appelliDopoUnione } from '@core/moduli.js';
import { semestreDi, periodiDaCorsi } from '@core/semestri.js';
import { impostaGiaStudiato, giaStudiato } from '@core/giorno.js';
import { superatiDi } from '@core/superati.js';
import { registraEsito, annullaEsito, dopoEsito, esitoDi, corona, media, VOTI } from '@core/esiti.js';
import { Corona } from '../componenti/Corona.jsx';
import { Programma } from '../componenti/Programma.jsx';
import { StimaOre } from '../componenti/StimaOre.jsx';
import { useAppelliAmici } from '../dati/appelliamici.js';
import { proposteAmici } from '@core/appelliamici.js';

const Proposte = createContext(new Map()); // date degli appelli proposte dagli amici, per esame
import { usePercorso } from '../dati/percorso.js';
import { Timbri, LivelloEsame } from '../componenti/Percorso.jsx';
import { Pulsante, BarraTreParti, Sigillo, Badge } from '../componenti/base.jsx';
import { Esito, Scelta } from '../componenti/moduli.jsx';
import { Foglio } from '../componenti/Foglio.jsx';
import { AnimatePresence } from 'motion/react';
import { Collassabile } from '../componenti/Collassabile.jsx';
import { Chevron } from '../componenti/Chevron.jsx';
import { Icona } from '../componenti/Icona.jsx';
import { CHIAVI, leggi, scrivi } from '../dati/archivio.js';

const ore = (min) => (min < 8 ? '0 h' : formatoDurata(Math.round(min / 15) * 15));
const cfu = (n) => String(n).replace('.', ',');
const quando = (n) => (n === 0 ? 'oggi' : n === 1 ? 'domani' : `tra ${n} giorni`);
const CAMPO = 'campo h-11 rounded-campo px-3 text-[0.95rem] outline-none focus:shadow-[inset_0_0_0_2px_var(--grafica)]';

function salvaAppelli(chiave, nuovi) {
  const tutti = leggi(CHIAVI.appelli, {});
  scrivi(CHIAVI.appelli, { ...tutti, [chiave]: nuovi });
}

function Appelli({ e, chiave, oggi }) {
  const [data, setData] = useState('');
  const [nuovo, setNuovo] = useState(false); // il campo per una data nuova si apre a richiesta
  const [esito, setEsito] = useState(null);
  const tutti = () => leggi(CHIAVI.appelli, {})[chiave] ?? {};
  const aggiungi = (ev) => {
    ev.preventDefault();
    const r = aggiungiAppello(tutti(), e.id, data, oggi);
    if (r.appelli !== tutti()) salvaAppelli(chiave, r.appelli);
    setEsito(r.esito);
    if (!r.esito.errore) { setData(''); setNuovo(false); }
  };
  const idEsito = `esito-${e.id.replace(/[^a-z0-9]+/gi, '-')}`;
  const proposte = useContext(Proposte).get(e.id) ?? [];
  const daAmici = (d) => {
    const r = aggiungiAppello(tutti(), e.id, d, oggi);
    if (r.appelli !== tutti()) salvaAppelli(chiave, r.appelli);
    setEsito(r.esito);
  };
  return (
    <div className="grid gap-2">
      {proposte.length > 0 && (
        <ul aria-label="Appelli proposti dagli amici" className="m-0 grid list-none gap-1.5 p-0">
          {proposte.map((x) => (
            <li key={x.data} className="flex items-center gap-2 rounded-riga py-1.5 pl-3 pr-1 shadow-[inset_0_0_0_1.5px_var(--linea)] [border-style:dashed]">
              <Icona nome="amici" size={18} className="shrink-0 text-testo-3" />
              <div className="grid min-w-0 flex-1">
                <span className="font-display text-[1rem] font-semibold numeri">{dataLunga(x.data)}</span>
                <span className="truncate text-dettaglio text-testo-3">Inserito da {x.nomi.join(', ')}</span>
              </div>
              <Pulsante variante="secondario" className="!h-11 !px-4 !text-[0.85rem]" aria-label={`Aggiungi l’appello del ${dataLunga(x.data)} di ${e.nome}, proposto da ${x.nomi.join(', ')}`} onClick={() => daAmici(x.data)}>Aggiungi</Pulsante>
            </li>
          ))}
        </ul>
      )}
      {e.appelli.length > 0 && (
        <ul className="m-0 grid list-none gap-1.5 p-0">
          {e.appelli.map((a) => (
            <li key={a.data} className={`flex items-center gap-2 rounded-riga py-1.5 pl-3 pr-1 ${a.scelto ? 'bg-tenue' : 'bordo-sottile'}`}>
              <div className="grid min-w-0 flex-1">
                <span className="font-display text-[1rem] font-semibold numeri">{dataLunga(a.data)}</span>
                <span className={`text-dettaglio font-semibold ${!a.ok ? 'text-recupero' : a.blocca.length ? 'text-recupero' : 'text-testo-3'}`}>{a.testo}</span>
              </div>
              <Pulsante variante={a.scelto ? 'principale' : 'secondario'} className="!h-11 !px-4 !text-[0.85rem]" aria-pressed={a.scelto}
                aria-label={`${a.scelto ? 'Appello scelto, tocca per toglierlo' : 'Scegli l’appello'} del ${dataLunga(a.data)} per ${e.nome}`}
                onClick={() => { salvaAppelli(chiave, scegliAppello(tutti(), e.id, a.data)); setEsito(null); }}>
                {a.scelto ? <><Icona nome="spunta" size={16} />Scelto</> : 'Scegli'}
              </Pulsante>
              <button type="button" onClick={() => { salvaAppelli(chiave, togliAppello(tutti(), e.id, a.data)); setEsito(null); }}
                className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-testo-3 hover:text-recupero" aria-label={`Togli l’appello del ${dataLunga(a.data)} di ${e.nome}`}>
                <Icona nome="chiudi" size={18} />
              </button>
            </li>
          ))}
        </ul>
      )}
      {!nuovo ? (
        <div>{e.appelli.length > 0
          ? <Pulsante variante="testo" className="!h-11 !px-1" onClick={() => setNuovo(true)}><Icona nome="piu" size={18} />Aggiungi un appello</Pulsante>
          : <Pulsante variante="secondario" className="!h-11" onClick={() => setNuovo(true)} aria-label={`Aggiungi la data di un appello di ${e.nome}`}><Icona nome="calendario" size={18} />Aggiungi la data</Pulsante>}</div>
      ) : (
      <form onSubmit={aggiungi} noValidate className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-0 flex-1">
          <input type="date" value={data} onChange={(ev) => setData(ev.target.value)} min={oggi} className={`${CAMPO} w-full`}
            aria-label={`Data del nuovo appello di ${e.nome}`} aria-describedby={idEsito} />
          <Icona nome="calendario" size={20} className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-testo-3" />
        </div>
        <Pulsante type="submit" variante="secondario" className="!h-11">Aggiungi appello</Pulsante>
      </form>
      )}
      <Esito id={idEsito} esito={esito} />
    </div>
  );
}

// Ore già studiate prima di usare l'app (o fuori dal piano): contano come studio fatto e il piano ricalcola il resto.
function GiaStudiato({ e, oggi }) {
  const attuali = giaStudiato(leggi(CHIAVI.fatti, {}), e.id) / 60;
  const [testo, setTesto] = useState(attuali ? String(attuali).replace('.', ',') : '');
  const [esito, setEsito] = useState(null);
  const id = `gia-${e.id.replace(/[^a-z0-9]+/gi, '-')}`;
  const salva = (ev) => {
    ev.preventDefault();
    const ore = testo.trim() === '' ? 0 : Number(testo.trim().replace(',', '.'));
    const r = impostaGiaStudiato(leggi(CHIAVI.fatti, {}), e.id, ore, oggi);
    if (r.errore) { setEsito({ errore: r.errore }); return; }
    scrivi(CHIAVI.fatti, r.fatti);
    setEsito({ ok: ore ? `${formatoDurata(ore * 60)} segnate come già studiate: il piano è ricalcolato` : 'Ore già studiate tolte' });
  };
  return (
    <details className="group rounded-riga bordo-sottile" open={attuali > 0 || undefined}>
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-2 px-3 text-[0.9rem] font-semibold text-testo-2">
        {attuali > 0 ? `Già studiato prima: ${formatoDurata(attuali * 60)}` : 'Hai già studiato per questo esame?'}
        <Icona nome="freccia" size={16} className="rotate-90 transition-transform group-open:-rotate-90" />
      </summary>
      <form onSubmit={salva} noValidate className="grid gap-2 border-t border-linea p-3">
        <p id={`${id}-aiuto`} className="text-dettaglio text-testo-3">
          Le ore che hai già studiato contano come fatte e il piano pianifica solo il resto. Se non ti senti ancora preparato, metti un po’ meno di quanto pensi; se ti senti pronto, un po’ di più.
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor={id} className="text-[0.9rem]">Ore già studiate</label>
          <input id={id} value={testo} onChange={(ev) => { setTesto(ev.target.value); setEsito(null); }} inputMode="decimal" placeholder="0"
            aria-describedby={`${id}-aiuto`} className={`${CAMPO} w-24 numeri`} />
          <Pulsante type="submit" variante="secondario" className="!h-11">Salva</Pulsante>
        </div>
        <Esito esito={esito} />
      </form>
    </details>
  );
}

const virgola = (n) => String(n).replace('.', ',');
const testoVoto = (x) => (x?.voto == null ? null : x.lode ? '30 e lode' : String(x.voto));
const OPZIONI_VOTO = [{ valore: '', testo: 'Senza voto (idoneità)' }, ...VOTI.map((v) => ({ valore: String(v), testo: String(v) })), { valore: 'lode', testo: '30 e lode' }];
const ESITI_TESTO = { superato: 'Superato', 'non-superato': 'Non superato', 'non-presentato': 'Non sono andato' };

// Com'è andato l'appello: superato (con il voto, facoltativo e visibile solo allo studente), non superato o saltato.
// Dal giorno dell'appello scelto; "soloSuperato" per chi l'ha già superato prima (bottone "Ho superato l'esame").
// la stima del MPE nel momento dell'esito: versione, ore del modello (senza profilo), profilo e ore studiate
const istantanea = (e) => (e.stima ? {
  versione: e.stima.versione, oreConsigliate: Math.round((e.stima.ore.consigliate / (e.stima.fattore || 1)) * 10) / 10,
  fattore: e.stima.fattore ?? 1, oreFatte: Math.round(((e.studiateMin ?? 0) / 60) * 10) / 10,
} : null);

function FormEsito({ id, nome, chiave, data, soloSuperato = false, onAnnulla, stima = null }) {
  const [esito, setEsito] = useState(soloSuperato ? 'superato' : null);
  const [voto, setVoto] = useState('');
  const [errore, setErrore] = useState(null);
  const salva = () => {
    const r = registraEsito(leggi(CHIAVI.impostazioni, {}), chiave, id, { data, esito, voto: voto === 'lode' ? 30 : voto || null, lode: voto === 'lode', stima });
    if (r.errore) { setErrore(r.errore); return; }
    scrivi(CHIAVI.impostazioni, r.imp);
    const app = leggi(CHIAVI.appelli, {})[chiave] ?? {};
    const dopo = dopoEsito(app, id, data, esito);
    if (dopo !== app) salvaAppelli(chiave, dopo);
  };
  return (
    <div role="group" aria-label={soloSuperato ? `${nomeLeggibile(nome)} superato` : `Esito dell’appello del ${dataLunga(data)}`} className="grid gap-3 rounded-riga bg-tenue p-3">
      <p className="text-[0.95rem] font-semibold text-testo">{soloSuperato ? <>Hai superato <b>{nomeLeggibile(nome)}</b>?</> : `Com’è andato l’appello del ${dataLunga(data)}?`}</p>
      {!soloSuperato && (
        <div role="radiogroup" aria-label="Esito" className="flex flex-wrap gap-2">
          {Object.entries(ESITI_TESTO).map(([valore, testo]) => (
            <button key={valore} type="button" role="radio" aria-checked={esito === valore} onClick={() => { setEsito(valore); setErrore(null); }}
              className={`inline-flex h-11 items-center gap-1.5 rounded-full px-4 text-[0.9rem] font-bold transition-colors ${esito === valore ? 'bg-azione text-su-azione' : 'bg-superficie text-testo-2 bordo-sottile'}`}>
              {esito === valore && <Icona nome="spunta" size={16} />}{testo}
            </button>
          ))}
        </div>
      )}
      {esito === 'superato' && (
        <div className="grid gap-1">
          <Scelta etichetta="Voto (facoltativo)" valore={voto} onCambia={setVoto} opzioni={OPZIONI_VOTO} />
          <p className="text-dettaglio text-testo-3">Il voto lo vedi solo tu: non va nel profilo di gioco né in classifica. L’esame esce dal piano e la corona prende una foglia.</p>
        </div>
      )}
      {esito && esito !== 'superato' && (
        <p className="text-dettaglio text-testo-3">L’esame resta nel piano: scegli o aggiungi il prossimo appello e il piano ricalcola le ore. Le ore già studiate restano.</p>
      )}
      {errore && <p role="alert" className="text-dettaglio font-semibold text-recupero">{errore}</p>}
      <div className="flex flex-wrap gap-2">
        <Pulsante disabled={!esito} onClick={salva}>{esito === 'superato' ? <><Icona nome="spunta" size={18} />Segna superato</> : 'Salva'}</Pulsante>
        {onAnnulla && <Pulsante variante="testo" onClick={onAnnulla}>Annulla</Pulsante>}
      </div>
    </div>
  );
}

// "Ho superato l'esame" per un esame già dato (anche prima di usare l'app): con il voto, se lo si vuole segnare
function SegnaSuperato({ nome, chiave, oggi }) {
  const [chiedi, setChiedi] = useState(false);
  if (!chiedi) return <div><Pulsante variante="secondario" onClick={() => setChiedi(true)}><Icona nome="spunta" size={18} />Ho superato l’esame</Pulsante></div>;
  return <FormEsito id={nome} nome={nome} chiave={chiave} data={oggi} soloSuperato onAnnulla={() => setChiedi(false)} />;
}

// Esami degli anni prima (la pagina mostra solo l'anno impostato): si segnano superati, con il voto se si vuole,
// e la corona prende le loro foglie. La data dell'esame non serve: vale quella in cui si segna.
function RigaAnnoPrima({ e, oggi }) {
  const chiave = `${e.corso}|${e.anno}`;
  const imp = leggi(CHIAVI.impostazioni, {});
  const fatto = superatiDi(imp, chiave).includes(e.nome);
  const [apri, setApri] = useState(false);
  const [voto, setVoto] = useState('');
  const voto0 = testoVoto(esitoDi(imp, chiave, e.nome));
  const salva = () => {
    const r = registraEsito(leggi(CHIAVI.impostazioni, {}), chiave, e.nome, { data: oggi, esito: 'superato', voto: voto === 'lode' ? 30 : voto || null, lode: voto === 'lode' });
    if (!r.errore) { scrivi(CHIAVI.impostazioni, r.imp); setApri(false); setVoto(''); }
  };
  return (
    <li className={`grid gap-2 rounded-riga p-2 pl-3 ${fatto ? 'bg-tenue' : 'bordo-sottile'}`}>
      <div className="flex min-h-11 items-center gap-2">
        <span className="grid min-w-0 flex-1">
          <span className="text-[0.92rem] font-semibold leading-snug">{nomeLeggibile(e.nome)}</span>
          <span className="text-dettaglio text-testo-3 numeri">{cfu(e.cfu)} CFU{fatto ? ` · superato${voto0 ? ` con ${voto0}` : ''}` : ''}</span>
        </span>
        {fatto
          ? <Pulsante variante="testo" className="!h-11 !px-3 !text-[0.85rem]" aria-label={`Togli ${nomeLeggibile(e.nome)} dai superati`} onClick={() => scrivi(CHIAVI.impostazioni, annullaEsito(leggi(CHIAVI.impostazioni, {}), chiave, e.nome))}>Togli</Pulsante>
          : !apri && <Pulsante variante="secondario" className="!h-11 !px-4 !text-[0.85rem]" aria-label={`Segna ${nomeLeggibile(e.nome)} superato`} onClick={() => setApri(true)}><Icona nome="spunta" size={16} />Superato</Pulsante>}
      </div>
      {apri && !fatto && (
        <div className="flex flex-wrap items-end gap-2">
          <div className="min-w-[160px] flex-1"><Scelta etichetta="Voto (facoltativo)" valore={voto} onCambia={setVoto} opzioni={OPZIONI_VOTO} /></div>
          <Pulsante className="!h-11" onClick={salva}>Salva</Pulsante>
          <Pulsante variante="testo" className="!h-11" onClick={() => setApri(false)}>Annulla</Pulsante>
        </div>
      )}
    </li>
  );
}

function FoglioAnniPrima({ imp, oggi, onChiudi }) {
  const anni = [...new Set(piani.filter((e) => e.corso === imp.corso && e.anno < imp.anno).map((e) => e.anno))].sort();
  return (
    <Foglio titolo="Esami degli anni prima" onChiudi={onChiudi}>
      <p className="text-[0.92rem] text-testo-2">Segna quelli che hai già superato: ognuno accende una foglia della corona. Il voto è facoltativo e lo vedi solo tu.</p>
      {anni.map((a) => {
        const del = piani.filter((e) => e.corso === imp.corso && e.anno === a);
        const n = del.filter((e) => superatiDi(imp, `${imp.corso}|${a}`).includes(e.nome)).length;
        return (
          <section key={a} aria-labelledby={`anno-prima-${a}`} className="grid gap-2">
            <h3 id={`anno-prima-${a}`} className="flex items-baseline justify-between gap-2 font-sans text-[1rem] font-bold">{a}° anno<span className="text-dettaglio font-semibold text-testo-3 numeri">{n} su {del.length}</span></h3>
            <ul className="m-0 grid list-none gap-1.5 p-0">{del.map((e) => <RigaAnnoPrima key={e.nome} e={e} oggi={oggi} />)}</ul>
          </section>
        );
      })}
    </Foglio>
  );
}

// Date degli appelli con gli amici dello stesso corso e anno: solo esame e data, solo se lo scegli
function AppelliConAmici({ imp, condividi }) {
  const cambia = (v) => scrivi(CHIAVI.impostazioni, { ...leggi(CHIAVI.impostazioni, {}), condividiAppelli: v });
  return (
    <label className="flex cursor-pointer items-center justify-between gap-4 rounded-scheda bg-superficie p-4 shadow-scheda">
      <span className="grid gap-0.5">
        <span className="font-bold">Appelli con gli amici del {imp.anno}° anno</span>
        <span className="text-dettaglio text-testo-3">Condividi solo esame e data degli appelli che inserisci; in cambio vedi quelli dei tuoi amici e li aggiungi con un tocco.</span>
      </span>
      <input type="checkbox" role="switch" checked={condividi} onChange={(e) => cambia(e.target.checked)}
        className="h-6 w-11 shrink-0 cursor-pointer appearance-none rounded-full bg-[var(--traccia)] transition-colors duration-[280ms] ease-[cubic-bezier(0.32,0.72,0,1)] before:block before:h-5 before:w-5 before:translate-x-0.5 before:translate-y-0.5 before:rounded-full before:bg-superficie before:shadow before:transition-transform before:duration-[280ms] before:ease-[cubic-bezier(0.32,0.72,0,1)] checked:bg-grafica checked:before:translate-x-[22px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-grafica" />
    </label>
  );
}

// Visualizzazione rapida: la corona che si riempie con gli esami superati di tutto il corso, e la media (privata)
function CoronaEsami({ imp, oggi }) {
  const [anniPrima, setAnniPrima] = useState(false);
  const c = corona(imp, piani, imp.corso);
  const prima = imp.anno > 1;
  const primaSegnati = c.superati.some((x) => x.anno < imp.anno);
  const m = media(imp, piani, imp.corso);
  const n = c.superati.length;
  if (!c.totale) return null;
  return (
    <section aria-labelledby="titolo-corona" className="grid gap-3 rounded-scheda bg-superficie p-3 pr-4 shadow-scheda tablet:p-5">
      <div className="flex items-center gap-4 tablet:gap-6">
      <Corona totale={c.totale} superati={n} size={132}>
        <span className="font-display text-[2rem] font-semibold leading-none numeri">{n}</span>
        <span className="text-dettaglio font-semibold text-testo-3 numeri">su {c.totale}</span>
      </Corona>
      <div className="grid min-w-0 flex-1 gap-1">
        <h2 id="titolo-corona" className="text-[1.1rem] font-[650] leading-snug tablet:text-sezione">La tua corona d’alloro</h2>
        <p className="text-[0.9rem] text-testo-2">
          {n === 0 ? `Una foglia per ognuno dei ${c.totale} esami del corso: si accende d’oro quando lo superi.`
            : n === c.totale ? 'Tutti gli esami del corso superati: la corona è completa.'
            : `${n} ${n === 1 ? 'esame superato' : 'esami superati'} su ${c.totale}, una foglia d’oro per ognuno.`}
        </p>
        {m && (
          <p className="text-[0.9rem] text-testo-2 numeri">
            Media <b className="text-testo">{virgola(m.ponderata)}</b> · <span className="whitespace-nowrap">base <b className="text-testo">{virgola(m.base110)}</b>/110</span>
            <span className="block text-dettaglio text-testo-3">Ponderata sui CFU, {m.conVoto} {m.conVoto === 1 ? 'voto' : 'voti'}. La vedi solo tu.</span>
          </p>
        )}
      </div>
      </div>
      {prima && (
          <div className="border-t border-linea pt-3"><Pulsante variante="secondario" className="!h-12 w-full !px-4 !text-[0.9rem] tablet:w-auto" onClick={() => setAnniPrima(true)}>
            {primaSegnati ? <>Esami degli anni prima<Icona nome="freccia" size={16} /></> : <><Icona nome="piu" size={16} />Aggiungi gli esami degli anni prima</>}
          </Pulsante></div>
        )}
      <AnimatePresence>{anniPrima && <FoglioAnniPrima imp={imp} oggi={oggi} onChiudi={() => setAnniPrima(false)} />}</AnimatePresence>
    </section>
  );
}

// Gli esami superati di questo corso e anno, con data e voto; si possono rimettere nel piano.
function Superati({ chiave, imp }) {
  const elenco = superatiDi(imp, chiave);
  if (!elenco.length) return null;
  return (
    <section aria-labelledby="titolo-superati" className="grid gap-3">
      <h2 id="titolo-superati" className="text-sezione font-[650]">Superati</h2>
      <ul className="m-0 grid list-none gap-2 p-0 desktop:grid-cols-2">
        {elenco.map((nome) => {
          const quando = imp.superatiQuando?.[`${chiave}|${nome}`];
          const voto = testoVoto(esitoDi(imp, chiave, nome));
          return (
            <li key={nome} className="flex min-h-[64px] items-center gap-3 rounded-scheda bg-superficie p-3 pl-4 shadow-scheda">
              <Sigillo size={36} className="shrink-0" />
              <span className="grid min-w-0 flex-1">
                <span className="font-bold leading-snug">{nomeLeggibile(nome)}</span>
                {(quando || voto) && <span className="text-dettaglio text-testo-3 numeri">{[quando && `Il ${dataLunga(quando)}`, voto && `voto ${voto}`].filter(Boolean).join(' · ')}</span>}
              </span>
              <Pulsante variante="testo" onClick={() => scrivi(CHIAVI.impostazioni, annullaEsito(leggi(CHIAVI.impostazioni, {}), chiave, nome))}>Rimetti nel piano</Pulsante>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

// Il resto di un esame (appelli, stima delle ore, ore già studiate, programma, "Ho superato"): chiuso all'inizio,
// così la pagina mostra subito come va ogni esame invece di un modulo lungo.
function Dettagli({ titolo, nome, children }) {
  const [aperto, setAperto] = useState(false);
  const id = useId();
  return (
    <div className="grid gap-3">
      <button type="button" aria-expanded={aperto} aria-controls={id} onClick={() => setAperto(!aperto)}
        aria-label={`${titolo} di ${nomeLeggibile(nome)}`}
        className="flex min-h-12 items-center justify-between gap-2 rounded-riga bg-superficie-2 px-3.5 text-left text-[0.92rem] font-semibold text-azione bordo-sottile transition-colors hover:bg-tenue active:bg-tenue">
        <span>{titolo}</span>
        <Chevron aperto={aperto} />
      </button>
      <Collassabile aperto={aperto} id={id} className="grid gap-3">{children}</Collassabile>
    </div>
  );
}

function Scheda({ e, chiave, oggi, sotto = false, titolo, pratici = 0, percorso = null }) {
  const Titolo = sotto ? 'h3' : 'h2';
  const coperto = e.fabbisognoMin > 0 && e.fattiMin >= e.fabbisognoMin;
  const conData = e.stato === 'in-linea' || e.stato === 'a-rischio';
  const ultimo = esitoDi(leggi(CHIAVI.impostazioni, {}), chiave, e.id);
  return (
    <article id={`esame-${e.id}`} className={`grid gap-3 scroll-mt-4 ${sotto ? 'border-t border-linea pt-4' : 'rounded-scheda bg-superficie p-4 shadow-scheda tablet:p-5'}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="grid min-w-0 gap-0.5">
          <Titolo className={`${sotto ? 'font-sans text-[1rem] font-bold tracking-normal' : 'text-sezione font-[650]'} leading-snug`}>{titolo ?? e.nome}</Titolo>
          <p className="text-dettaglio font-semibold text-testo-3 numeri">
            {cfu(e.cfu)} CFU · {ore(e.fabbisognoMin)} di studio consigliate{conData ? ` · esame il ${dataLunga(e.data)}, ${quando(e.giorniMancanti)}` : ''}
          </p>
          {percorso?.attivo && percorso.perEsame.get(e.id) && !(e.fabbisognoMin > 0 && e.fattiMin >= e.fabbisognoMin) && (conData || percorso.perEsame.get(e.id).fattiMin > 0) && (
            <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1"><LivelloEsame x={percorso.perEsame.get(e.id)} /><Timbri x={percorso.perEsame.get(e.id)} /></span>
          )}
          {pratici > 0 && (
            <p className="text-dettaglio text-testo-3">
              {pratici === e.cfu ? 'Tirocinio o laboratorio: carico ridotto, è soprattutto pratica.' : `Comprende ${cfu(pratici)} CFU di tirocinio o laboratorio, con carico ridotto: è soprattutto pratica.`}
            </p>
          )}
        </div>
        {coperto ? <Sigillo size={40} className="-my-1 shrink-0" />
          : e.stato === 'a-rischio' ? <Badge tono="recupero">A rischio</Badge>
          : e.stato === 'in-linea' ? <Badge tono="verde">In linea</Badge>
          : e.stato === 'passato' ? <Badge tono="verde">Appello {e.giorniMancanti === 0 ? 'oggi' : 'passato'}</Badge> : null}
      </div>
      {conData && (
        <div className="grid gap-1.5">
          <BarraTreParti fatto={e.fattiMin} pianificato={e.pianificatiMin} fabbisogno={e.fabbisognoMin}
            etichetta={`${ore(e.fattiMin)} fatte, ${ore(e.pianificatiMin)} nel piano, ${ore(e.mancantiMin)} senza spazio, su ${ore(e.fabbisognoMin)}`} />
          <p className="flex flex-wrap gap-x-3 text-dettaglio font-semibold text-testo-3 numeri">
            <span><b className="text-testo-2">{ore(e.fattiMin)}</b> fatte</span>
            {e.pianificatiMin > 0 && <span><b className="text-testo-2">{ore(e.pianificatiMin)}</b> nel piano</span>}
            {e.mancantiMin > 0 && <span className="text-recupero">{ore(e.mancantiMin)} senza spazio anche usando tutto il tempo libero</span>}
          </p>
        </div>
      )}
      {conData && <div><PulsanteFocus esameId={e.id} nome={titolo ?? e.nome} etichetta="Studia in Focus" variante="discreto" /></div>}
      {e.stato === 'senza-data' && (
        <p className="text-[0.92rem] text-testo-2">{e.appelli.length ? 'Scegli l’appello che vuoi dare: l’esame entra nel piano.' : 'Aggiungi la data di un appello per metterlo nel piano.'}</p>
      )}
      {e.stato === 'passato' && <FormEsito key={e.data} id={e.id} nome={e.id} chiave={chiave} data={e.data} stima={istantanea(e)} />}
      {ultimo && ultimo.esito !== 'superato' && e.stato !== 'passato' && (
        <p className="text-dettaglio text-testo-3">Appello del {dataLunga(ultimo.data)}: {ultimo.esito === 'non-superato' ? 'non superato' : 'non sei andato'}.</p>
      )}
      {e.stato === 'senza-data' && <Appelli e={e} chiave={chiave} oggi={oggi} />}
      <Dettagli titolo={e.stato === 'senza-data' || e.stato === 'passato' ? 'Ore e programma' : 'Appelli, ore e programma'} nome={titolo ?? e.nome}>
        {conData && <Appelli e={e} chiave={chiave} oggi={oggi} />}
        <StimaOre stima={e.stima} studiateMin={e.studiateMin} />
        <GiaStudiato e={e} oggi={oggi} />
        <Programma chiave={chiave} esame={e.id} />
        {!sotto && e.stato !== 'passato' && <SegnaSuperato nome={e.gruppo ?? e.id} chiave={chiave} oggi={oggi} />}
      </Dettagli>
    </article>
  );
}

// Moduli che si fanno lo stesso giorno: si selezionano e si uniscono in un solo appello. Nessun modulo si aggiunge
// o si toglie: sono quelli del piano di studi. Unendo o separando, gli appelli già inseriti passano al gruppo nuovo.
function UnisciModuli({ esame, gruppi, chiave }) {
  const [scelti, setScelti] = useState([]);
  const [esito, setEsito] = useState(null);
  const appelliDi = () => leggi(CHIAVI.appelli, {})[chiave] ?? {};
  const salva = (nuovi, appelli, messaggio) => {
    const tutti = leggi(CHIAVI.moduli, {});
    salvaAppelli(chiave, appelli);
    scrivi(CHIAVI.moduli, { ...tutti, [chiave]: { ...(tutti[chiave] ?? {}), [esame.nome]: nuovi } });
    setScelti([]);
    setEsito({ ok: messaggio });
  };
  const unisci = (indici) => {
    const nuovi = unisciModuli(gruppi, indici);
    const unito = nuovi[Math.min(...indici)];
    const app = appelliDopoUnione(appelliDi(), indici.map((i) => idGruppo(esame, gruppi[i])), idGruppo(esame, unito));
    salva(nuovi, app, nuovi.length === 1 ? 'Tutti i moduli in un solo esame' : `${unito.length} moduli uniti: un solo appello`);
  };
  const separa = (i) => {
    const nuovi = separaGruppo(gruppi, i);
    const vecchio = idGruppo(esame, gruppi[i]);
    const app = gruppi[i].reduce((a, n) => appelliDopoUnione(a, [vecchio], idGruppo(esame, [n])), appelliDi());
    salva(nuovi, app, 'Moduli separati: ognuno ha i suoi appelli');
  };
  const cambia = (i) => { setScelti((x) => (x.includes(i) ? x.filter((j) => j !== i) : [...x, i])); setEsito(null); };
  return (
    <details className="group rounded-riga bordo-sottile">
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-2 px-3 text-[0.9rem] font-semibold text-testo-2">
        Moduli nello stesso giorno? Uniscili
        <Icona nome="freccia" size={16} className="rotate-90 transition-transform group-open:-rotate-90" />
      </summary>
      <div className="grid gap-3 border-t border-linea p-3">
        <p className="text-dettaglio text-testo-3">I moduli sono quelli del piano di studi. Seleziona quelli che hanno l’esame lo stesso giorno e uniscili: avranno un solo appello. Il carico di studio totale non cambia.</p>
        <ul className="m-0 grid list-none gap-1.5 p-0">
          {gruppi.map((g, i) => {
            const on = scelti.includes(i);
            const nome = g.join(' + ');
            return (
              <li key={nome} className="flex items-center gap-2">
                <button type="button" onClick={() => cambia(i)} aria-pressed={on}
                  className={`flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-riga px-3 py-2 text-left text-[0.9rem] ${on ? 'bg-tenue' : 'bordo-sottile'}`}>
                  <span className={`grid h-5 w-5 shrink-0 place-items-center rounded-[6px] ${on ? 'bg-grafica text-[#fff]' : 'shadow-[inset_0_0_0_1.5px_var(--testo-3)]'}`} aria-hidden="true">
                    {on && <Icona nome="spunta" size={14} />}
                  </span>
                  <span className="min-w-0 flex-1">{nome}</span>
                  <span className="shrink-0 text-dettaglio font-semibold text-testo-3 numeri">{cfu(cfuGruppo(esame, g))} CFU</span>
                </button>
                {g.length > 1 && <Pulsante variante="testo" className="!h-11 !px-3 !text-[0.85rem]" aria-label={`Separa ${nome}`} onClick={() => separa(i)}>Separa</Pulsante>}
              </li>
            );
          })}
        </ul>
        <Esito esito={esito} />
        <div className="flex flex-wrap gap-2">
          <Pulsante className="!h-11" disabled={scelti.length < 2} onClick={() => unisci(scelti)}>
            {scelti.length < 2 ? 'Seleziona almeno due moduli' : `Unisci ${scelti.length} moduli: stesso giorno`}
          </Pulsante>
          {gruppi.length > 1 && <Pulsante variante="testo" className="!h-11" onClick={() => unisci(gruppi.map((_, i) => i))}>Tutti in un solo esame</Pulsante>}
        </div>
      </div>
    </details>
  );
}

// Panoramica del Piano: quanti esami si preparano, quanto è fatto, i prossimi appelli (i tre più vicini) e gli appelli
// già passati da segnare. Solo lettura dei dati di d.esami: nessun calcolo nuovo. Toccando un appello si va alla sua scheda.
function Panoramica({ esami, senza = 0 }) {
  const inPiano = esami.filter((e) => e.stato === 'in-linea' || e.stato === 'a-rischio');
  const daSegnare = esami.filter((e) => e.stato === 'passato');
  if (!inPiano.length && !daSegnare.length) return null;
  const fatti = inPiano.reduce((t, e) => t + e.fattiMin, 0);
  const pianificati = inPiano.reduce((t, e) => t + e.pianificatiMin, 0);
  const fabbisogno = inPiano.reduce((t, e) => t + e.fabbisognoMin, 0);
  const aRischio = inPiano.filter((e) => e.stato === 'a-rischio').length;
  const prossimi = [...inPiano].sort((a, b) => a.data.localeCompare(b.data)).slice(0, 3);
  const vai = (id) => document.getElementById(`esame-${id}`)?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  return (
    <section aria-labelledby="titolo-panoramica" className="grid gap-4 rounded-scheda bg-superficie p-4 shadow-scheda tablet:p-5">
      <h2 id="titolo-panoramica" className="text-sezione font-[650]">Come stai andando</h2>
      <div role="group" aria-label="Riepilogo degli esami nel piano" className="grid grid-cols-3 divide-x divide-linea">
        <p className="m-0 grid gap-0.5 pr-3"><span className="font-display text-[1.5rem] font-bold leading-none numeri">{inPiano.length}</span><span className="text-[0.75rem] font-semibold text-testo-3">{inPiano.length === 1 ? 'esame nel piano' : 'esami nel piano'}</span></p>
        <p className="m-0 grid gap-0.5 px-3"><span className={`font-display text-[1.5rem] font-bold leading-none numeri ${aRischio ? 'text-recupero' : ''}`}>{aRischio}</span><span className="text-[0.75rem] font-semibold text-testo-3">{aRischio === 1 ? 'a rischio' : 'a rischio'}</span></p>
        <div className="grid content-start gap-1.5 pl-3">
          <p className="m-0 grid gap-0.5"><span className="font-display text-[1.5rem] font-bold leading-none numeri">{ore(fatti)}</span><span className="text-[0.75rem] font-semibold text-testo-3">fatte su {ore(fabbisogno)}</span></p>
          <BarraTreParti fatto={fatti} pianificato={pianificati} fabbisogno={fabbisogno}
            etichetta={`Preparazione complessiva: ${ore(fatti)} fatte, ${ore(pianificati)} nel piano, su ${ore(fabbisogno)} consigliate`} />
        </div>
      </div>
      {senza > 0 && <p className="m-0 text-[0.9rem] text-testo-2">{senza === 1 ? 'Un esame è ancora senza data' : `${senza} esami sono ancora senza data`}: aprili qui sotto per aggiungere un appello.</p>}
      {daSegnare.length > 0 && (
        <p role="status" className="m-0 flex items-start gap-2 rounded-riga bg-tenue p-3 text-[0.9rem] text-testo-2">
          <Icona nome="info" size={18} className="mt-0.5 shrink-0 text-azione" />
          <span><b className="text-testo">{daSegnare.length === 1 ? 'Un appello è passato' : `${daSegnare.length} appelli sono passati`}.</b> Segna com’è andato: {daSegnare.map((e, i) => (
            <span key={e.id}>{i > 0 && ', '}<button type="button" onClick={() => vai(e.id)} className="font-semibold text-azione underline underline-offset-2">{nomeLeggibile(e.nome)}</button></span>
          ))}.</span>
        </p>
      )}
      {prossimi.length > 0 && (
        <div className="grid gap-2">
          <h3 className="font-sans text-[0.9rem] font-bold tracking-normal text-testo-2">Prossimi appelli</h3>
          <ul className="m-0 grid list-none gap-2 p-0 tablet:grid-cols-3">
            {prossimi.map((e) => {
              const quota = e.fabbisognoMin ? Math.min(100, Math.round((e.fattiMin / e.fabbisognoMin) * 100)) : 0;
              return (
                <li key={e.id} className="flex h-full flex-col gap-2 rounded-riga bg-fondo p-3 bordo-sottile">
                  <button type="button" onClick={() => vai(e.id)} aria-label={`${nomeLeggibile(e.nome)}, appello ${dataLunga(e.data)}, ${quando(e.giorniMancanti)}, ${quota}% studiato${e.stato === 'a-rischio' ? ', a rischio' : ''}. Vai alla scheda`}
                    className="flex min-h-11 w-full flex-1 flex-col justify-between gap-1.5 rounded-riga text-left transition-colors hover:bg-tenue">
                    <span className="grid gap-1.5">
                      <span className="flex items-start justify-between gap-2"><b className="min-w-0 text-[0.95rem] leading-snug">{nomeLeggibile(e.nome)}</b>{e.stato === 'a-rischio' && <Badge tono="recupero">A rischio</Badge>}</span>
                      <span className="text-dettaglio font-semibold text-testo-3 numeri">{dataLunga(e.data)} · {quando(e.giorniMancanti)}</span>
                    </span>
                    <span className="grid gap-1.5">
                      <span className="h-1.5 overflow-hidden rounded-full bg-traccia" aria-hidden="true"><span className="block h-full rounded-full bg-grafica" style={{ width: `${quota}%` }} /></span>
                      <span className="text-dettaglio font-semibold text-testo-2 numeri">{quota}% · {ore(e.fattiMin)} su {ore(e.fabbisognoMin)}</span>
                    </span>
                  </button>
                  <PulsanteFocus esameId={e.id} nome={nomeLeggibile(e.nome)} etichetta="Studia in Focus" variante="discreto" className="w-full justify-center" />
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}

// Sezione di semestre che si apre e si chiude: "Con appello" è sempre aperta, le altre partono chiuse se c'è già
// qualcosa con appello (gli esami senza data si aprono quando servono).
function SezioneEsami({ id, titolo, quanti, apertaDi, children }) {
  const [aperta, setAperta] = useState(apertaDi);
  const corpo = useId();
  return (
    <section aria-labelledby={`semestre-${id}`} className="grid gap-3">
      <h2 id={`semestre-${id}`} className="text-sezione font-[650]">
        <button type="button" aria-expanded={aperta} aria-controls={corpo} onClick={() => setAperta(!aperta)}
          className="-mx-2 flex min-h-11 w-[calc(100%+1rem)] items-center justify-between gap-3 rounded-riga px-2 text-left hover:bg-tenue">
          <span>{titolo} <span className="ml-1 text-[0.9rem] font-semibold text-testo-3 numeri">{quanti} {quanti === 1 ? 'esame' : 'esami'}</span></span>
          <Chevron aperto={aperta} size={18} className="text-azione" />
        </button>
      </h2>
      <Collassabile aperto={aperta} id={corpo} className="grid gap-4 tablet:grid-cols-2 tablet:items-start tablet:[&>:last-child:nth-child(odd)]:col-span-2">{children}</Collassabile>
    </section>
  );
}

// In cima gli esami con un appello scelto (dal più vicino), tolti dal loro semestre; poi 1°, 2° semestre e annuali.
const SEMESTRI = [['appello', 'Con appello'], [1, '1° semestre'], [2, '2° semestre'], ['annuale', 'Annuali']];

export function Esami({ d, oggi }) {
  const percorso = usePercorso(d, oggi);
  const { imp, chiave, esami } = d;
  const delCorso = piani.filter((e) => e.corso === imp.corso && e.anno === imp.anno);
  const moduliSalvati = leggi(CHIAVI.moduli, {})[chiave] ?? {};
  const periodi = periodiDaCorsi(leggi(CHIAVI.corsi, null)?.corsi ?? [], imp.anno);
  const appelliSalvati = leggi(CHIAVI.appelli, {})[chiave] ?? {};

  const amici = useAppelliAmici({ imp, chiave, oggi });
  const proposte = proposteAmici(amici.remoti, appelliSalvati, oggi);
  const inPiano = esami.filter((e) => e.stato === 'in-linea' || e.stato === 'a-rischio');
  const aRischio = inPiano.filter((e) => e.stato === 'a-rischio').length;
  const senza = esami.filter((e) => e.stato === 'senza-data').length;
  let frase = 'Nessun esame nel piano: aggiungi le date degli appelli e scegli quale dare.';
  if (inPiano.length) {
    frase = aRischio ? `${aRischio} ${aRischio === 1 ? 'esame è' : 'esami sono'} a rischio su ${inPiano.length} nel piano.` : `${inPiano.length} ${inPiano.length === 1 ? 'esame nel piano' : 'esami nel piano'}, tutti in linea.`;
    if (senza) frase += ` ${senza} ${senza === 1 ? 'è' : 'sono'} ancora senza data.`;
  }

  // Un gruppo per insegnamento (esame unico o moduli), poi per semestre.
  const gruppi = delCorso.map((esame) => {
    const parti = esami.filter((e) => (e.gruppo ?? e.id) === esame.nome);
    return { esame, parti, moduli: gruppiModuli(esame, moduliSalvati[esame.nome], appelliSalvati), semestre: semestreDi(esame, periodi) };
  }).filter((g) => g.parti.length);
  const primaData = (g) => g.parti.map((e) => e.data).filter(Boolean).sort()[0] ?? '9999';
  const conAppello = (g) => g.parti.some((e) => e.data);
  gruppi.sort((a, b) => primaData(a).localeCompare(primaData(b)) || a.esame.nome.localeCompare(b.esame.nome));

  return (
    <Proposte.Provider value={proposte}>
    <div className="grid gap-6">
      {!inPiano.length && <p className="max-w-[60ch] text-[1.05rem] font-semibold text-testo">{frase}</p>}
      <Panoramica esami={esami} senza={senza} />
      <CoronaEsami imp={imp} oggi={oggi} />
      {amici.attivo && <AppelliConAmici imp={imp} condividi={amici.condividi} />}
      {SEMESTRI.map(([n, titolo]) => {
        const del = gruppi.filter((g) => (n === 'appello' ? conAppello(g) : !conAppello(g) && g.semestre === n));
        if (!del.length) return null;
        return (
          <SezioneEsami key={n} id={n} titolo={titolo} quanti={del.length} apertaDi={n === 'appello' || !gruppi.some(conAppello)}>
            <>
              {del.map((g) => {
                if (!g.moduli) return <Scheda key={g.esame.nome} e={g.parti[0]} chiave={chiave} oggi={oggi} percorso={percorso} />;
                const nMod = g.esame.moduli.length;
                const esamiN = g.moduli.length;
                const righe = g.moduli.map((m) => [m, g.parti.find((e) => e.id === idGruppo(g.esame, m))]).filter(([, e]) => e);
                // in "Con appello" i moduli senza data stanno a parte, ben distinti: l'appello è di altri moduli dello stesso insegnamento
                const separa = n === 'appello' && righe.some(([, e]) => e.data) && righe.some(([, e]) => !e.data);
                const scheda = ([m, e]) => <Scheda key={e.id} e={e} chiave={chiave} oggi={oggi} sotto titolo={e.gruppo ? m.join(' + ') : 'Tutti i moduli insieme'} pratici={cfuPraticiGruppo(g.esame, m)} percorso={percorso} />;
                return (
                  <article key={g.esame.nome} className="grid gap-3 rounded-scheda bg-superficie p-4 shadow-scheda tablet:p-5">
                    <div className="grid gap-0.5">
                      <h2 className="text-sezione font-[650] leading-snug">{nomeLeggibile(g.esame.nome)}</h2>
                      <p className="text-dettaglio font-semibold text-testo-3 numeri">
                        {cfu(g.esame.cfu)} CFU · {nMod} moduli {esamiN === 1 ? 'in un solo esame' : esamiN === nMod ? 'con esami separati' : `in ${esamiN} esami`}
                      </p>
                    </div>
                    {separa ? (
                      <>
                        {righe.filter(([, e]) => e.data).map(scheda)}
                        <div className="grid gap-1 rounded-riga border border-dashed border-linea p-3">
                          <p className="m-0 text-[0.9rem] font-bold text-testo-2">Senza data d’appello</p>
                          <p className="m-0 text-dettaglio text-testo-3">Questi moduli non hanno ancora un appello scelto: non sono nel piano.</p>
                          {righe.filter(([, e]) => !e.data).map(scheda)}
                        </div>
                      </>
                    ) : righe.map(scheda)}
                    <UnisciModuli key={JSON.stringify(g.moduli)} esame={g.esame} gruppi={g.moduli} chiave={chiave} />
                    <SegnaSuperato nome={g.esame.nome} chiave={chiave} oggi={oggi} />
                  </article>
                );
              })}
            </>
          </SezioneEsami>
        );
      })}
      <Superati chiave={chiave} imp={imp} />
      <p className="max-w-[56ch] text-dettaglio text-testo-3">
        Gli esami sono quelli del piano di studi 2025/26 di UniTS. Semestri e moduli sono quelli del piano ufficiale. Le ore consigliate sono una stima per una preparazione solida, non una garanzia: partono da un sondaggio anonimo tra studenti (per gli esami misurati le loro ore, per gli altri un valore per tipo di studio) e non scendono mai sotto lo studio individuale indicato nella scheda ufficiale dell’insegnamento. Tirocini e laboratori contano 3 ore per CFU. Si aggiorneranno con più risposte.
      </p>
    </div>
    </Proposte.Provider>
  );
}
