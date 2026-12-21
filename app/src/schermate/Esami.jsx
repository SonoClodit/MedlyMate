// Pagina Esami (shell senza barra laterale): per ogni insegnamento del proprio anno le ore (fatto, nel piano, mancante), gli appelli
// con il verdetto di fattibilità e la scelta di quale dare. Semestre e moduli vengono dal piano di studi ufficiale:
// lo studente può solo unire i moduli che si fanno lo stesso giorno (o separarli di nuovo).
import { createContext, useContext, useEffect, useState } from 'react';
import { PulsanteFocus } from '../componenti/AvvioFocus.jsx';
import { pianiDi } from '../dati/piani.js';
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
import { Pulsante, BarraTreParti, Sigillo, Badge } from '../componenti/base.jsx';
import { Esito, Scelta } from '../componenti/moduli.jsx';
import { SceltaAttivita } from '../componenti/SceltaAttivita.jsx';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { molle } from '@sistema/movimento.js';
import { Drawer, Modale } from '../componenti/Drawer.jsx';
import { Indicatore } from '../componenti/Indicatore.jsx';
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

function Appelli({ e, chiave, oggi, apriSubito = false }) {
  const [data, setData] = useState('');
  const [nuovo, setNuovo] = useState(apriSubito); // il campo per una data nuova si apre a richiesta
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

// Esami di un anno passato: non ancora segnati, si spuntano come superati (stesse righe, stessa corona).
// Divisi come il piano: 1° semestre, 2° semestre, annuali e attività a scelta.
const SEMESTRI_ANNO = [[1, '1° semestre'], [2, '2° semestre'], ['annuale', 'Annuali']];
function EsamiAnnoPassato({ imp, anno, oggi }) {
  const del = pianiDi(imp).filter((e) => e.corso === imp.corso && e.anno === anno);
  const salvati = superatiDi(imp, `${imp.corso}|${anno}`);
  const n = del.filter((e) => salvati.includes(e.nome)).length;
  const blocchi = [...SEMESTRI_ANNO.map(([v, t]) => [t, del.filter((e) => !e.scelta && e.semestre === v)]), ['Attività a scelta', del.filter((e) => e.scelta)]];
  return (
    <section aria-labelledby="titolo-anno-passato" className="grid gap-5 rounded-scheda bg-superficie p-4 shadow-scheda tablet:p-5">
      <div className="grid gap-1">
        <div className="flex items-baseline justify-between gap-2">
          <h2 id="titolo-anno-passato" className="text-[1.1rem] font-[650] leading-snug">Esami del {anno}° anno</h2>
          <span className="text-dettaglio font-semibold text-testo-3 numeri">{n} su {del.length} superati</span>
        </div>
        <p className="m-0 text-[0.92rem] text-testo-2">Segna quelli che hai già superato: ognuno accende una foglia della corona. Il voto è facoltativo e lo vedi solo tu.</p>
      </div>
      {blocchi.filter(([, lista]) => lista.length).map(([titolo, lista]) => (
        <div key={titolo} className="grid gap-2">
          <h3 className="m-0 text-[0.95rem] font-bold text-testo-2">{titolo}</h3>
          <ul className="m-0 grid list-none gap-1.5 p-0">{lista.map((e) => <RigaAnnoPrima key={e.nome} e={e} oggi={oggi} />)}</ul>
        </div>
      ))}
    </section>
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
        className="interruttore" />
    </label>
  );
}

// Visualizzazione rapida: la corona che si riempie con gli esami superati di tutto il corso, e la media (privata)
function CoronaEsami({ imp }) {
  const c = corona(imp, pianiDi(imp), imp.corso);
  const m = media(imp, pianiDi(imp), imp.corso);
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
      <ul className="m-0 grid list-none gap-2 p-0">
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

const NOMI_CORSO = { medicina: 'Medicina e Chirurgia', odontoiatria: 'Odontoiatria e Protesi Dentaria' };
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


// ---------------------------------------------------------------------------------------------------------------
// Pagina Esami (Figma "Esami · Top Header"): titolo con tre numeri, Bento 60/40. A sinistra gli esami in preparazione
// (schede uguali), a destra da pianificare, appelli degli amici e libretto. "Configura" apre il pannello laterale.
// Nessun calcolo nuovo: tutto viene da d.esami e dai gruppi di moduli già usati prima.
const LIVELLI = ['Avvio', 'In corso', 'Consolidato', 'Pronto'];
const livelloDi = (quota) => (quota >= 1 ? 3 : quota >= 0.6 ? 2 : quota >= 0.25 ? 1 : 0);
const FILTRI = [['tutti', 'Tutti'], [1, '1° sem.'], [2, '2° sem.'], ['annuale', 'Annuali']];
const MOSTRA_ALTRI = 5;

const nomeParte = (g, e) => (g.parti.length > 1 ? `${nomeLeggibile(g.esame.nome)} › ${e.nome === g.esame.nome ? 'tutti i moduli' : nomeLeggibile(e.nome)}` : nomeLeggibile(g.esame.nome));
const titoloParte = (g, e) => {
  const m = g.moduli?.find((x) => idGruppo(g.esame, x) === e.id);
  return m ? m.join(' + ') : 'Tutti i moduli insieme';
};
const sommaGruppo = (g) => g.parti.reduce((t, e) => ({ fatti: t.fatti + e.fattiMin, piano: t.piano + e.pianificatiMin, fabb: t.fabb + e.fabbisognoMin, manc: t.manc + e.mancantiMin }), { fatti: 0, piano: 0, fabb: 0, manc: 0 });
const conDataDi = (g) => g.parti.filter((e) => e.stato === 'in-linea' || e.stato === 'a-rischio');
const vicino = (g) => [...conDataDi(g)].sort((a, b) => a.data.localeCompare(b.data))[0];

function PillolaNumero({ valore, etichetta, tono }) {
  return (
    <p className={`m-0 inline-flex h-11 items-center gap-2 rounded-full px-4 text-[0.88rem] font-semibold ${tono === 'recupero' ? 'bg-[color-mix(in_srgb,var(--recupero)_16%,transparent)] text-recupero' : 'bg-superficie-2 text-testo-2'}`}>
      <b className="font-display text-[1.1rem] numeri">{valore}</b>{etichetta}
    </p>
  );
}

function SchedaEsame({ g, onConfigura }) {
  const ridotto = useReducedMotion();
  const p = vicino(g);
  const t = sommaGruppo(g);
  const aRischio = conDataDi(g).some((e) => e.stato === 'a-rischio');
  const quota = t.fabb ? t.fatti / t.fabb : 0;
  const liv = livelloDi(quota);
  const pct = Math.min(100, Math.round(quota * 100));
  const nome = nomeLeggibile(g.esame.nome);
  return (
    <motion.li layout={ridotto ? false : 'position'} transition={molle.foglio}
      initial={ridotto ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.97, transition: { duration: 0.14 } }}
      className="m-0 flex list-none flex-col justify-between gap-4 rounded-scheda bg-superficie p-4 shadow-scheda tablet:p-5">
      <div className="grid gap-3">
        <div className="flex items-start justify-between gap-3">
          <div className="grid min-w-0 gap-0.5">
            <h3 className="font-display text-[1.15rem] font-[650] leading-snug">{nome}</h3>
            <p className="text-dettaglio font-semibold text-testo-3 numeri">{cfu(g.esame.cfu)} CFU{g.parti.length > 1 ? ` · ${g.parti.length} esami` : ''}</p>
          </div>
          {aRischio && <Badge tono="recupero">A rischio</Badge>}
        </div>
        <p className="m-0 flex items-baseline gap-2">
          <span className="font-display text-[1.9rem] font-bold leading-none numeri">{p.giorniMancanti === 0 ? 'Oggi' : p.giorniMancanti}</span>
          <span className="text-[0.9rem] font-semibold text-testo-2">{p.giorniMancanti === 0 ? 'è l’appello' : p.giorniMancanti === 1 ? 'giorno · ' : 'giorni · '}{p.giorniMancanti === 0 ? '' : dataLunga(p.data)}</span>
        </p>
        {g.parti.length > 1 && (
          <ul aria-label={`Date dei moduli di ${nome}`} className="m-0 grid list-none gap-1 p-0">
            {g.parti.map((e) => (
              <li key={e.id} className="flex flex-wrap items-baseline justify-between gap-x-3 text-dettaglio">
                <span className="min-w-0 font-semibold text-testo-2">{titoloParte(g, e)}</span>
                <span className="numeri text-testo-3">
                  {!e.data ? 'senza data' : e.stato === 'passato' ? dataLunga(e.data) : `${dataLunga(e.data)} · ${e.giorniMancanti === 0 ? 'oggi' : `${e.giorniMancanti} giorni`}`}
                </span>
              </li>
            ))}
          </ul>
        )}
        <div className="grid gap-1.5">
          <BarraTreParti fatto={t.fatti} pianificato={t.piano} fabbisogno={t.fabb}
            etichetta={`${ore(t.fatti)} fatte, ${ore(t.piano)} nel piano, ${ore(t.manc)} non pianificate, su ${ore(t.fabb)}`} />
          <p className="flex flex-wrap gap-x-3 text-dettaglio font-semibold text-testo-3 numeri">
            <span><b className="text-testo-2">{ore(t.fatti)}</b> su {ore(t.fabb)}</span>
            <span>{pct}%</span>
            {t.manc > 0 && <span className="text-recupero">{ore(t.manc)} non pianificate</span>}
          </p>
        </div>
        <div className="flex items-center gap-2" role="img" aria-label={`Livello di preparazione: ${LIVELLI[liv]}`}>
          <span className="flex gap-1" aria-hidden="true">{LIVELLI.map((l, i) => <span key={l} className={`h-1.5 w-6 rounded-full ${i <= liv ? 'bg-grafica' : 'bg-traccia'}`} />)}</span>
          <span className="text-dettaglio font-semibold text-testo-3">{LIVELLI[liv]}</span>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Pulsante variante="secondario" className="!h-11 !px-4 !text-[0.88rem]" onClick={onConfigura} aria-label={`Configura ${nome}`}><Icona nome="regola" size={16} />Configura</Pulsante>
        <PulsanteFocus esameId={p.id} nome={nome} etichetta="Focus" />
      </div>
    </motion.li>
  );
}

function RigaDaPianificare({ g, onData }) {
  const ridotto = useReducedMotion();
  const nome = nomeLeggibile(g.esame.nome);
  return (
    <motion.li layout={ridotto ? false : 'position'} transition={molle.foglio}
      initial={ridotto ? false : { opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: ridotto ? 0 : -12, transition: { duration: 0.14 } }}
      className="m-0 flex min-h-12 list-none items-center gap-2 rounded-riga bg-superficie-2 py-1 pl-3 pr-1">
      <span className="grid min-w-0 flex-1">
        <span className="truncate text-[0.92rem] font-semibold leading-snug">{nome}</span>
        <span className="text-dettaglio text-testo-3 numeri">{cfu(g.esame.cfu)} CFU · {g.semestre === 'annuale' ? 'annuale' : `${g.semestre}° semestre`}</span>
      </span>
      <Pulsante variante="secondario" className="!h-11 !bg-superficie !px-3.5 !text-[0.85rem]" onClick={onData} aria-label={`Aggiungi una data per ${nome}`}><Icona nome="piu" size={16} />Data</Pulsante>
    </motion.li>
  );
}

function Toast({ testo }) {
  const ridotto = useReducedMotion();
  return (
    <AnimatePresence>
      {testo && (
        <motion.p key={testo} role="status" initial={ridotto ? { opacity: 0 } : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, transition: { duration: 0.16 } }} transition={molle.foglio}
          className="fixed inset-x-4 bottom-[calc(96px+env(safe-area-inset-bottom))] z-[45] mx-auto flex max-w-[360px] items-center gap-2 rounded-full bg-testo px-4 py-3 text-[0.92rem] font-bold text-fondo shadow-scheda tablet:bottom-8">
          <Icona nome="spunta" size={18} className="shrink-0" />{testo}
        </motion.p>
      )}
    </AnimatePresence>
  );
}

