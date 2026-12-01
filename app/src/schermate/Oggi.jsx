// Oggi: cosa studiare adesso, a che punto è la giornata, a che punto è ogni esame (contratto in .impeccable/surfaces).
import { formatoDurata, orario, dataLunga, nomeLeggibile } from '@core/testi.js';
import { Scheda, Pulsante, BarraTreParti, Sigillo, Badge } from '../componenti/base.jsx';
import { Moneta } from '../componenti/Moneta.jsx';
import { PUNTI } from '@core/traguardi.js';
import { Icona } from '../componenti/Icona.jsx';
import { cambiaFatto } from '../dati/useGiornata.js';
import { OggiCambia, PastiAbituali, useCambiaMateria } from './Ritocchi.jsx';
import { Timbri } from '../componenti/Percorso.jsx';
import { RigaCheckin } from '../componenti/Checkin.jsx';
import { ModalitaEsame } from '../componenti/ModalitaEsame.jsx';
import { argomentiDi, argomentiPerSessioni } from '@core/argomenti.js';
import { CHIAVI, leggi } from '../dati/archivio.js';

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
      <h1 className="text-titolo font-[650] leading-tight">{saluto(oraMin)}</h1>
      <p className="max-w-[60ch] text-[0.95rem] text-testo-2"><span className="font-semibold text-testo">{g.giorno} {g.titolo}.</span> {g.frase}</p>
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

// Il turno come una tabella di reparto: orari a sinistra, una linea, e su di essa le sessioni (schede con quanto
// valgono in MedlyPoints e le azioni), le pause consigliate, i pasti e le lezioni (righe leggere), e "Adesso".
function Nodo({ tipo, fatto = false }) {
  const stile = tipo === 'studio'
    ? (fatto ? 'bg-grafica shadow-[0_0_0_4px_var(--tenue)]' : 'bg-superficie shadow-[inset_0_0_0_2px_var(--grafica)]')
    : tipo === 'lezione' ? 'bg-lezione' : 'bg-impegno';
  return <span aria-hidden="true" className={`relative z-10 mt-1.5 h-3 w-3 shrink-0 rounded-full ${stile}`} />;
}

function Ora({ min, attenuata = false }) {
  return <span className={`w-12 shrink-0 pt-0.5 text-right text-dettaglio font-semibold numeri ${attenuata ? 'text-testo-3' : 'text-testo-2'}`}>{orario(min)}</span>;
}

