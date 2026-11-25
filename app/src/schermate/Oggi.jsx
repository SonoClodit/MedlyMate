// Oggi: cosa studiare adesso, a che punto è la giornata, a che punto è ogni esame (contratto in .impeccable/surfaces).
import { formatoDurata, orario, dataLunga, nomeLeggibile } from '@core/testi.js';
import { Scheda, Pulsante, Anello, BarraTreParti, Sigillo, Badge } from '../componenti/base.jsx';
import { Icona } from '../componenti/Icona.jsx';
import { cambiaFatto } from '../dati/useGiornata.js';
import { OggiCambia, PastiAbituali, useCambiaMateria } from './Ritocchi.jsx';
import { RigaPercorso, Timbri } from '../componenti/Percorso.jsx';

const saluto = (min) => (min < 13 * 60 ? 'Buongiorno' : min < 18 * 60 ? 'Buon pomeriggio' : 'Buonasera');
const ore = (min) => formatoDurata(Math.max(0, Math.round(min)));

export function prossimaAttivita(g, oraMin) {
  const aperte = g.daFare.filter((a) => !a.fatto);
  return aperte.find((a) => a.aMin > oraMin) ?? aperte[0] ?? null;
}

export function perche(a, esami) {
  if (a.tipo === 'recupero') return `${a.etichetta}. Queste ore escono da quelle che restano per l'esame, non si aggiungono ai prossimi giorni.`;
  const r = esami.find((e) => e.id === a.esameId);
  if (!r?.data) return a.dettaglio;
  if (r.mancantiMin > 0) return `Appello il ${dataLunga(r.data)}: ${ore(r.mancantiMin)} non trovano ancora posto nel piano, quindi oggi si parte da qui.`;
  const restano = r.fabbisognoMin - r.fattiMin;
  return `Appello il ${dataLunga(r.data)}, tra ${r.giorniMancanti} giorni. Restano ${ore(restano)} di studio, distribuite fino ad allora.`;
}

function Testa({ g, oraMin }) {
  return (
    <header className="grid gap-1 pt-2">
      <p className="text-dettaglio font-semibold text-testo-3">{g.giorno} {g.titolo}</p>
      <h1 className="text-titolo font-[650] leading-tight">{saluto(oraMin)}</h1>
      {g.frase && <p className="max-w-[60ch] text-[0.95rem] text-testo-2">{g.frase}</p>}
    </header>
  );
}

function Prossima({ a, esami, onAvvia, inCorso }) {
  return (
    <Scheda aria-labelledby="prossima-titolo" className="grid gap-3">
      <div className="flex items-start justify-between gap-3">
        <div className="grid min-w-0 gap-0.5">
          <h2 id="prossima-titolo" className="text-sezione font-[650] leading-snug">{a.esame}</h2>
          <p className="text-[0.9rem] text-testo-2">{a.etichetta} · prossima attività</p>
        </div>
        <Badge tono={a.tipo === 'recupero' ? 'recupero' : 'verde'}>{orario(a.daMin)}–{orario(a.aMin)}</Badge>
      </div>
      <p className="flex gap-2 text-dettaglio leading-relaxed text-testo-3">
        <Icona nome="info" size={16} className="mt-0.5 shrink-0" />
        <span>{perche(a, esami)}</span>
      </p>
      <div className="flex flex-wrap items-center gap-2">
        {inCorso
          ? <Pulsante onClick={() => { location.hash = '#focus'; }}><Icona nome="focus" size={18} />Torna a Focus</Pulsante>
          : <Pulsante onClick={() => onAvvia(a)}><Icona nome="avvia" size={16} />Avvia Focus</Pulsante>}
        <span className="ml-auto font-display text-[1rem] font-semibold text-testo-2 numeri">{ore(a.minuti)}</span>
      </div>
    </Scheda>
  );
}