// Pannello "Configura esame": appelli e moduli, stima delle ore con studio pregresso, programma. Si salva da solo
// a ogni modifica: "Salva modifiche" conferma e chiude. "Ho superato l'esame" apre il voto in cima.
function ConfiguraEsame({ g, chiave, oggi, onChiudi }) {
  const [superato, setSuperato] = useState(false);
  useEffect(() => { if (superato) document.getElementById('configura-superato')?.scrollIntoView({ block: 'nearest' }); }, [superato]);
  const nome = nomeLeggibile(g.esame.nome);
  const sezione = (id, titolo, children) => (
    <section aria-labelledby={`cfg-${id}`} className="grid gap-3 border-b border-linea pb-5 last:border-b-0 last:pb-0">
      <h3 id={`cfg-${id}`} className="font-sans text-[1rem] font-bold tracking-normal">{titolo}</h3>
      {children}
    </section>
  );
  const partiConData = g.parti.filter((e) => e.stato !== 'passato');
  return (
    <Drawer titolo="Configura esame" soprattitolo={nome} sottotitolo={`${cfu(g.esame.cfu)} CFU`} onChiudi={onChiudi}
      piede={(
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Pulsante variante="secondario" className="!h-11 !px-4 !text-[0.88rem]" onClick={() => setSuperato(true)} disabled={superato}><Icona nome="spunta" size={16} />Ho superato l’esame</Pulsante>
          <Pulsante className="!h-11" onClick={() => onChiudi('Modifiche salvate')}>Salva modifiche</Pulsante>
        </div>
      )}>
      <div className="grid gap-5">
        {superato && (
          <div id="configura-superato">
            <FormEsito id={g.esame.nome} nome={g.esame.nome} chiave={chiave} data={oggi} soloSuperato onAnnulla={() => setSuperato(false)} />
          </div>
        )}
        {sezione('appelli', 'Appelli e moduli', (
          <>
            {g.parti.map((e) => (
              <div key={e.id} className="grid gap-2">
                {g.parti.length > 1 && <h4 className="font-sans text-[0.92rem] font-bold tracking-normal text-testo-2">{titoloParte(g, e)}</h4>}
                {e.stato === 'passato' && <FormEsito key={e.data} id={e.id} nome={e.id} chiave={chiave} data={e.data} stima={istantanea(e)} />}
                <Appelli e={e} chiave={chiave} oggi={oggi} />
              </div>
            ))}
            {g.moduli && <UnisciModuli key={JSON.stringify(g.moduli)} esame={g.esame} gruppi={g.moduli} chiave={chiave} />}
          </>
        ))}
        {sezione('ore', 'Stima ore e studio pregresso', partiConData.map((e) => (
          <div key={e.id} className="grid gap-3">
            {g.parti.length > 1 && <h4 className="font-sans text-[0.92rem] font-bold tracking-normal text-testo-2">{titoloParte(g, e)}</h4>}
            <StimaOre stima={e.stima} studiateMin={e.studiateMin} />
            <GiaStudiato e={e} oggi={oggi} />
          </div>
        )))}
        {sezione('programma', 'Programma', partiConData.map((e) => (
          <div key={e.id} className="grid gap-2">
            {g.parti.length > 1 && <h4 className="font-sans text-[0.92rem] font-bold tracking-normal text-testo-2">{titoloParte(g, e)}</h4>}
            <Programma chiave={chiave} esame={e.id} />
          </div>
        )))}
      </div>
    </Drawer>
  );
}