function Riga({ voce, oggi, d, onAvvia, onCambia }) {
  if (voce.adesso) {
    return (
      <li className="flex items-center gap-3 py-1" aria-label={`Adesso, ${orario(voce.daMin)}`}>
        <span className="w-12 shrink-0 text-right text-[0.72rem] font-bold text-azione numeri">{orario(voce.daMin)}</span>
        <span aria-hidden="true" className="relative z-10 h-2 w-3 shrink-0 rounded-full bg-azione" />
        <span aria-hidden="true" className="h-0.5 flex-1 rounded-full bg-azione/60" />
        <span className="text-[0.72rem] font-bold text-azione">Adesso</span>
      </li>
    );
  }
  if (voce.pausa) {
    const p = voce.pausa;
    return (
      <li className="flex items-start gap-3 py-1.5">
        <Ora min={p.daMin} attenuata />
        <span aria-hidden="true" className="relative z-10 mt-1.5 h-3 w-3 shrink-0 rounded-full border border-dashed border-testo-3/60 bg-fondo" />
        <span className="text-dettaglio text-testo-3">Pausa consigliata · {ore(p.aMin - p.daMin)}</span>
      </li>
    );
  }
  if (voce.lezione) {
    const l = voce.lezione;
    const evento = ['pausa', 'pasto', 'uscita'].includes(l.tipo);
    return (
      <li className={`flex items-start gap-3 py-2 ${l.stato === 'annullata' ? 'opacity-60' : ''}`}>
        <Ora min={l.daMin} attenuata />
        <Nodo tipo={evento ? 'evento' : 'lezione'} />
        <span className="grid min-w-0">
          <span className={`text-[0.92rem] ${evento ? 'text-testo-2' : 'font-semibold text-testo'} ${l.stato === 'annullata' ? 'line-through' : ''}`}>{l.titolo}</span>
          <span className="text-dettaglio text-testo-3 numeri">fino alle {orario(l.aMin)}{l.stato === 'annullata' ? ' · annullata' : l.luogo ? ` · ${l.luogo}` : ''}</span>
        </span>
      </li>
    );
  }
  const a = voce.studio;
  return (
    <li className="flex items-start gap-3 py-1.5">
      <Ora min={a.daMin} />
      <Nodo tipo="studio" fatto={a.fatto} />
      <div className={`grid min-w-0 flex-1 gap-2 rounded-riga p-3 ${a.fatto ? 'bg-tenue' : 'bg-superficie-2'}`}>
        <div className="flex items-start justify-between gap-2">
          <div className="grid min-w-0">
            <span className={`truncate text-[0.98rem] font-bold leading-snug ${a.fatto ? 'text-testo-2' : ''}`}>{a.esame}</span>
            {voce.argomenti?.length > 0 && !a.fatto && (
              <span className="order-last mt-1 text-[0.85rem] text-testo-2"><span className="text-testo-3">Argomenti: </span>{voce.argomenti.map((x) => x.titolo).join(' · ')}</span>
            )}
            <span className={`text-dettaglio numeri ${a.tipo === 'recupero' ? 'font-semibold text-recupero' : 'text-testo-3'}`}>{orario(a.daMin)}–{orario(a.aMin)}{a.tipo === 'studio' && !a.modalitaEsame ? '' : ` · ${a.etichetta}`} · <span className="whitespace-nowrap">{ore(a.minuti)}</span></span>
          </div>
          <span className={`inline-flex shrink-0 items-center gap-1 font-display text-[0.9rem] font-bold numeri ${a.fatto ? 'text-moneta-testo' : 'text-testo-3'}`}
            aria-label={a.fatto ? `Guadagnati ${PUNTI.sessione} MedlyPoints` : `Vale ${PUNTI.sessione} MedlyPoints`}>
            <Moneta size={18} className={a.fatto ? '' : 'opacity-60 grayscale'} />+{PUNTI.sessione}
          </span>
        </div>
        <div className="flex items-center gap-1 max-[380px]:flex-wrap">
          <button type="button" onClick={() => cambiaFatto(a.id, d, oggi)} aria-pressed={Boolean(a.fatto)}
            aria-label={`${a.fatto ? 'Fatta' : 'Segna fatta'}: ${a.esame}`}
            className={`inline-flex h-11 items-center gap-2 whitespace-nowrap rounded-full pl-2.5 pr-4 text-[0.88rem] font-bold transition-colors ${a.fatto ? 'bg-grafica text-su-azione' : 'bg-superficie text-testo-2 bordo-sottile hover:text-azione'}`}>
            <Icona nome="spunta" size={18} />{a.fatto ? 'Fatta' : 'Segna fatta'}
          </button>
          {!a.fatto && (
            <button type="button" onClick={() => onAvvia(a)} className="grid h-11 w-11 place-items-center rounded-full text-azione hover:bg-tenue" aria-label={`Avvia Focus su ${a.esame}`}>
              <Icona nome="avvia" size={16} />
            </button>
          )}
          <button type="button" onClick={() => onCambia(a)} className="ml-auto grid h-11 w-11 shrink-0 place-items-center rounded-full text-testo-3 hover:bg-superficie hover:text-azione"
            aria-label={a.fatto ? `${a.esame}: ho studiato altro` : `Cambia materia al posto di ${a.esame}`}>
            <Icona nome="cambia" size={18} />
          </button>
        </div>
      </div>
    </li>
  );
}