function BarraGiorno({ g, opzioni, oraMin }) {
  const inizio = Math.min(opzioni.inizioMin ?? 480, ...g.lezioni.map((l) => l.daMin), ...g.daFare.map((a) => a.daMin));
  const fine = Math.max(opzioni.fineMin ?? 1320, ...g.lezioni.map((l) => l.aMin), ...g.daFare.map((a) => a.aMin));
  const span = Math.max(60, fine - inizio);
  const x = (m) => `${((m - inizio) / span) * 100}%`;
  const w = (a, b) => `${((b - a) / span) * 100}%`;
  const segni = [
    ...g.lezioni.filter((l) => l.stato !== 'annullata').map((l) => ({ ...l, colore: l.tipo === 'lezione' || l.tipo === 'tirocinio' ? 'bg-lezione' : 'bg-impegno opacity-60' })),
    ...g.daFare.map((a) => ({ ...a, colore: a.fatto ? 'bg-grafica' : 'bg-da-fare' })),
  ];
  const tacche = [];
  for (let h = Math.ceil(inizio / 60) * 60; h <= fine; h += 240) tacche.push(h);
  return (
    <div className="grid gap-1.5" aria-hidden="true">
      <div className="relative h-2.5 rounded-full bg-traccia">
        {segni.map((s, i) => (
          <span key={i} className={`absolute top-0 h-full rounded-full ${s.colore}`} style={{ left: x(s.daMin), width: `max(4px, calc(${w(s.daMin, s.aMin)} - 2px))` }} />
        ))}
        {oraMin >= inizio && oraMin <= fine && (
          <span className="absolute -top-1 h-[18px] w-0.5 rounded-full bg-testo" style={{ left: x(oraMin) }} />
        )}
      </div>
      <div className="relative h-4 text-[0.68rem] font-semibold text-testo-3 numeri">
        {tacche.map((h) => { const q = (h - inizio) / span; return <span key={h} className="absolute" style={{ left: x(h), transform: `translateX(-${Math.round(q * 100)}%)` }}>{orario(h)}</span>; })}
      </div>
    </div>
  );
}

function Riga({ voce, oggi, d, onAvvia, onCambia }) {
  if (voce.pausa) {
    const p = voce.pausa;
    return (
      <li className="flex items-center gap-3 py-2 pl-5 text-dettaglio text-testo-3">
        <span className="numeri">{orario(p.daMin)}–{orario(p.aMin)}</span>
        <span>Pausa consigliata · {ore(p.aMin - p.daMin)}</span>
      </li>
    );
  }
  if (voce.lezione) {
    const l = voce.lezione;
    return (
      <li className={`flex items-center gap-3 py-2.5 ${l.stato === 'annullata' ? 'opacity-60' : ''}`}>
        <span className={`h-2 w-2 shrink-0 rounded-full ${l.tipo === 'lezione' || l.tipo === 'tirocinio' ? 'bg-lezione' : 'bg-impegno'}`} />
        <span className="grid min-w-0">
          <span className={`text-[0.92rem] text-testo-2 ${l.stato === 'annullata' ? 'line-through' : ''}`}>{l.titolo}</span>
          <span className="text-dettaglio font-semibold text-testo-3 numeri">{orario(l.daMin)}–{orario(l.aMin)}{l.stato === 'annullata' ? ' · annullata' : ''}</span>
        </span>
      </li>
    );
  }
  const a = voce.studio;
  return (
    <li className="flex items-center gap-1 py-1.5">
      <div className="grid min-w-0 flex-1 gap-0">
        <span className={`text-[0.95rem] font-bold leading-snug ${a.fatto ? 'text-testo-3' : ''}`}>{a.esame}</span>
        <span className={`text-dettaglio numeri ${a.tipo === 'recupero' ? 'text-recupero font-semibold' : 'text-testo-3'}`}>{orario(a.daMin)}–{orario(a.aMin)} · {a.etichetta} · {ore(a.minuti)}</span>
      </div>
      <button type="button" onClick={() => onCambia(a)} className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-testo-3 hover:bg-superficie-2 hover:text-azione"
        aria-label={a.fatto ? `${a.esame}: ho studiato altro` : `Cambia materia al posto di ${a.esame}`}>
        <Icona nome="cambia" size={18} />
      </button>
      {a.fatto && <span className="h-11 w-11 shrink-0" aria-hidden="true" />}
      {!a.fatto && (
        <button type="button" onClick={() => onAvvia(a)} className="grid h-11 w-11 place-items-center rounded-full text-azione hover:bg-tenue" aria-label={`Avvia Focus su ${a.esame}`}>
          <Icona nome="avvia" size={16} />
        </button>
      )}
      <button type="button" onClick={() => cambiaFatto(a.id, d, oggi)} aria-pressed={Boolean(a.fatto)}
        aria-label={a.fatto ? `${a.esame}: fatto, tocca per togliere la spunta` : `Segna ${a.esame} come fatto`}
        className={`grid h-11 w-11 shrink-0 place-items-center rounded-full transition-colors ${a.fatto ? 'bg-grafica text-su-azione' : 'bordo-sottile text-testo-3 hover:text-azione'}`}>
        <Icona nome="spunta" size={18} />
      </button>
    </li>
  );
}

