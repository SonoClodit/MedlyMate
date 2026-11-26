// Esami nel Planner: per ogni insegnamento del proprio anno le ore (fatto, nel piano, mancante), gli appelli
// con il verdetto di fattibilità e la scelta di quale dare. Semestre e moduli vengono dal piano di studi ufficiale:
// lo studente può solo unire i moduli che si fanno lo stesso giorno (o separarli di nuovo).
import { useState } from 'react';
import piani from '@dati-piani';
import { formatoDurata, dataLunga, nomeLeggibile } from '@core/testi.js';
import { aggiungiAppello, scegliAppello, togliAppello } from '@core/appelli.js';
import { gruppiModuli, idGruppo, cfuGruppo, cfuPraticiGruppo, unisciModuli, separaGruppo, appelliDopoUnione } from '@core/moduli.js';
import { semestreDi, periodiDaCorsi } from '@core/semestri.js';
import { impostaGiaStudiato, giaStudiato } from '@core/giorno.js';
import { segnaSuperato, togliSuperato, superatiDi } from '@core/superati.js';
import { usePercorso } from '../dati/percorso.js';
import { Timbri, LivelloEsame } from '../componenti/Percorso.jsx';
import { Pulsante, BarraTreParti, Sigillo, Badge } from '../componenti/base.jsx';
import { Esito } from '../componenti/moduli.jsx';
import { Icona } from '../componenti/Icona.jsx';
import { CHIAVI, leggi, scrivi } from '../dati/archivio.js';

const ore = (min) => (min < 8 ? '0 h' : formatoDurata(Math.round(min / 15) * 15));
const cfu = (n) => String(n).replace('.', ',');
const quando = (n) => (n === 0 ? 'oggi' : n === 1 ? 'domani' : `tra ${n} giorni`);
const CAMPO = 'h-11 rounded-campo bg-superficie px-3 text-[0.95rem] text-testo bordo-sottile outline-none focus:shadow-[inset_0_0_0_2px_var(--grafica)]';

function salvaAppelli(chiave, nuovi) {
  const tutti = leggi(CHIAVI.appelli, {});
  scrivi(CHIAVI.appelli, { ...tutti, [chiave]: nuovi });
}