// Aggiunta rapida di un appello: scegli l'esame, tocca una data proposta dagli amici o scrivine una. L'esame entra nel piano.
function ModaleAppello({ gruppi, inizialeId, chiave, oggi, onChiudi }) {
  const opzioni = gruppi.flatMap((g) => g.parti.filter((e) => e.stato !== 'passato').map((e) => ({ valore: e.id, testo: nomeParte(g, e) })));
  const [id, setId] = useState(inizialeId && opzioni.some((o) => o.valore === inizialeId) ? inizialeId : opzioni[0]?.valore);
  const parte = gruppi.flatMap((g) => g.parti).find((e) => e.id === id);
  return (
    <Modale titolo="Aggiungi appello" onChiudi={() => onChiudi()}>
      {opzioni.length ? (
        <>
          <Scelta etichetta="Esame" valore={id} onCambia={setId} opzioni={opzioni} />
          {parte && <Appelli key={parte.id} e={parte} chiave={chiave} oggi={oggi} apriSubito />}
          <div className="flex justify-end"><Pulsante onClick={() => onChiudi(parte?.stato === 'in-linea' || parte?.stato === 'a-rischio' ? 'Esame nel piano' : undefined)}>Fatto</Pulsante></div>
        </>
      ) : <p className="text-[0.95rem] text-testo-2">Non ci sono esami a cui aggiungere un appello.</p>}
    </Modale>
  );
}

