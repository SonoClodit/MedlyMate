// Pagina Esami. In alto il libretto: tutti gli anni del corso, ogni esame superato o no, e si segna da lì per qualunque anno.
// Sotto il piano esami: si sceglie l'anno, si mettono le date degli appelli e si vedono le ore. Gli esami superati escono
// dal piano e restano nel libretto. Semestri e moduli vengono dal piano di studi ufficiale: lo studente può solo unire
// i moduli che si fanno lo stesso giorno (o separarli di nuovo).
import { createContext, useContext, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { PulsanteFocus } from '../componenti/AvvioFocus.jsx';
import { pianiDi } from '../dati/piani.js';
import { ANNI_CORSO } from '@core/annoCorso.js';
import { calcolaGiornata } from '@core/calcolo.js';
import { riepilogoEsami, rischiConPriorita } from '@core/esami.js';
import { impostaDifficolta, impostaPriorita, prioritaDi } from '@core/preferenzeEsame.js';
import { formatoDurata, dataLunga, nomeLeggibile, nomeAnno, ordinaleAnno } from '@core/testi.js';
import { aggiungiAppello, scegliAppello, togliAppello } from '@core/appelli.js';
import { gruppiModuli, idGruppo, cfuGruppo, unisciModuli, separaGruppo, appelliDopoUnione } from '@core/moduli.js';
import { semestreDi, periodiDaCorsi } from '@core/semestri.js';
import { impostaGiaStudiato, giaStudiato } from '@core/giorno.js';
import { superatiDi } from '@core/superati.js';
import { pagineDi, impostaPagine } from '@core/pagine.js';
import { registraEsito, annullaEsito, dopoEsito, esitoDi, corona, media, VOTI } from '@core/esiti.js';
import { Corona } from '../componenti/Corona.jsx';
import { StimaOre } from '../componenti/StimaOre.jsx';
import { useAppelliAmici } from '../dati/appelliamici.js';
import { proposteAmici } from '@core/appelliamici.js';
import { Pulsante, BarraTreParti, Badge } from '../componenti/base.jsx';
import { Esito, Scelta, Segmenti } from '../componenti/moduli.jsx';
import { SceltaAttivita } from '../componenti/SceltaAttivita.jsx';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { molle } from '@sistema/movimento.js';
import { Drawer, Modale } from '../componenti/Drawer.jsx';
import { Indicatore } from '../componenti/Indicatore.jsx';
import { Icona } from '../componenti/Icona.jsx';
import { useAvviso } from '../componenti/Avviso.jsx';
import { Interruttore } from '../componenti/Interruttore.jsx';
import { CHIAVI, leggi, scrivi } from '../dati/archivio.js';

const Proposte = createContext(new Map()); // date degli appelli proposte dagli amici, per esame

const ore = (min) => (min < 8 ? '0 h' : formatoDurata(Math.round(min / 15) * 15));
const cfu = (n) => String(n).replace('.', ',');
const virgola = (n) => String(n).replace('.', ',');
const CAMPO = 'campo h-11 rounded-campo px-3 text-[0.95rem] outline-none focus:shadow-[inset_0_0_0_2px_var(--grafica)]';
const ANNI = Array.from({ length: ANNI_CORSO }, (_, i) => i + 1);
const NOMI_CORSO = { medicina: 'Medicina e Chirurgia', odontoiatria: 'Odontoiatria e Protesi Dentaria' };
const SEZIONE = 'text-sezione font-[650]';

function salvaAppelli(chiave, nuovi) {
  const tutti = leggi(CHIAVI.appelli, {});
  scrivi(CHIAVI.appelli, { ...tutti, [chiave]: nuovi });
}

// Le pagine di materiale dell'esame: si chiedono insieme agli appelli e correggono la stima delle ore.
// Si salva uscendo dal campo o con Invio; vuoto o 0 = non indicato.
function PagineMateriale({ e, chiave }) {
  const salvate = pagineDi(leggi(CHIAVI.impostazioni, {}), chiave, e.id);
  const [testo, setTesto] = useState(salvate ? String(salvate) : '');
  const [errore, setErrore] = useState(null);
  const id = `pagine-${e.id.replace(/[^a-z0-9]+/gi, '-')}`;
  const salva = () => {
    const imp = leggi(CHIAVI.impostazioni, {});
    const r = impostaPagine(imp, chiave, e.id, testo);
    if (r.errore) { setErrore(r.errore); return; }
    setErrore(null);
    if (Number(testo.trim() || 0) !== pagineDi(imp, chiave, e.id)) scrivi(CHIAVI.impostazioni, r.imp);
  };
  return (
    <form onSubmit={(ev) => { ev.preventDefault(); salva(); }} noValidate className="grid gap-1">
      <label htmlFor={id} className="text-[0.9rem] font-semibold text-testo-2 numeri">{salvate ? `Pagine di materiale: ${salvate}` : 'Pagine di materiale'}</label>
      <input id={id} inputMode="numeric" value={testo} onChange={(ev) => { setTesto(ev.target.value.replace(/\D/g, '').slice(0, 6)); setErrore(null); }} onBlur={salva}
        placeholder="Quante pagine hai?" aria-describedby={`${id}-aiuto`} className={`${CAMPO} selezionabile w-full`} />
      <p id={`${id}-aiuto`} className="text-dettaglio text-testo-3">Scrivi quante pagine di materiale hai da studiare: rendono più affidabile il calcolo delle ore.</p>
      {errore && <p role="alert" className="text-dettaglio font-semibold text-recupero">{errore}</p>}
    </form>
  );
}

// Quanto pesa l'esame per lo studente: decide quale materia passa davanti e, se pesante, aggiunge ore.
const DIFFICOLTA_VOCI = [{ valore: 'leggero', testo: 'Leggero' }, { valore: 'normale', testo: 'Normale' }, { valore: 'pesante', testo: 'Pesante' }];
const DIFFICOLTA_FRASI = {
  leggero: 'Stesse ore, ma nel piano le altre materie passano prima.',
  normale: 'Ore e precedenza dalla stima.',
  pesante: 'Passa davanti alle altre materie e ha il 20% di ore in più.',
};
function Difficolta({ e, chiave }) {
  return (
    <div className="grid gap-1.5">
      <Segmenti etichetta="Quanto è pesante per te" valore={e.difficolta} opzioni={DIFFICOLTA_VOCI}
        onCambia={(v) => scrivi(CHIAVI.impostazioni, impostaDifficolta(leggi(CHIAVI.impostazioni, {}), chiave, e.id, v))} />
      <p aria-live="polite" className="m-0 text-dettaglio text-testo-3">{DIFFICOLTA_FRASI[e.difficolta]}</p>
    </div>
  );
}

// Le ore non bastano per tutti gli appelli scelti: quanto manca e a chi, e tre strade. Finché lo studente non sceglie,
// il piano copre prima l'appello più vicino.
function OreNonBastano({ gruppi, calcolo, chiave, oggi, onAppello }) {
  const parti = gruppi.flatMap((g) => conDataDi(g).map((e) => ({ g, e, nome: nomeParte(g, e) })));
  const scoperti = parti.filter((x) => x.e.mancantiMin > 0);
  const scelta = parti.find((x) => x.e.id === prioritaDi(leggi(CHIAVI.impostazioni, {}), chiave)) ?? null;
  if (!scoperti.length) return null;
  const nomi = new Map(parti.map((x) => [x.e.id, x.nome]));
  const dai = (id) => scrivi(CHIAVI.impostazioni, impostaPriorita(leggi(CHIAVI.impostazioni, {}), chiave, id));
  // la priorità si propone solo se a quell'esame servono davvero meno ore scoperte
  const proposte = scoperti.filter((x) => x !== scelta).map((x) => {
    const rischi = rischiConPriorita({ esami: calcolo.conData, id: x.e.id, oggi, liberi: calcolo.liberi, fattiMin: calcolo.fattiMin });
    return { ...x, suoi: rischi.find((r) => r.esameId === x.e.id)?.mancantiMin ?? 0, altri: rischi.filter((r) => r.esameId !== x.e.id) };
  }).filter((x) => x.suoi < x.e.mancantiMin);
  return (
    <section aria-labelledby="titolo-ore-mancanti" className="grid gap-3 rounded-scheda bg-superficie p-4 shadow-scheda tablet:p-5">
      <div className="flex gap-3">
        <Icona nome="avviso" size={20} className="mt-0.5 shrink-0 text-recupero" />
        <div className="grid gap-1">
          <h3 id="titolo-ore-mancanti" className="text-[1.1rem] font-[650] leading-snug">Le ore non bastano per tutti</h3>
          <ul className="m-0 grid list-none gap-0.5 p-0 text-[0.92rem] text-testo-2 numeri">
            {scoperti.map((x) => <li key={x.e.id}><b className="text-testo">{x.nome}</b>: mancano {ore(x.e.mancantiMin)} entro il {dataLunga(x.e.data)}</li>)}
          </ul>
          <p className="m-0 text-dettaglio text-testo-3">
            {scelta ? `Il piano copre prima ${scelta.nome}, come hai scelto.` : 'Finché non scegli, il piano copre prima l’appello più vicino.'}
          </p>
        </div>
      </div>
      {proposte.map((x) => (
        <div key={x.e.id} className="flex flex-wrap items-center justify-between gap-2 rounded-riga bg-superficie-2 py-2 pl-3 pr-2">
          <p className="m-0 min-w-0 flex-1 basis-52 text-[0.9rem] text-testo-2 numeri">
            Con la priorità a <b className="text-testo">{x.nome}</b>{x.suoi > 0 ? ` ne mancano ${ore(x.suoi)}` : ' le sue ore entrano tutte'}
            {x.altri.length > 0 && `, ma mancano ${x.altri.map((r) => `${ore(r.mancantiMin)} a ${nomi.get(r.esameId)}`).join(' e ')}`}.
          </p>
          <Pulsante variante="secondario" className="!h-11 !bg-superficie !px-4 !text-[0.88rem]" aria-label={`Dai la priorità a ${x.nome}`} onClick={() => dai(x.e.id)}>Dai priorità</Pulsante>
        </div>
      ))}
      <div className="flex flex-wrap items-center gap-2">
        {scoperti.map((x) => (
          <Pulsante key={x.e.id} variante="secondario" className="!h-auto min-h-11 !whitespace-normal !px-4 !py-2 !text-[0.88rem]" onClick={() => onAppello(x.g)}>Cambia appello di {x.nome}</Pulsante>
        ))}
        <a href="#profilo-ore" className="inline-flex min-h-11 items-center rounded-full bg-superficie-2 px-4 text-[0.88rem] font-semibold text-testo no-underline">Aumenta le ore</a>
        {scelta && <Pulsante variante="secondario" className="!h-11 !px-4 !text-[0.88rem]" onClick={() => dai(null)}>Togli la priorità</Pulsante>}
      </div>
    </section>
  );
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
      {e.stato !== 'passato' && <PagineMateriale e={e} chiave={chiave} />}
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

const testoVoto = (x) => (x?.voto == null ? null : x.lode ? '30 e lode' : String(x.voto));
const OPZIONI_VOTO = [{ valore: '', testo: 'Senza voto (idoneità)' }, ...VOTI.map((v) => ({ valore: String(v), testo: String(v) })), { valore: 'lode', testo: '30 e lode' }];
const ESITI_TESTO = { superato: 'Superato', 'non-superato': 'Non superato', 'non-presentato': 'Non sono andato' };

// la stima del MPE nel momento dell'esito: versione, ore del modello (senza profilo), profilo e ore studiate
const istantanea = (e) => (e.stima ? {
  versione: e.stima.versione, oreConsigliate: Math.round((e.stima.ore.consigliate / (e.stima.fattore || 1)) * 10) / 10,
  fattore: e.stima.fattore ?? 1, oreFatte: Math.round(((e.studiateMin ?? 0) / 60) * 10) / 10,
} : null);

// Com'è andato l'appello: superato (con il voto, facoltativo e visibile solo allo studente), non superato o saltato.
// Dal giorno dell'appello scelto; "soloSuperato" per chi l'ha già superato prima (bottone "Ho superato l'esame").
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
          {Object.entries(ESITI_TESTO).map(([valore, testo], i) => (
            <button key={valore} type="button" role="radio" tabIndex={esito === valore || (!ESITI_TESTO[esito] && i === 0) ? 0 : -1} aria-checked={esito === valore} onClick={() => { setEsito(valore); setErrore(null); }}
              className={`inline-flex h-11 items-center gap-1.5 rounded-full px-4 text-[0.9rem] font-bold transition-colors ${esito === valore ? 'bg-azione text-su-azione' : 'bg-superficie text-testo-2 bordo-sottile'}`}>
              {esito === valore && <Icona nome="spunta" size={16} />}{testo}
            </button>
          ))}
        </div>
      )}
      {esito === 'superato' && (
        <div className="grid gap-1">
          <Scelta etichetta="Voto (facoltativo)" valore={voto} onCambia={setVoto} opzioni={OPZIONI_VOTO} />
          <p className="text-dettaglio text-testo-3">Il voto lo vedi solo tu: non va nel profilo di gioco né in classifica. L’esame esce dal piano ed entra nel libretto, e la corona prende una foglia.</p>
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

// Una riga del libretto: un esame di un anno qualunque. Superato o no; si segna con il voto, se lo si vuole.
// La data non serve: vale quella in cui si segna. Togli riporta l'esame nel piano del suo anno.
function RigaLibretto({ e, oggi }) {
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
  const sem = e.scelta ? 'a scelta' : e.semestre === 'annuale' ? 'annuale' : `${e.semestre}° semestre`;
  return (
    <li className={`grid gap-2 rounded-riga p-2 pl-3 ${fatto ? 'bg-tenue' : 'bordo-sottile'}`}>
      <div className="flex min-h-11 items-center gap-2">
        <span className="grid min-w-0 flex-1">
          <span className="text-[0.92rem] font-semibold leading-snug">{nomeLeggibile(e.nome)}</span>
          <span className="text-dettaglio text-testo-3 numeri">{cfu(e.cfu)} CFU · {sem} · {fatto ? `superato${voto0 ? ` con ${voto0}` : ''}` : 'non ancora superato'}</span>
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

// Un anno del libretto: tutti i suoi esami, con il conteggio dei superati. L'anno impostato è aperto da subito.
const ORDINE_LIBRETTO = (e) => (e.scelta ? 4 : e.semestre === 1 ? 1 : e.semestre === 2 ? 2 : 3);
function AnnoLibretto({ imp, anno, oggi }) {
  const chiaveA = `${imp.corso}|${anno}`;
  const del = pianiDi(imp)
    .filter((e) => e.corso === imp.corso && e.anno === anno)
    .sort((a, b) => ORDINE_LIBRETTO(a) - ORDINE_LIBRETTO(b) || a.nome.localeCompare(b.nome));
  const salvati = superatiDi(imp, chiaveA);
  const n = del.filter((e) => salvati.includes(e.nome)).length;
  const pct = del.length ? Math.round((n / del.length) * 100) : 0;
  const corrente = anno === imp.anno;
  return (
    <details open={corrente || undefined} className="group overflow-hidden rounded-scheda bg-superficie shadow-scheda">
      <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 p-4 tablet:p-5">
        <span className="grid min-w-0 flex-1 gap-1">
          <span className="text-[1.02rem] font-[650] leading-snug">{nomeAnno(anno)}{corrente && <span className="font-semibold text-testo-3"> · ora</span>}</span>
          <span className="text-dettaglio font-semibold text-testo numeri">{n} su {del.length} superati</span>
        </span>
        <span aria-hidden="true" className="hidden h-1.5 w-24 shrink-0 overflow-hidden rounded-full bg-traccia tablet:block">
          <span className="block h-full rounded-full bg-grafica" style={{ width: `${pct}%` }} />
        </span>
        <Icona nome="freccia" size={16} className="shrink-0 rotate-90 text-testo-3 transition-transform group-open:-rotate-90" />
      </summary>
      <div className="grid gap-1.5 px-4 pb-4 tablet:px-5 tablet:pb-5">
        {del.length
          ? <ul className="m-0 grid list-none gap-1.5 p-0">{del.map((e) => <RigaLibretto key={e.nome} e={e} oggi={oggi} />)}</ul>
          : <p className="m-0 text-dettaglio text-testo-3">Nessun esame in questo anno.</p>}
      </div>
    </details>
  );
}

// Date degli appelli con gli amici dello stesso corso e anno: solo esame e data, solo se lo scegli
function AppelliConAmici({ imp, condividi }) {
  const cambia = (v) => scrivi(CHIAVI.impostazioni, { ...leggi(CHIAVI.impostazioni, {}), condividiAppelli: v });
  return (
    <label className="flex cursor-pointer items-center justify-between gap-4 rounded-riga bg-superficie-2 p-3 pl-4">
      <span className="grid gap-0.5">
        <span className="font-bold">Appelli con gli amici del {nomeAnno(imp.anno)}</span>
        <span className="text-dettaglio text-testo-3">Condividi solo esame e data degli appelli che inserisci; in cambio vedi quelli dei tuoi amici e li aggiungi con un tocco.</span>
      </span>
      <Interruttore role="switch" checked={condividi} onChange={(e) => cambia(e.target.checked)} />
    </label>
  );
}

// La corona che si riempie con gli esami superati di tutto il corso, e la media (privata)
function CoronaEsami({ imp }) {
  const c = corona(imp, pianiDi(imp), imp.corso);
  const m = media(imp, pianiDi(imp), imp.corso);
  const n = c.superati.length;
  if (!c.totale) return null;
  return (
    <section aria-labelledby="titolo-corona" className="grid gap-3 rounded-scheda bg-superficie p-3 pr-4 shadow-scheda tablet:p-5">
      <div className="flex items-center gap-4 tablet:gap-6">
        <Corona totale={c.totale} superati={n} size={112}>
          <span className="font-display text-[1.8rem] font-semibold leading-none numeri">{n}</span>
          <span className="text-dettaglio font-semibold text-testo numeri">su {c.totale}</span>
        </Corona>
        <div className="grid min-w-0 flex-1 gap-1">
          <h3 id="titolo-corona" className="text-[1.05rem] font-[650] leading-snug">La tua corona d’alloro</h3>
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
                  <span className="shrink-0 text-dettaglio font-semibold text-testo numeri">{cfu(cfuGruppo(esame, g))} CFU</span>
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
// Piano esami: un gruppo per insegnamento (esame unico o moduli), con le ore e la data dell'appello.
const LIVELLI = ['Avvio', 'In corso', 'Consolidato', 'Pronto'];
const livelloDi = (quota) => (quota >= 1 ? 3 : quota >= 0.6 ? 2 : quota >= 0.25 ? 1 : 0);
const FILTRI = [['tutti', 'Tutti'], [1, '1° sem.'], [2, '2° sem.'], ['annuale', 'Annuali']];
const MOSTRA_ALTRI = 5;

const nomeParte = (g, e) => (g.parti.length > 1 ? `${nomeLeggibile(g.esame.nome)} › ${e.nome === g.esame.nome ? 'tutti i moduli' : nomeLeggibile(e.nome)}` : nomeLeggibile(g.esame.nome));
const titoloParte = (g, e) => {
  const m = g.moduli?.find((x) => idGruppo(g.esame, x) === e.id);
  return m ? m.join(' + ') : 'Tutti i moduli insieme';
};
// il ripasso previsto (1 h per CFU) non entra tutto nei giorni prima dell'appello
function RipassoCorto({ parti }) {
  const corte = parti.filter((e) => e.ripassoCorto);
  if (!corte.length) {
    const tutto = parti.reduce((t, e) => t + (e.ripassoPrevistoMin ?? 0), 0);
    return tutto > 0 ? <p className="text-dettaglio text-testo-2">Ripasso previsto {formatoDurata(tutto)}.</p> : null;
  }
  const min = corte.reduce((t, e) => t + e.ripassoCorto.min, 0);
  const previsto = corte.reduce((t, e) => t + e.ripassoCorto.previstoMin, 0);
  return <p className="text-dettaglio text-testo-2">{min > 0 ? `Il ripasso è più corto del consigliato: ${formatoDurata(min)} invece di ${formatoDurata(previsto)}.` : `Non c’è tempo per il ripasso: ne servirebbero ${formatoDurata(previsto)}.`}</p>;
}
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

// La quota di oggi delle parti di un insegnamento: «Oggi 45 min di 2 h».
function QuotaOggi({ parti, materie }) {
  const ids = new Set(parti.map((e) => e.id));
  const di = materie.filter((m) => ids.has(m.esameId));
  if (!di.length) return null;
  return <p className="text-dettaglio font-semibold text-testo-2 numeri">{`Oggi ${formatoDurata(di.reduce((t, m) => t + m.fatto, 0))} di ${formatoDurata(di.reduce((t, m) => t + m.quota, 0))}`}</p>;
}

function SchedaEsame({ g, onConfigura, focus, materie = [] }) {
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
            <p className="text-dettaglio font-semibold text-testo numeri">{cfu(g.esame.cfu)} CFU{g.parti.length > 1 ? ` · ${g.parti.length} esami` : ''}</p>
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
          {conDataDi(g).some((e) => e.minimoRidotto) && <p className="text-dettaglio text-testo-2">Sessioni più corte del consigliato, per farci stare tutte le ore.</p>}
          <QuotaOggi parti={conDataDi(g)} materie={materie} />
          <RipassoCorto parti={conDataDi(g)} />
        </div>
        <div className="flex items-center gap-2" role="img" aria-label={`Livello di preparazione: ${LIVELLI[liv]}`}>
          <span className="flex gap-1" aria-hidden="true">{LIVELLI.map((l, i) => <span key={l} className={`h-1.5 w-6 rounded-full ${i <= liv ? 'bg-grafica' : 'bg-traccia'}`} />)}</span>
          <span className="text-dettaglio font-semibold text-testo-3">{LIVELLI[liv]}</span>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Pulsante variante="secondario" className="!h-11 !px-4 !text-[0.88rem]" onClick={onConfigura} aria-label={`Configura ${nome}`}><Icona nome="regola" size={16} />Configura</Pulsante>
        {focus && <PulsanteFocus esameId={p.id} nome={nome} etichetta="Focus" />}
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
        <span className="text-[0.92rem] font-semibold leading-snug [text-wrap:balance]">{nome}</span>
        <span className="text-dettaglio font-semibold text-testo-2 numeri">{cfu(g.esame.cfu)} CFU · {g.semestre === 'annuale' ? 'annuale' : `${g.semestre}° semestre`}</span>
      </span>
      <Pulsante variante="secondario" className="!h-11 !shrink-0 !bg-superficie !px-3.5 !text-[0.85rem]" onClick={onData} aria-label={`Aggiungi una data per ${nome}`}><Icona nome="piu" size={16} />Data</Pulsante>
    </motion.li>
  );
}

// Pannello "Configura esame": appelli e moduli, stima delle ore con studio pregresso. Si salva da solo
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
            <Difficolta e={e} chiave={chiave} />
            <StimaOre stima={e.stima} studiateMin={e.studiateMin} fabbisognoMin={e.fabbisognoMin} pagine={e.pagine} />
            <GiaStudiato e={e} oggi={oggi} />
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
          {parte && <GiaStudiato key={`gia-${parte.id}`} e={parte} oggi={oggi} />}{/* subito dopo la scelta dell'appello (U-05) */}
          <div className="flex justify-end"><Pulsante onClick={() => onChiudi(parte?.stato === 'in-linea' || parte?.stato === 'a-rischio' ? 'Esame nel piano' : undefined)}>Fatto</Pulsante></div>
        </>
      ) : <p className="text-[0.95rem] text-testo-2">Non ci sono esami a cui aggiungere un appello.</p>}
    </Modale>
  );
}

// Scheda del libretto in pagina: corona e media, il pulsante apre tutti gli anni a parte.
function LibrettoCard({ imp, onApri }) {
  const c = corona(imp, pianiDi(imp), imp.corso);
  const m = media(imp, pianiDi(imp), imp.corso);
  if (!c.totale) return null;
  return (
    <section aria-labelledby="titolo-libretto" className="flex items-center gap-4 rounded-scheda bg-superficie p-4 shadow-scheda tablet:p-5">
      <Corona totale={c.totale} superati={c.superati.length} size={96}>
        <span className="font-display text-[1.4rem] font-semibold leading-none numeri">{c.superati.length}</span>
        <span className="text-[0.75rem] font-semibold text-testo numeri">su {c.totale}</span>
      </Corona>
      <div className="grid min-w-0 flex-1 gap-1">
        <h2 id="titolo-libretto" className="text-[1.05rem] font-[650] leading-snug">Libretto</h2>
        <p className="m-0 text-dettaglio text-testo-3 numeri">
          {m ? <>Media <b className="text-testo">{virgola(m.ponderata)}</b> · base {virgola(m.base110)}/110, la vedi solo tu</> : 'Tutti gli anni: segna gli esami superati'}
        </p>
        <div><Pulsante variante="secondario" className="!h-11 !px-4 !text-[0.85rem]" onClick={onApri}>Apri il libretto<Icona nome="freccia" size={14} /></Pulsante></div>
      </div>
    </section>
  );
}

// Computer (dal breakpoint desktop): il blocco degli appelli degli amici va nella colonna di sinistra.
function useDesktop() {
  const q = '(min-width: 1180px)';
  return useSyncExternalStore(
    (cb) => { const m = window.matchMedia(q); m.addEventListener('change', cb); return () => m.removeEventListener('change', cb); },
    () => window.matchMedia(q).matches,
  );
}

export function Esami({ d, oggi }) {
  const { imp, esami } = d;
  const [annoP, setAnnoP] = useState(imp.anno); // anno del piano esami mostrato sotto il libretto
  const corrente = annoP === imp.anno;
  const chiaveP = `${imp.corso}|${annoP}`;

  // Il piano dell'anno impostato viene da d. Un altro anno si calcola solo per mostrare date e ore: non salva nulla,
  // e il piano di oggi resta quello dell'anno impostato.
  const calcoloP = useMemo(() => (corrente ? d.calcolo : calcolaGiornata({
    oggi, imp: { ...imp, anno: annoP }, lezioni: [], piani: pianiDi(imp),
    appelli: leggi(CHIAVI.appelli, {})[chiaveP] ?? {}, moduli: leggi(CHIAVI.moduli, {})[chiaveP] ?? {},
    fatti: d.fatti, pianoSalvato: null, chiave: chiaveP,
  })), [corrente, d, annoP, oggi, chiaveP, imp]);
  const esamiP = useMemo(() => (corrente ? esami : riepilogoEsami({
    esami: calcoloP.esami, oggi, liberi: calcoloP.liberi, fattiMin: calcoloP.fattiMin, piano: calcoloP.piano,
  })), [corrente, esami, calcoloP, oggi]);

  const moduliSalvati = leggi(CHIAVI.moduli, {})[chiaveP] ?? {};
  const appelliSalvati = leggi(CHIAVI.appelli, {})[chiaveP] ?? {};
  const periodi = periodiDaCorsi(leggi(CHIAVI.corsi, null)?.corsi ?? [], annoP);

  const amici = useAppelliAmici({ imp, chiave: d.chiave, oggi });
  const proposte = corrente ? proposteAmici(amici.remoti, appelliSalvati, oggi) : new Map();

  const [configura, setConfigura] = useState(null); // nome dell'esame (insegnamento) aperto nel pannello
  const [modale, setModale] = useState(null); // { id } aperta, id dell'esame preselezionato
  const [libretto, setLibretto] = useState(false); // il libretto (tutti gli anni) si apre a parte
  const [filtro, setFiltro] = useState('tutti');
  const [espansa, setEspansa] = useState(false);
  const setToast = useAvviso(); // esiti in basso, uguali in tutta l'app

  // Un gruppo per insegnamento (esame unico o moduli), ordinato per prima data. Gli esami superati non ci sono più.
  const gruppi = pianiDi(imp).filter((e) => e.corso === imp.corso && e.anno === annoP).map((esame) => {
    const parti = esamiP.filter((e) => (e.gruppo ?? e.id) === esame.nome);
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
    if (r.appelli !== appelliSalvati) salvaAppelli(chiaveP, r.appelli);
    setToast(r.esito.errore ? r.esito.errore : 'Appello aggiunto: l’esame è nel piano');
  };

  const bloccoAmici = corrente ? (
          <section aria-labelledby="titolo-amici" className="grid gap-3 rounded-scheda bg-superficie p-4 shadow-scheda tablet:p-5">
            <h3 id="titolo-amici" className="text-[1.1rem] font-[650] leading-snug">Appelli degli amici</h3>
            {!amici.attivo ? (
              <p className="m-0 text-[0.92rem] text-testo-2">Con il profilo di gioco vedi le date che i tuoi amici del {nomeAnno(imp.anno)} hanno scelto e le aggiungi con un tocco.</p>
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
  ) : null;

  const desktop = useDesktop();
  return (
    <Proposte.Provider value={proposte}>
    <div className="grid gap-8 pt-2 tablet:gap-10">
      {/* Titolo e libretto formano un solo blocco: il libretto è il contenuto della pagina, non un extra. */}
      <div className="grid gap-3">
        <header className="grid gap-0.5">
          <p className="text-dettaglio font-semibold text-testo-3">{NOMI_CORSO[imp.corso] ?? 'Il tuo corso'}</p>
          <h1 className="text-titolo font-[650]">Esami</h1>
        </header>
        {/* Libretto: tutti gli anni, ogni esame superato o no. Si segna da qui, per qualunque anno. */}
        <LibrettoCard imp={imp} onApri={() => setLibretto(true)} />
      </div>

      {/* Piano esami: scegli l'anno, metti le date degli appelli e vedi le ore. */}
      <section aria-labelledby="titolo-piano" className="grid gap-5 tablet:gap-6">
        <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
          <div className="grid gap-1">
            <h2 id="titolo-piano" className={SEZIONE}>Piano esami</h2>
            <p className="m-0 max-w-[60ch] text-[0.92rem] text-testo-2">Metti la data di un appello: vedi quante ore servono per quell’esame.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {corrente && aRischio > 0 && <PillolaNumero valore={aRischio} etichetta="a rischio" tono="recupero" />}
            <Pulsante className="!h-11" onClick={() => setModale({ id: null })}><Icona nome="piu" size={18} />Aggiungi appello</Pulsante>
          </div>
        </div>

        <div role="group" aria-label="Anno del piano esami" className="flex flex-wrap gap-1 rounded-full bg-superficie-2 p-1">
          {ANNI.map((a) => (
            <button key={a} type="button" aria-pressed={annoP === a}
              aria-label={a === imp.anno ? `${nomeAnno(a)}, anno che stai studiando` : nomeAnno(a)}
              onClick={() => { setAnnoP(a); setConfigura(null); setEspansa(false); setFiltro('tutti'); }}
              className={`relative h-11 min-w-11 flex-1 whitespace-nowrap rounded-full px-2 text-[0.85rem] font-bold transition-colors ${annoP === a ? 'text-su-azione' : 'text-testo-2'}`}>
              {annoP === a && <Indicatore attivo gruppo="anno-esami" className="bg-azione" />}
              <span className="numeri relative leading-tight">
                {ordinaleAnno(a)}
                {a === imp.anno && <span aria-hidden="true" className="absolute left-1/2 top-full mt-0.5 h-0.5 w-5 -translate-x-1/2 rounded-full bg-current" />}
              </span>
            </button>
          ))}
        </div>
        {/* Sempre presente, con spazio fisso per tre righe: cambiare anno non spinge più in giù il resto della pagina */}
        <p aria-live="polite" className="m-0 min-h-[3lh] text-dettaglio text-testo-3">
          {corrente
            ? <>Questo è l’anno che stai studiando: qui metti le date e vedi le ore.</>
            : <>Stai guardando il {nomeAnno(annoP)}: qui puoi mettere le date e vedere le ore. Il piano di studio di oggi resta quello del {nomeAnno(imp.anno)}.</>}
        </p>

        <div className="grid items-start gap-5 tablet:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] tablet:gap-6">
          <div className="grid gap-5 tablet:gap-6">
            {daSegnare.length > 0 && (
              <section aria-labelledby="titolo-segnare" className="grid gap-3 rounded-scheda bg-superficie p-4 shadow-scheda tablet:p-5">
                <h3 id="titolo-segnare" className="text-[1.1rem] font-[650] leading-snug">Da segnare</h3>
                <p className="m-0 text-dettaglio text-testo-3">Gli appelli già passati: com’è andata? Il superato va nel libretto.</p>
                {daSegnare.map(({ g, e }) => (
                  <div key={e.id} className="grid gap-2">
                    <p className="m-0 text-[0.95rem] font-bold">{nomeParte(g, e)}</p>
                    <FormEsito id={e.id} nome={e.id} chiave={chiaveP} data={e.data} stima={istantanea(e)} />
                  </div>
                ))}
              </section>
            )}
            <OreNonBastano gruppi={inPrep} calcolo={calcoloP} chiave={chiaveP} oggi={oggi} onAppello={(g) => setConfigura(g.esame.nome)} />
            <section aria-labelledby="titolo-prep" className="grid gap-3">
              <h3 id="titolo-prep" className="text-[1.1rem] font-[650] leading-snug">In preparazione</h3>
              {inPrep.length ? (
                <ul className="m-0 grid list-none gap-4 p-0 desktop:grid-cols-2">
                  <AnimatePresence initial={false} mode="popLayout">
                    {inPrep.map((g) => <SchedaEsame key={g.esame.nome} g={g} focus={corrente} materie={corrente ? d.avanzamento.materie : []} onConfigura={() => setConfigura(g.esame.nome)} />)}
                  </AnimatePresence>
                </ul>
              ) : (
                <div className="grid gap-3 rounded-scheda bg-superficie p-5 shadow-scheda">
                  <p className="m-0 max-w-[48ch] text-[1rem] font-semibold">Nessun esame in preparazione.</p>
                  <p className="m-0 max-w-[52ch] text-[0.92rem] text-testo-2">Aggiungi la data di un appello: l’esame entra nel piano e qui vedi quanto manca e a che punto sei.</p>
                  <div><Pulsante onClick={() => setModale({ id: null })}><Icona nome="piu" size={18} />Aggiungi appello</Pulsante></div>
                </div>
              )}
            </section>
            {desktop && bloccoAmici}
          </div>

          <div className="grid gap-5 tablet:gap-6">
            <section aria-labelledby="titolo-dapian" className="grid gap-3 rounded-scheda bg-superficie p-4 shadow-scheda tablet:p-5">
              <div className="flex items-baseline justify-between gap-2">
                <h3 id="titolo-dapian" className="text-[1.1rem] font-[650] leading-snug">Senza data</h3>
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
              ) : <p className="m-0 text-[0.92rem] text-testo-2">{daPian.length ? 'Nessun esame in questo semestre.' : 'Tutti gli esami di questo anno hanno un appello: ottimo.'}</p>}
              {filtrati.length > MOSTRA_ALTRI && (
                <div><Pulsante variante="testo" className="!h-11 !px-1" aria-expanded={espansa} onClick={() => setEspansa(!espansa)}>
                  {espansa ? 'Mostra meno' : `Mostra altri ${filtrati.length - MOSTRA_ALTRI}`}
                </Pulsante></div>
              )}
            </section>

            {!desktop && bloccoAmici}
          </div>
        </div>
      </section>

      <p className="w-full text-dettaglio text-testo-3">
        Gli esami sono quelli del piano di studi 2025/26 di UniTS. Semestri e moduli sono quelli del piano ufficiale. Le ore consigliate sono una stima per una preparazione solida, non una garanzia: partono da un sondaggio anonimo tra studenti (per gli esami misurati le loro ore, per gli altri un valore per tipo di studio) e non scendono mai sotto lo studio individuale indicato nella scheda ufficiale dell’insegnamento. Tirocini e laboratori contano 3 ore per CFU. Si aggiorneranno con più risposte.
      </p>

      <AnimatePresence>{aperto && <ConfiguraEsame key={`${chiaveP}|${aperto.esame.nome}`} g={aperto} chiave={chiaveP} oggi={oggi} onChiudi={chiudiPannello} />}</AnimatePresence>
      <AnimatePresence>
        {libretto && (
          <Drawer titolo="Libretto" sottotitolo="Tutti gli anni del corso" onChiudi={() => setLibretto(false)}>
            <div className="grid gap-5">
              <CoronaEsami imp={imp} />
              <div className="grid gap-3">
                {ANNI.map((a) => <AnnoLibretto key={a} imp={imp} anno={a} oggi={oggi} />)}
              </div>
              <SceltaAttivita imp={imp} />
            </div>
          </Drawer>
        )}
      </AnimatePresence>
      <AnimatePresence>{modale && <ModaleAppello key="modale-appello" gruppi={gruppi} inizialeId={modale.id} chiave={chiaveP} oggi={oggi} onChiudi={(m) => { setModale(null); if (m) setToast(m); }} />}</AnimatePresence>
    </div>
    </Proposte.Provider>
  );
}