function Giornata({ d, oggi, oraMin, onAvvia, onCambia }) {
  const { g, registratoOggi, pianificatoOggi } = d;
  const fatti = g.daFare.filter((a) => a.fatto).length;
  const completa = g.daFare.length > 0 && fatti === g.daFare.length;
  const voci = [
    ...g.lezioni.map((l) => ({ daMin: l.daMin, lezione: l })),
    ...g.daFare.map((a) => ({ daMin: a.daMin, studio: a })),
    ...(g.pause ?? []).map((p) => ({ daMin: p.daMin, pausa: p })),
  ].sort((p, q) => p.daMin - q.daMin);
  return (
    <Scheda aria-labelledby="giornata-titolo" className="grid gap-4">
      <h2 id="giornata-titolo" className="sr-only">La giornata</h2>
      <div className="grid grid-cols-[88px_minmax(0,1fr)] items-center gap-4">
        <Anello valore={registratoOggi} totale={pianificatoOggi} etichetta={`Studio registrato oggi ${ore(registratoOggi)} su ${ore(pianificatoOggi)} pianificate`}>
          {completa ? <Sigillo size={52} /> : (
            <div>
              <b className="block font-display text-[1.3rem] font-bold tracking-tight numeri">{orario(registratoOggi).replace(/^0/, '')}</b>
              <small className="mt-1 block text-[0.64rem] font-semibold text-testo-3 numeri">di {orario(pianificatoOggi).replace(/^0/, '')}</small>
            </div>
          )}
        </Anello>
        <dl className="grid gap-1.5 text-[0.85rem]">
          {[['Studio registrato', ore(registratoOggi)], ['Pianificato oggi', ore(pianificatoOggi)], ['Sessioni fatte', `${fatti} di ${g.daFare.length}`]].map(([k, v]) => (
            <div key={k} className="flex justify-between gap-2 border-b border-linea pb-1.5 last:border-0 last:pb-0">
              <dt className="text-testo-2">{k}</dt><dd className="m-0 font-bold numeri">{v}</dd>
            </div>
          ))}
        </dl>
      </div>
      <BarraGiorno g={g} opzioni={d.opzioniOggi} oraMin={oraMin} />
      {voci.length > 0 ? (
        <ul className="m-0 grid list-none divide-y divide-linea p-0">
          {voci.map((v, i) => <Riga key={v.studio?.id ?? (v.pausa ? `p${v.daMin}` : `l${i}`)} voce={v} oggi={oggi} d={d} onAvvia={onAvvia} onCambia={onCambia} />)}
        </ul>
      ) : (
        <p className="text-[0.9rem] text-testo-3">Oggi non ci sono lezioni né studio in programma.</p>
      )}
    </Scheda>
  );
}

export function Libretto({ esami, compatto = false, percorso = null }) {
  const attivi = esami.filter((e) => e.stato === 'in-linea' || e.stato === 'a-rischio');
  const senzaData = esami.filter((e) => e.stato === 'senza-data').length;
  return (
    <Scheda aria-labelledby="libretto-titolo" className="grid gap-1">
      <div className="flex items-baseline justify-between gap-3 pb-2">
        <h2 id="libretto-titolo" className="text-sezione font-[650]">Il tuo libretto</h2>
        <span className="text-dettaglio font-semibold text-testo-3">{attivi.length} {attivi.length === 1 ? 'esame' : 'esami'} in programma</span>
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)_40px_60px] gap-2 border-b border-linea pb-2 text-[0.72rem] font-semibold text-testo-3">
        <span>Esame</span><span className="text-right">CFU</span><span className="text-right">Appello</span>
      </div>
      {attivi.map((e) => {
        const coperto = e.fattiMin >= e.fabbisognoMin;
        return (
          <article key={e.id} className="grid grid-cols-[minmax(0,1fr)_40px_60px] items-baseline gap-x-2 gap-y-1.5 border-b border-linea py-3 last:border-0">
            <h3 className="min-w-0 font-sans text-[0.92rem] font-bold leading-snug tracking-normal">
              {e.nome}
              <span className="mt-0.5 block text-dettaglio font-semibold text-testo-3">{dataLunga(e.data)}</span>
            </h3>
            <span className="text-right font-display text-[1rem] font-semibold numeri">{e.cfu}</span>
            <span className="text-right font-display text-[1rem] font-semibold numeri">
              {e.giorniMancanti}<small className="block font-sans text-[0.66rem] font-semibold text-testo-3">{e.giorniMancanti === 1 ? 'giorno' : 'giorni'}</small>
            </span>
            <div className="col-span-3">
              <BarraTreParti fatto={e.fattiMin} pianificato={e.pianificatiMin} fabbisogno={e.fabbisognoMin}
                etichetta={`${e.nome}: ${ore(e.fattiMin)} fatte, ${ore(e.pianificatiMin)} nel piano, ${ore(e.mancantiMin)} mancanti, su ${ore(e.fabbisognoMin)}`} />
            </div>
            <div className="col-span-3 flex min-h-[20px] flex-wrap items-center gap-x-3 gap-y-1 text-dettaglio font-semibold text-testo-3 numeri">
              <span><b className="text-testo-2">{ore(e.fattiMin)}</b> fatte</span>
              {e.pianificatiMin > 0 && <span><b className="text-testo-2">{ore(e.pianificatiMin)}</b> nel piano</span>}
              {e.mancantiMin > 0 && <span className="text-recupero">{ore(e.mancantiMin)} mancanti</span>}
              {coperto ? <><span>ore coperte</span><Sigillo size={34} className="-my-2 ml-auto" /></>
                : percorso?.attivo && <Timbri x={percorso.perEsame.get(e.id)} className="ml-auto" />}
            </div>
          </article>
        );
      })}
      {!compatto && senzaData > 0 && (
        <p className="pt-2 text-dettaglio text-testo-3">
          {senzaData === 1 ? '1 esame non ha' : `${senzaData} esami non hanno`} ancora un appello scelto. <a href="#planner">Scegli gli appelli</a>
        </p>
      )}
    </Scheda>
  );
}