function LibrettoCard({ imp, onApri }) {
  const c = corona(imp, pianiDi(imp), imp.corso);
  const m = media(imp, pianiDi(imp), imp.corso);
  if (!c.totale) return null;
  return (
    <section aria-labelledby="titolo-libretto" className="flex items-center gap-4 rounded-scheda bg-superficie p-4 shadow-scheda">
      <Corona totale={c.totale} superati={c.superati.length} size={96}>
        <span className="font-display text-[1.4rem] font-semibold leading-none numeri">{c.superati.length}</span>
        <span className="text-[0.7rem] font-semibold text-testo-3 numeri">su {c.totale}</span>
      </Corona>
      <div className="grid min-w-0 flex-1 gap-1">
        <h2 id="titolo-libretto" className="text-[1.05rem] font-[650] leading-snug">Libretto e corona d’alloro</h2>
        <p className="text-dettaglio text-testo-3 numeri">{m ? <>Media <b className="text-testo">{virgola(m.ponderata)}</b> · base {virgola(m.base110)}/110, la vedi solo tu</> : 'Segna gli esami superati per accendere le foglie'}</p>
        <div><Pulsante variante="secondario" className="!h-11 !px-4 !text-[0.85rem]" onClick={onApri}>Apri il libretto<Icona nome="freccia" size={14} /></Pulsante></div>
      </div>
    </section>
  );
}