function Appelli({ e, chiave, oggi }) {
  const [data, setData] = useState('');
  const [esito, setEsito] = useState(null);
  const tutti = () => leggi(CHIAVI.appelli, {})[chiave] ?? {};
  const aggiungi = (ev) => {
    ev.preventDefault();
    const r = aggiungiAppello(tutti(), e.id, data, oggi);
    if (r.appelli !== tutti()) salvaAppelli(chiave, r.appelli);
    setEsito(r.esito);
    if (!r.esito.errore) setData('');
  };
  const idEsito = `esito-${e.id.replace(/[^a-z0-9]+/gi, '-')}`;
  return (
    <div className="grid gap-2">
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
      <form onSubmit={aggiungi} noValidate className="flex flex-wrap items-center gap-2">
        <input type="date" value={data} onChange={(ev) => setData(ev.target.value)} min={oggi} className={`${CAMPO} min-w-0 flex-1`}
          aria-label={`Data del nuovo appello di ${e.nome}`} aria-describedby={idEsito} />
        <Pulsante type="submit" variante="secondario" className="!h-11">Aggiungi appello</Pulsante>
      </form>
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

// "Ho superato l'esame": con una conferma sul posto, l'insegnamento esce dal piano, da Focus e dal libretto in corso
function SegnaSuperato({ nome, chiave, oggi }) {
  const [chiedi, setChiedi] = useState(false);
  const imp = () => leggi(CHIAVI.impostazioni, {});
  if (!chiedi) {
    return <div><Pulsante variante="secondario" onClick={() => setChiedi(true)}><Icona nome="spunta" size={18} />Ho superato l’esame</Pulsante></div>;
  }
  return (
    <div role="group" aria-label={`Conferma: ${nomeLeggibile(nome)} superato`} className="grid gap-2 rounded-riga bg-tenue p-3">
      <p className="text-[0.92rem] text-testo">Togli <b>{nomeLeggibile(nome)}</b> dal piano? Le ore già studiate restano nei tuoi punti e nelle statistiche; se ti sbagli lo rimetti dalla fine di questa pagina.</p>
      <div className="flex flex-wrap gap-2">
        <Pulsante onClick={() => scrivi(CHIAVI.impostazioni, segnaSuperato(imp(), chiave, nome, oggi))}><Icona nome="spunta" size={18} />Sì, l’ho superato</Pulsante>
        <Pulsante variante="testo" onClick={() => setChiedi(false)}>Annulla</Pulsante>
      </div>
    </div>
  );
}

// Gli esami superati di questo corso e anno, con la data; si possono rimettere nel piano.
function Superati({ chiave, imp }) {
  const elenco = superatiDi(imp, chiave);
  if (!elenco.length) return null;
  return (
    <section aria-labelledby="titolo-superati" className="grid gap-3">
      <h2 id="titolo-superati" className="text-sezione font-[650]">Superati</h2>
      <ul className="m-0 grid list-none gap-2 p-0 desktop:grid-cols-2">
        {elenco.map((nome) => {
          const quando = imp.superatiQuando?.[`${chiave}|${nome}`];
          return (
            <li key={nome} className="flex min-h-[64px] items-center gap-3 rounded-scheda bg-superficie p-3 pl-4 shadow-scheda">
              <Sigillo size={36} className="shrink-0" />
              <span className="grid min-w-0 flex-1">
                <span className="font-bold leading-snug">{nomeLeggibile(nome)}</span>
                {quando && <span className="text-dettaglio text-testo-3">Segnato il {dataLunga(quando)}</span>}
              </span>
              <Pulsante variante="testo" onClick={() => scrivi(CHIAVI.impostazioni, togliSuperato(leggi(CHIAVI.impostazioni, {}), chiave, nome))}>Rimetti nel piano</Pulsante>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Scheda({ e, chiave, oggi, sotto = false, titolo, pratici = 0, percorso = null }) {
  const Titolo = sotto ? 'h3' : 'h2';
  const coperto = e.fabbisognoMin > 0 && e.fattiMin >= e.fabbisognoMin;
  const conData = e.stato === 'in-linea' || e.stato === 'a-rischio';
  return (
    <article className={`grid gap-3 ${sotto ? 'border-t border-linea pt-4' : 'rounded-scheda bg-superficie p-4 shadow-scheda tablet:p-5'}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="grid min-w-0 gap-0.5">
          <Titolo className={`${sotto ? 'font-sans text-[1rem] font-bold tracking-normal' : 'text-sezione font-[650]'} leading-snug`}>{titolo ?? e.nome}</Titolo>
          <p className="text-dettaglio font-semibold text-testo-3 numeri">
            {cfu(e.cfu)} CFU · {ore(e.fabbisognoMin)} di studio stimate{conData ? ` · esame il ${dataLunga(e.data)}, ${quando(e.giorniMancanti)}` : ''}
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
          : e.stato === 'passato' ? <Badge>Data passata</Badge> : null}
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
      {e.stato === 'senza-data' && (
        <p className="text-[0.92rem] text-testo-2">{e.appelli.length ? 'Scegli l’appello che vuoi dare: l’esame entra nel piano.' : 'Aggiungi la data di un appello per metterlo nel piano.'}</p>
      )}
      <Appelli e={e} chiave={chiave} oggi={oggi} />
      <GiaStudiato e={e} oggi={oggi} />
      {!sotto && <SegnaSuperato nome={e.gruppo ?? e.id} chiave={chiave} oggi={oggi} />}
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

const SEMESTRI = [[1, '1° semestre'], [2, '2° semestre'], ['annuale', 'Annuali']];

export function Esami({ d, oggi }) {
  const percorso = usePercorso(d, oggi);
  const { imp, chiave, esami } = d;
  const delCorso = piani.filter((e) => e.corso === imp.corso && e.anno === imp.anno);
  const moduliSalvati = leggi(CHIAVI.moduli, {})[chiave] ?? {};
  const periodi = periodiDaCorsi(leggi(CHIAVI.corsi, null)?.corsi ?? [], imp.anno);
  const appelliSalvati = leggi(CHIAVI.appelli, {})[chiave] ?? {};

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
  gruppi.sort((a, b) => primaData(a).localeCompare(primaData(b)) || a.esame.nome.localeCompare(b.esame.nome));

  return (
    <div className="grid gap-6">
      <p className="max-w-[60ch] text-[0.95rem] text-testo-2">{frase}</p>
      {SEMESTRI.map(([n, titolo]) => {
        const del = gruppi.filter((g) => g.semestre === n);
        if (!del.length) return null;
        return (
          <section key={n} aria-labelledby={`semestre-${n}`} className="grid gap-3">
            <h2 id={`semestre-${n}`} className="text-sezione font-[650]">{titolo}</h2>
            <div className="grid gap-4 desktop:grid-cols-2 desktop:items-start">
              {del.map((g) => {
                if (!g.moduli) return <Scheda key={g.esame.nome} e={g.parti[0]} chiave={chiave} oggi={oggi} percorso={percorso} />;
                const n = g.esame.moduli.length;
                const esamiN = g.moduli.length;
                return (
                  <article key={g.esame.nome} className="grid gap-3 rounded-scheda bg-superficie p-4 shadow-scheda tablet:p-5">
                    <div className="grid gap-0.5">
                      <h2 className="text-sezione font-[650] leading-snug">{nomeLeggibile(g.esame.nome)}</h2>
                      <p className="text-dettaglio font-semibold text-testo-3 numeri">
                        {cfu(g.esame.cfu)} CFU · {n} moduli {esamiN === 1 ? 'in un solo esame' : esamiN === n ? 'con esami separati' : `in ${esamiN} esami`}
                      </p>
                    </div>
                    {g.moduli.map((m) => [m, g.parti.find((e) => e.id === idGruppo(g.esame, m))]).filter(([, e]) => e).map(([m, e]) => (
                      <Scheda key={e.id} e={e} chiave={chiave} oggi={oggi} sotto titolo={e.gruppo ? m.join(' + ') : 'Tutti i moduli insieme'} pratici={cfuPraticiGruppo(g.esame, m)} percorso={percorso} />
                    ))}
                    <UnisciModuli key={JSON.stringify(g.moduli)} esame={g.esame} gruppi={g.moduli} chiave={chiave} />
                    <SegnaSuperato nome={g.esame.nome} chiave={chiave} oggi={oggi} />
                  </article>
                );
              })}
            </div>
          </section>
        );
      })}
      <Superati chiave={chiave} imp={imp} />
      <p className="max-w-[66ch] text-dettaglio text-testo-3">
        Gli esami sono quelli del piano di studi 2025/26 di UniTS. Semestri e moduli sono quelli del piano ufficiale. Le ore di studio sono una stima di 15 ore per CFU (3 per tirocini e laboratori), da tarare.
      </p>
    </div>
  );
}
