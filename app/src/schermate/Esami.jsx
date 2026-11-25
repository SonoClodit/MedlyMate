// Esami nel Planner: per ogni insegnamento del proprio anno le ore (fatto, nel piano, mancante), gli appelli
// con il verdetto di fattibilità, la scelta di quale dare, il semestre e la divisione in moduli.
import { useState } from 'react';
import piani from '@dati-piani';
import { formatoDurata, dataLunga, nomeLeggibile } from '@core/testi.js';
import { aggiungiAppello, scegliAppello, togliAppello, leggiModuli, righeModuli } from '@core/appelli.js';
import { validaModuli } from '@core/stato.js';
import { semestreDi, periodiDaCorsi } from '@core/semestri.js';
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

function Scheda({ e, chiave, oggi, sotto = false, piede }) {
  const Titolo = sotto ? 'h3' : 'h2';
  const coperto = e.fabbisognoMin > 0 && e.fattiMin >= e.fabbisognoMin;
  const conData = e.stato === 'in-linea' || e.stato === 'a-rischio';
  return (
    <article className={`grid gap-3 ${sotto ? 'border-t border-linea pt-4' : 'rounded-scheda bg-superficie p-4 shadow-scheda tablet:p-5'}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="grid min-w-0 gap-0.5">
          <Titolo className={`${sotto ? 'font-sans text-[1rem] font-bold tracking-normal' : 'text-sezione font-[650]'} leading-snug`}>{e.nome}</Titolo>
          <p className="text-dettaglio font-semibold text-testo-3 numeri">
            {cfu(e.cfu)} CFU · {ore(e.fabbisognoMin)} di studio stimate{conData ? ` · esame il ${dataLunga(e.data)}, ${quando(e.giorniMancanti)}` : ''}
          </p>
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
      {piede}
    </article>
  );
}

function Moduli({ esame, attuali, chiave }) {
  // Le righe scritte più una sola vuota in fondo: scrivendo nell'ultima ne compare un'altra (righeModuli).
  const iniziali = righeModuli(attuali?.length ? attuali.map((m) => ({ nome: m.nome, cfu: cfu(m.cfu) }))
    : (esame.moduli ?? []).map((nome) => ({ nome, cfu: '' })));
  const [righe, setRighe] = useState(iniziali);
  const [esito, setEsito] = useState(null);
  const cambia = (i, campo, v) => setRighe((r) => {
    const nuove = r.map((x, j) => (j === i ? { ...x, [campo]: v } : x));
    return nuove.at(-1).nome || nuove.at(-1).cfu ? [...nuove, { nome: '', cfu: '' }] : nuove;
  });
  const togli = (i) => { setRighe((r) => righeModuli(r.filter((_, j) => j !== i))); setEsito(null); };
  const salva = (ev) => {
    ev.preventDefault();
    const moduli = leggiModuli(righe);
    const errore = validaModuli(esame, moduli);
    if (errore) { setEsito({ errore }); return; }
    const tutti = leggi(CHIAVI.moduli, {});
    scrivi(CHIAVI.moduli, { ...tutti, [chiave]: { ...(tutti[chiave] ?? {}), [esame.nome]: moduli } });
    setEsito({ ok: `${moduli.length} moduli salvati: ognuno ha ora i suoi appelli` });
  };
  const riunisci = () => {
    const tutti = leggi(CHIAVI.moduli, {});
    const { [esame.nome]: _tolto, ...resto } = tutti[chiave] ?? {};
    scrivi(CHIAVI.moduli, { ...tutti, [chiave]: resto });
  };
  const base = esame.nome.replace(/[^a-z0-9]+/gi, '-');
  return (
    <form onSubmit={salva} noValidate className="grid gap-2">
      <h3 className="font-sans text-[0.95rem] font-bold tracking-normal">{attuali ? 'Moduli: modifica o riunisci' : 'Esame in più parti? Dividilo in moduli'}</h3>
      <p className="text-dettaglio text-testo-3">Ogni modulo avrà i suoi appelli e il suo carico di studio. I CFU devono fare in tutto {cfu(esame.cfu)}, come l’esame intero.</p>
      <div className="grid grid-cols-[minmax(0,1fr)_68px_44px] items-center gap-2">
        <span className="text-dettaglio font-semibold text-testo-3" aria-hidden="true">Modulo</span>
        <span className="text-dettaglio font-semibold text-testo-3" aria-hidden="true">CFU</span>
        <span />
        {righe.map((r, i) => [
          <input key={`n${i}`} id={`mod-${base}-nome-${i}`} value={r.nome} onChange={(ev) => cambia(i, 'nome', ev.target.value)} autoComplete="off"
            placeholder="Nome del modulo" aria-label={`Nome del modulo ${i + 1}`} className={`${CAMPO} min-w-0`} />,
          <input key={`c${i}`} id={`mod-${base}-cfu-${i}`} value={r.cfu} onChange={(ev) => cambia(i, 'cfu', ev.target.value)} inputMode="decimal"
            placeholder="0" aria-label={`CFU del modulo ${i + 1}`} className={`${CAMPO} min-w-0 numeri`} />,
          r.nome || r.cfu
            ? <button key={`t${i}`} type="button" onClick={() => togli(i)} aria-label={`Togli il modulo ${r.nome || i + 1}`}
                className="grid h-11 w-11 place-items-center rounded-full text-testo-3 hover:text-recupero"><Icona nome="chiudi" size={16} /></button>
            : <span key={`t${i}`} />,
        ])}
      </div>
      <Esito esito={esito} />
      <div className="flex flex-wrap gap-2">
        <Pulsante type="submit" className="!h-11">Salva i moduli</Pulsante>
        {attuali && <Pulsante variante="testo" onClick={riunisci}>Riunisci in un solo esame</Pulsante>}
      </div>
    </form>
  );
}

function Personalizza({ esame, semestre, attuali, chiave, imp }) {
  return (
    <details className="group rounded-riga bordo-sottile">
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-2 px-3 text-[0.9rem] font-semibold text-testo-2">
        Personalizza: semestre e moduli
        <Icona nome="freccia" size={16} className="rotate-90 transition-transform group-open:-rotate-90" />
      </summary>
      <div className="grid gap-5 border-t border-linea p-3">
        <label className="flex items-center justify-between gap-3 text-[0.9rem]">
          Semestre
          <select value={semestre} className={CAMPO}
            onChange={(ev) => scrivi(CHIAVI.impostazioni, { ...leggi(CHIAVI.impostazioni, {}), semestri: { ...(imp.semestri ?? {}), [esame.nome]: Number(ev.target.value) } })}>
            <option value={1}>1° semestre</option>
            <option value={2}>2° semestre o annuale</option>
          </select>
        </label>
        <Moduli key={JSON.stringify(attuali ?? null)} esame={esame} attuali={attuali} chiave={chiave} />
      </div>
    </details>
  );
}

export function Esami({ d, oggi }) {
  const { imp, chiave, esami } = d;
  const delCorso = piani.filter((e) => e.corso === imp.corso && e.anno === imp.anno);
  const moduliSalvati = leggi(CHIAVI.moduli, {})[chiave] ?? {};
  const periodi = periodiDaCorsi(leggi(CHIAVI.corsi, null)?.corsi ?? [], imp.anno);

  const inPiano = esami.filter((e) => e.stato === 'in-linea' || e.stato === 'a-rischio');
  const aRischio = inPiano.filter((e) => e.stato === 'a-rischio').length;
  const senza = esami.filter((e) => e.stato === 'senza-data').length;
  let frase = 'Nessun esame nel piano: aggiungi le date degli appelli e scegli quale dare.';
  if (inPiano.length) {
    frase = aRischio ? `${aRischio} ${aRischio === 1 ? 'esame è' : 'esami sono'} a rischio su ${inPiano.length} nel piano.` : `${inPiano.length} ${inPiano.length === 1 ? 'esame nel piano' : 'esami nel piano'}, tutti in linea.`;
    if (senza) frase += ` ${senza} ${senza === 1 ? 'è' : 'sono'} ancora senza data.`;
  }

  // Un gruppo per insegnamento (esame unico o diviso in moduli), poi per semestre.
  const gruppi = delCorso.map((esame) => {
    const parti = esami.filter((e) => (e.gruppo ?? e.id) === esame.nome);
    const attuali = moduliSalvati[esame.nome] && validaModuli(esame, moduliSalvati[esame.nome]) === null ? moduliSalvati[esame.nome] : null;
    return { esame, parti, attuali, semestre: semestreDi(esame, periodi, imp.semestri?.[esame.nome]) };
  }).filter((g) => g.parti.length);
  const primaData = (g) => g.parti.map((e) => e.data).filter(Boolean).sort()[0] ?? '9999';
  gruppi.sort((a, b) => primaData(a).localeCompare(primaData(b)) || a.esame.nome.localeCompare(b.esame.nome));

  return (
    <div className="grid gap-6">
      <p className="max-w-[60ch] text-[0.95rem] text-testo-2">{frase}</p>
      {[1, 2].map((n) => {
        const del = gruppi.filter((g) => g.semestre === n);
        if (!del.length) return null;
        return (
          <section key={n} aria-labelledby={`semestre-${n}`} className="grid gap-3">
            <h2 id={`semestre-${n}`} className="text-sezione font-[650]">{n === 1 ? '1° semestre' : '2° semestre e annuali'}</h2>
            <div className="grid gap-4 desktop:grid-cols-2 desktop:items-start">
              {del.map((g) => {
                const piede = <Personalizza esame={g.esame} semestre={g.semestre} attuali={g.attuali} chiave={chiave} imp={imp} />;
                if (g.parti.length === 1 && !g.parti[0].gruppo) return <Scheda key={g.esame.nome} e={g.parti[0]} chiave={chiave} oggi={oggi} piede={piede} />;
                return (
                  <article key={g.esame.nome} className="grid gap-3 rounded-scheda bg-superficie p-4 shadow-scheda tablet:p-5">
                    <div className="grid gap-0.5">
                      <h2 className="text-sezione font-[650] leading-snug">{nomeLeggibile(g.esame.nome)}</h2>
                      <p className="text-dettaglio font-semibold text-testo-3 numeri">{cfu(g.esame.cfu)} CFU · {g.parti.length} moduli con esami separati</p>
                    </div>
                    {g.parti.map((e) => <Scheda key={e.id} e={e} chiave={chiave} oggi={oggi} sotto />)}
                    {piede}
                  </article>
                );
              })}
            </div>
          </section>
        );
      })}
      <p className="max-w-[66ch] text-dettaglio text-testo-3">
        Gli esami sono quelli del piano di studi 2025/26 di UniTS. Le ore di studio sono una stima di 15 ore per CFU, da tarare. Il semestre è ricavato dagli orari pubblicati: se è sbagliato, cambialo da “Personalizza”.
      </p>
    </div>
  );
}