export function Esami({ d, oggi }) {
  const ridotto = useReducedMotion();
  const { imp, chiave, esami } = d;
  const delCorso = pianiDi(imp).filter((e) => e.corso === imp.corso && e.anno === imp.anno);
  const moduliSalvati = leggi(CHIAVI.moduli, {})[chiave] ?? {};
  const periodi = periodiDaCorsi(leggi(CHIAVI.corsi, null)?.corsi ?? [], imp.anno);
  const appelliSalvati = leggi(CHIAVI.appelli, {})[chiave] ?? {};

  const amici = useAppelliAmici({ imp, chiave, oggi });
  const proposte = proposteAmici(amici.remoti, appelliSalvati, oggi);

  const [configura, setConfigura] = useState(null); // nome dell'esame (insegnamento) aperto nel pannello
  const [modale, setModale] = useState(null); // { id } aperta, id dell'esame preselezionato
  const [libretto, setLibretto] = useState(false);
  const [annoVista, setAnnoVista] = useState(imp.anno);
  const [coorte] = useState('2025'); // coorte disponibili: 2025 (piano caricato); 2026 in arrivo
  const [filtro, setFiltro] = useState('tutti');
  const [espansa, setEspansa] = useState(false);
  const [toast, setToast] = useState(null);
  useEffect(() => { if (!toast) return undefined; const t = setTimeout(() => setToast(null), 2600); return () => clearTimeout(t); }, [toast]);

  // Un gruppo per insegnamento (esame unico o moduli), ordinato per prima data.
  const gruppi = delCorso.map((esame) => {
    const parti = esami.filter((e) => (e.gruppo ?? e.id) === esame.nome);
    return { esame, parti, moduli: gruppiModuli(esame, moduliSalvati[esame.nome], appelliSalvati), semestre: semestreDi(esame, periodi) };
  }).filter((g) => g.parti.length);
  const primaData = (g) => g.parti.map((e) => e.data).filter(Boolean).sort()[0] ?? '9999';
  gruppi.sort((a, b) => primaData(a).localeCompare(primaData(b)) || a.esame.nome.localeCompare(b.esame.nome));

  const inPrep = gruppi.filter((g) => conDataDi(g).length);
  const daSegnare = gruppi.flatMap((g) => g.parti.filter((e) => e.stato === 'passato').map((e) => ({ g, e })));
  const daPian = gruppi.filter((g) => !conDataDi(g).length && !g.parti.some((e) => e.stato === 'passato'));
  const aRischio = inPrep.filter((g) => conDataDi(g).some((e) => e.stato === 'a-rischio')).length;
  const filtrati = daPian.filter((g) => filtro === 'tutti' || g.semestre === filtro);
  const visibili = espansa ? filtrati : filtrati.slice(0, MOSTRA_ALTRI);

  const aperto = configura ? gruppi.find((g) => g.esame.nome === configura) : null;
  // se l'esame segnato superato esce dal piano, il pannello si chiude da solo
  useEffect(() => { if (configura && !aperto) { setConfigura(null); setToast('Esame segnato come superato'); } }, [configura, aperto]);
  const chiudiPannello = (messaggio) => { setConfigura(null); if (typeof messaggio === 'string') setToast(messaggio); };

  const proposteElenco = [...proposte.entries()].flatMap(([id, lista]) => {
    const g = gruppi.find((x) => x.parti.some((e) => e.id === id));
    const e = g?.parti.find((x) => x.id === id);
    return g ? lista.map((x) => ({ id, g, e, ...x })) : [];
  }).sort((a, b) => a.data.localeCompare(b.data));
  const aggiungiDaAmici = (x) => {
    const r = aggiungiAppello(appelliSalvati, x.id, x.data, oggi);
    if (r.appelli !== appelliSalvati) salvaAppelli(chiave, r.appelli);
    setToast(r.esito.errore ? r.esito.errore : 'Appello aggiunto: l’esame è nel piano');
  };
  const nomeSezione = 'text-[1.1rem] font-[650] leading-snug';

  return (
    <Proposte.Provider value={proposte}>
    <div className="grid gap-5 pt-2 tablet:gap-6">
      <header className="flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
        <div className="grid gap-0.5">
          <p className="text-dettaglio font-semibold text-testo-3">{NOMI_CORSO[imp.corso] ?? 'Il tuo corso'}</p>
          <h1 className="text-titolo font-[650]">Esami · {annoVista}° anno</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {annoVista === imp.anno && aRischio > 0 && <PillolaNumero valore={aRischio} etichetta="a rischio" tono="recupero" />}
          {annoVista === imp.anno && <Pulsante className="!h-11" onClick={() => setModale({ id: null })}><Icona nome="piu" size={18} />Aggiungi appello</Pulsante>}
        </div>
      </header>

      <div className="grid gap-3 tablet:grid-cols-2">
        <div role="group" aria-label="Coorte del piano" className="grid gap-1.5">
          <span className="text-dettaglio font-semibold text-testo-3">Coorte</span>
          <div className="flex flex-wrap gap-1 rounded-full bg-superficie-2 p-1">
            {[['2025', 'Piano 2025/26', true], ['2026', 'Prossimamente', false]].map(([v, t, ok]) => (
              <button key={v} type="button" aria-pressed={coorte === v} disabled={!ok}
                className={`relative h-11 flex-1 rounded-full px-3 text-[0.85rem] font-bold transition-colors disabled:opacity-50 ${coorte === v ? 'text-su-azione' : 'text-testo-2'}`}>
                {coorte === v && <Indicatore attivo gruppo="coorte-esami" className="bg-azione" />}
                <span className="relative numeri">{v} · {t}</span>
              </button>
            ))}
          </div>
        </div>
        <div role="group" aria-label="Anno del corso" className="grid gap-1.5">
          <span className="text-dettaglio font-semibold text-testo-3">Anno</span>
          <div className="flex flex-wrap gap-1 rounded-full bg-superficie-2 p-1">
            {Array.from({ length: imp.anno }, (_, i) => i + 1).map((a) => (
              <button key={a} type="button" aria-pressed={annoVista === a} onClick={() => setAnnoVista(a)}
                className={`relative h-11 min-w-11 flex-1 rounded-full px-3 text-[0.85rem] font-bold transition-colors ${annoVista === a ? 'text-su-azione' : 'text-testo-2'}`}>
                {annoVista === a && <Indicatore attivo gruppo="anno-esami" className="bg-azione" />}
                <span className="relative numeri">{a}°{a === imp.anno ? ' · ora' : ''}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {annoVista !== imp.anno ? <EsamiAnnoPassato imp={imp} anno={annoVista} oggi={oggi} /> : <div className="grid items-start gap-5 tablet:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] tablet:gap-6">
        <div className="grid gap-5 tablet:gap-6">
          {daSegnare.length > 0 && (
            <section aria-labelledby="titolo-segnare" className="grid gap-3 rounded-scheda bg-superficie p-4 shadow-scheda tablet:p-5">
              <h2 id="titolo-segnare" className={nomeSezione}>Da segnare</h2>
              {daSegnare.map(({ g, e }) => (
                <div key={e.id} className="grid gap-2">
                  <p className="m-0 text-[0.95rem] font-bold">{nomeParte(g, e)}</p>
                  <FormEsito id={e.id} nome={e.id} chiave={chiave} data={e.data} stima={istantanea(e)} />
                </div>
              ))}
            </section>
          )}
          <section aria-labelledby="titolo-prep" className="grid gap-3">
            <h2 id="titolo-prep" className={nomeSezione}>In preparazione</h2>
            {inPrep.length ? (
              <ul className="m-0 grid list-none gap-4 p-0 desktop:grid-cols-2">
                <AnimatePresence initial={false} mode="popLayout">
                  {inPrep.map((g) => <SchedaEsame key={g.esame.nome} g={g} onConfigura={() => setConfigura(g.esame.nome)} />)}
                </AnimatePresence>
              </ul>
            ) : (
              <div className="grid gap-3 rounded-scheda bg-superficie p-5 shadow-scheda">
                <p className="m-0 max-w-[48ch] text-[1rem] font-semibold">Nessun esame nel piano.</p>
                <p className="m-0 max-w-[52ch] text-[0.92rem] text-testo-2">Aggiungi la data di un appello: l’esame entra nel piano e qui vedi quanto manca e a che punto sei.</p>
                <div><Pulsante onClick={() => setModale({ id: null })}><Icona nome="piu" size={18} />Aggiungi appello</Pulsante></div>
              </div>
            )}
          </section>
        </div>

        <div className="grid gap-5 tablet:gap-6">
          <section aria-labelledby="titolo-dapian" className="grid gap-3 rounded-scheda bg-superficie p-4 shadow-scheda tablet:p-5">
            <div className="flex items-baseline justify-between gap-2">
              <h2 id="titolo-dapian" className={nomeSezione}>Da pianificare</h2>
              <span className="text-dettaglio font-semibold text-testo-3 numeri">{filtrati.length} {filtrati.length === 1 ? 'esame' : 'esami'}</span>
            </div>
            <div role="group" aria-label="Filtra per semestre" className="flex flex-wrap gap-1 rounded-full bg-superficie-2 p-1">
              {FILTRI.map(([v, n]) => (
                <button key={v} type="button" aria-pressed={filtro === v} onClick={() => { setFiltro(v); setEspansa(false); }}
                  className={`relative h-11 flex-1 rounded-full px-3 text-[0.85rem] font-bold transition-colors ${filtro === v ? 'text-su-azione' : 'text-testo-2'}`}>
                  <Indicatore attivo={filtro === v} gruppo="filtro-semestre" className="bg-azione" /><span className="relative">{n}</span>
                </button>
              ))}
            </div>
            {visibili.length ? (
              <ul className="m-0 grid list-none gap-2 p-0">
                <AnimatePresence initial={false} mode="popLayout">
                  {visibili.map((g) => <RigaDaPianificare key={g.esame.nome} g={g} onData={() => setModale({ id: (g.parti.find((e) => e.stato === 'senza-data') ?? g.parti[0]).id })} />)}
                </AnimatePresence>
              </ul>
            ) : <p className="m-0 text-[0.92rem] text-testo-2">{daPian.length ? 'Nessun esame in questo semestre.' : 'Tutti gli esami hanno un appello: ottimo.'}</p>}
            {filtrati.length > MOSTRA_ALTRI && (
              <div><Pulsante variante="testo" className="!h-11 !px-1" aria-expanded={espansa} onClick={() => setEspansa(!espansa)}>
                {espansa ? 'Mostra meno' : `Mostra altri ${filtrati.length - MOSTRA_ALTRI}`}
              </Pulsante></div>
            )}
          </section>

          <section aria-labelledby="titolo-amici" className="grid gap-3 rounded-scheda bg-superficie p-4 shadow-scheda tablet:p-5">
            <h2 id="titolo-amici" className={nomeSezione}>Appelli degli amici</h2>
            {!amici.attivo ? (
              <p className="m-0 text-[0.92rem] text-testo-2">Con il profilo di gioco vedi le date che i tuoi amici del {imp.anno}° anno hanno scelto e le aggiungi con un tocco.</p>
            ) : (
              <>
                <AppelliConAmici imp={imp} condividi={amici.condividi} />
                {proposteElenco.length ? (
                  <ul aria-label="Appelli proposti dagli amici" className="m-0 grid list-none gap-2 p-0">
                    {proposteElenco.map((x) => (
                      <li key={`${x.id}${x.data}`} className="flex min-h-12 items-center gap-2 rounded-riga bg-superficie-2 py-1 pl-3 pr-1">
                        <span className="grid min-w-0 flex-1">
                          <span className="truncate text-[0.92rem] font-semibold">{nomeParte(x.g, x.e)}</span>
                          <span className="truncate text-dettaglio text-testo-3 numeri">{dataLunga(x.data)} · {x.nomi.join(', ')}</span>
                        </span>
                        <Pulsante variante="secondario" className="!h-11 !bg-superficie !px-3.5 !text-[0.85rem]" aria-label={`Aggiungi l’appello del ${dataLunga(x.data)} di ${nomeParte(x.g, x.e)}, proposto da ${x.nomi.join(', ')}`} onClick={() => aggiungiDaAmici(x)}>Aggiungi</Pulsante>
                      </li>
                    ))}
                  </ul>
                ) : <p className="m-0 text-[0.92rem] text-testo-2">Nessuna data nuova dai tuoi amici.</p>}
              </>
            )}
          </section>

          <LibrettoCard imp={imp} onApri={() => setLibretto(true)} />
        </div>
      </div>}

      {annoVista === imp.anno && <SceltaAttivita imp={imp} />}

      <p className="w-full text-dettaglio text-testo-3">
        Gli esami sono quelli del piano di studi 2025/26 di UniTS. Semestri e moduli sono quelli del piano ufficiale. Le ore consigliate sono una stima per una preparazione solida, non una garanzia: partono da un sondaggio anonimo tra studenti (per gli esami misurati le loro ore, per gli altri un valore per tipo di studio) e non scendono mai sotto lo studio individuale indicato nella scheda ufficiale dell’insegnamento. Tirocini e laboratori contano 3 ore per CFU. Si aggiorneranno con più risposte.
      </p>

      <AnimatePresence>{aperto && <ConfiguraEsame key={aperto.esame.nome} g={aperto} chiave={chiave} oggi={oggi} onChiudi={chiudiPannello} />}</AnimatePresence>
      <AnimatePresence>{modale && <ModaleAppello key="modale-appello" gruppi={gruppi} inizialeId={modale.id} chiave={chiave} oggi={oggi} onChiudi={(m) => { setModale(null); if (m) setToast(m); }} />}</AnimatePresence>
      <AnimatePresence>
        {libretto && (
          <Drawer titolo="Libretto" sottotitolo="Corona d’alloro e media" onChiudi={() => setLibretto(false)}>
            <div className="grid gap-5">
              <CoronaEsami imp={imp} />
              <Superati chiave={chiave} imp={imp} />
            </div>
          </Drawer>
        )}
      </AnimatePresence>
      <Toast testo={toast} />
    </div>
    </Proposte.Provider>
  );
}