function Avvisi({ avvisi }) {
  if (!avvisi.length) return null;
  return avvisi.map((a, i) => (
    <section key={i} className="flex gap-3 rounded-scheda p-4 text-[0.9rem] shadow-scheda bg-superficie" role="status">
      <Icona nome="avviso" size={20} className="mt-0.5 shrink-0 text-recupero" />
      <div className="grid gap-1">
        <h2 className="font-sans text-[0.95rem] font-bold tracking-normal">{a.titolo}</h2>
        <p className="text-testo-2">{a.testo}</p>
      </div>
    </section>
  ));
}

function Vuoto({ lezioniScaricate }) {
  return (
    <Scheda className="grid gap-3">
      <h2 className="text-sezione font-[650]">Il piano parte dagli appelli</h2>
      <p className="text-[0.95rem] text-testo-2">
        Scegli la data di almeno un appello: MedlyMate calcola le ore che servono e le distribuisce nei giorni liberi
        {lezioniScaricate ? ', intorno alle tue lezioni.' : '. Le lezioni si scaricano da orari.units.it appena scegli corso e anno.'}
      </p>
      <div><Pulsante onClick={() => { location.hash = '#planner'; }}>Scegli gli appelli</Pulsante></div>
    </Scheda>
  );
}

export function Oggi({ d, oggi, oraMin, onAvvia, inCorso = false, percorso = null }) {
  const a = prossimaAttivita(d.g, oraMin);
  const nomeEsame = (id) => nomeLeggibile(d.calcolo.esami.find((e) => e.id === id)?.nome ?? id);
  const avvia = (x) => onAvvia({ esameId: x.esameId, argomento: x.etichetta, bloccoId: x.id, nome: nomeEsame(x.esameId), minuti: x.minuti });
  const cambio = useCambiaMateria();
  return (
    <div className="grid gap-4 tablet:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] tablet:items-start tablet:gap-5">
      <div className="grid gap-2 tablet:col-span-2"><Testa g={d.g} oraMin={oraMin} />{d.conAppelli && <RigaPercorso p={percorso} />}</div>
      <div className="grid gap-4">
        {!d.conAppelli ? <Vuoto lezioniScaricate={d.lezioniScaricate} /> : a && <Prossima a={a} esami={d.esami} onAvvia={avvia} inCorso={inCorso} />}
        <Avvisi avvisi={d.g.avvisi} />
        {(d.g.daFare.length > 0 || d.g.lezioni.length > 0) && <Giornata d={d} oggi={oggi} oraMin={oraMin} onAvvia={avvia} onCambia={cambio.apri} />}
        {d.conAppelli && <PastiAbituali d={d} oggi={oggi} oraMin={oraMin} />}
        {d.conAppelli && <OggiCambia d={d} oggi={oggi} oraMin={oraMin} />}
      </div>
      {d.conAppelli && <Libretto esami={d.esami} percorso={percorso} />}
      {cambio.foglio(d, oggi)}
    </div>
  );
}