function Giornata({ d, oggi, oraMin, onAvvia, onCambia }) {
  const { g, registratoOggi, pianificatoOggi } = d;
  const fatti = g.daFare.filter((a) => a.fatto).length;
  // argomenti del programma (pagina Esami) divisi tra le sessioni di oggi
  const imp = leggi(CHIAVI.impostazioni, {});
  const liste = Object.fromEntries(g.daFare.map((a) => [a.esameId, argomentiDi(imp, d.chiave, a.esameId)]));
  const restanti = Object.fromEntries(d.esami.map((e) => [e.id, Math.max(0, (e.fabbisognoMin ?? 0) - (e.fattiMin ?? 0))]));
  const perSessione = argomentiPerSessioni(g.daFare, liste, restanti);
  const completa = g.daFare.length > 0 && fatti === g.daFare.length;
  const quota = pianificatoOggi ? Math.min(1, registratoOggi / pianificatoOggi) : 0;
  const voci = [
    ...g.lezioni.map((l) => ({ daMin: l.daMin, lezione: l })),
    ...g.daFare.map((a) => ({ daMin: a.daMin, studio: a, argomenti: perSessione.get(a.id) })),
    ...(g.pause ?? []).map((p) => ({ daMin: p.daMin, pausa: p })),
  ].sort((p, q) => p.daMin - q.daMin);
  // "Adesso" tra le voci, solo dentro la giornata
  if (voci.length && oraMin > voci[0].daMin - 60 && oraMin < Math.max(...voci.map((v) => v.studio?.aMin ?? v.lezione?.aMin ?? v.pausa?.aMin ?? 0))) {
    const i = voci.findIndex((v) => v.daMin > oraMin);
    voci.splice(i < 0 ? voci.length : i, 0, { daMin: oraMin, adesso: true });
  }
  return (
    <Scheda aria-labelledby="giornata-titolo" className="grid gap-4">
      <div className="flex items-center gap-4">
        <div className="grid min-w-0 flex-1 gap-1.5">
          <h2 id="giornata-titolo" className="text-sezione font-[650]">Il turno</h2>
          <div className="h-2.5 overflow-hidden rounded-full bg-traccia" role="progressbar" aria-label="Studio registrato oggi" aria-valuemin={0} aria-valuemax={pianificatoOggi} aria-valuenow={registratoOggi}>
            <div className="h-full rounded-full bg-grafica transition-[width] duration-[900ms]" style={{ width: `${quota * 100}%` }} />
          </div>
          <p className="text-dettaglio font-semibold text-testo-3 numeri">{ore(registratoOggi)} di {ore(pianificatoOggi)} · {fatti} di {g.daFare.length} sessioni</p>
        </div>
        {completa && <Sigillo size={56} className="shrink-0" />}
      </div>
      {voci.length > 0 ? (
        <ol className="relative m-0 grid list-none p-0 before:absolute before:bottom-3 before:left-[4.15rem] before:top-3 before:w-px before:bg-linea">
          {voci.map((v, i) => <Riga key={v.studio?.id ?? (v.pausa ? `p${v.daMin}` : v.adesso ? 'adesso' : `l${i}`)} voce={v} oggi={oggi} d={d} onAvvia={onAvvia} onCambia={onCambia} />)}
        </ol>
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
          {senzaData === 1 ? '1 esame non ha' : `${senzaData} esami non hanno`} ancora un appello scelto. <a href="#planner-esami" className="font-semibold underline underline-offset-2">Scegli gli appelli</a>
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
      <div><Pulsante onClick={() => { location.hash = '#planner-esami'; }}>Scegli gli appelli</Pulsante></div>
    </Scheda>
  );
}

export function Oggi({ d, oggi, oraMin, onAvvia, inCorso = false, percorso = null, onCheckin }) {
  const a = prossimaAttivita(d.g, oraMin);
  const nomeEsame = (id) => nomeLeggibile(d.calcolo.esami.find((e) => e.id === id)?.nome ?? id);
  const avvia = (x) => onAvvia({ esameId: x.esameId, argomento: x.etichetta, bloccoId: x.id, nome: nomeEsame(x.esameId), minuti: x.minuti });
  const cambio = useCambiaMateria();
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4 tablet:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] tablet:items-start tablet:gap-5">
      <div className="grid gap-4 tablet:col-span-2"><Testa g={d.g} oraMin={oraMin} /></div>
      <div className="grid min-w-0 gap-4">
        {!d.conAppelli ? <Vuoto lezioniScaricate={d.lezioniScaricate} /> : a && <Prossima a={a} esami={d.esami} onAvvia={avvia} inCorso={inCorso} />}
        {d.conAppelli && <ModalitaEsame d={d} oggi={oggi} />}
        <Avvisi avvisi={d.g.avvisi} />
        {d.conAppelli && <RigaCheckin d={d} oggi={oggi} onApri={onCheckin} />}
        {(d.g.daFare.length > 0 || d.g.lezioni.length > 0) && <Giornata d={d} oggi={oggi} oraMin={oraMin} onAvvia={avvia} onCambia={cambio.apri} />}
        {d.conAppelli && <PastiAbituali d={d} oggi={oggi} oraMin={oraMin} />}
        {d.conAppelli && <OggiCambia d={d} oggi={oggi} oraMin={oraMin} />}
      </div>
      {/* colonna destra corta: su tablet e computer resta in vista mentre il turno scorre */}
      {d.conAppelli && <div className="tablet:sticky tablet:top-6"><Libretto esami={d.esami} percorso={percorso} /></div>}
      {cambio.foglio(d, oggi)}
    </div>
  );
}
