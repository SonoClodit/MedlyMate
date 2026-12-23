// Scelta dell'attività (prima di iniziare e durante la sessione): pianificate oggi, recenti, tutti gli esami, con ricerca.
import { useMemo, useState } from 'react';
import { nomeLeggibile, formatoDurata } from '@core/testi.js';
import { nomeConfrontabile } from '@core/semestri.js';
import { esamiPerFocus } from '@core/focusesami.js';
import { idBlocco } from '@core/oggi.js';
import { pianiDi } from '../../dati/piani.js';
import { vociMateria } from '../Oggi.jsx';
import { Icona } from '../../componenti/Icona.jsx';
import { FoglioScuro } from './parti.jsx';

// Le attività tra cui scegliere, dai dati della giornata e dallo storico delle sessioni.
export function attivitaDisponibili(d, storico = []) {
  const nome = (id) => nomeLeggibile(d.calcolo.esami.find((e) => e.id === id)?.nome ?? id);
  // le materie di oggi ancora aperte (quanto resta) e i richiami da fare
  const pianificate = [
    ...d.avanzamento.materie.filter((m) => m.resta > 0).map((m) => {
      const v = vociMateria(m, d);
      return { chiave: `b:${v.id}`, esameId: m.esameId, nome: v.esame, argomento: v.etichetta, bloccoId: v.id, minuti: m.resta, ancora: true };
    }),
    ...d.calcolo.pianificati.filter((b) => b.data === d.oggi && b.tipo === 'richiamo' && !b.fatto).map((b) => (
      { chiave: `b:${idBlocco(b)}`, esameId: b.esameId, nome: nome(b.esameId), argomento: 'Richiamo', bloccoId: idBlocco(b), minuti: b.minuti }
    )),
  ];
  // solo gli esami dell'anno impostato e non ancora superati (impostazioni.superati per corso|anno)
  const imp = d.imp ?? {};
  const esami = esamiPerFocus({ esami: d.calcolo.esami, piani: pianiDi(imp), corso: imp.corso, anno: imp.anno, oggi: d.oggi ?? new Date().toISOString().slice(0, 10),
    superati: imp.superati?.[`${imp.corso}|${imp.anno}`] ?? [] });
  const dellAnno = new Set(esami.map((e) => e.id));
  const viste = new Set();
  const recenti = [];
  for (const s of [...storico].reverse()) {
    for (const a of s.perAttivita ?? []) {
      if (!a.esameId || viste.has(a.esameId) || !dellAnno.has(a.esameId)) continue;
      viste.add(a.esameId);
      recenti.push({ chiave: `r:${a.esameId}`, esameId: a.esameId, nome: nome(a.esameId), argomento: 'Sessione libera', bloccoId: null });
    }
    if (recenti.length >= 4) break;
  }
  const tutti = esami.map((e) => ({
    chiave: `e:${e.id}`, esameId: e.id, nome: nomeLeggibile(e.nome), argomento: 'Sessione libera', bloccoId: null, periodo: e.periodo,
    dettaglio: e.data ? `appello ${Number(e.data.slice(8, 10))}/${Number(e.data.slice(5, 7))}` : 'senza appello scelto',
  }));
  return { pianificate, recenti, tutti };
}

function Voce({ o, onScegli, attuale }) {
  return (
    <li>
      <button type="button" onClick={() => onScegli(o)} aria-current={attuale ? 'true' : undefined}
        className={`focus-premi flex min-h-14 w-full items-center justify-between gap-3 rounded-riga px-3 py-2 text-left transition-colors ${attuale ? 'bg-white/[0.06] shadow-[inset_0_0_0_1px_var(--focus-linea)]' : 'hover:bg-white/5'}`}>
        <span className="grid min-w-0">
          <span className="truncate font-bold">{o.nome}</span>
          <span className="text-dettaglio text-focus-testo-2 numeri">
            {[o.argomento, o.minuti ? `${o.ancora ? 'ancora ' : ''}${formatoDurata(o.minuti)}` : null, o.dettaglio].filter(Boolean).join(' · ')}
          </span>
        </span>
        {attuale ? <span className="text-dettaglio font-bold text-focus-accento">In corso</span> : <Icona nome="freccia" size={18} className="shrink-0 text-focus-testo-2" />}
      </button>
    </li>
  );
}

export function SceltaAttivita({ titolo, d, storico, attuale, onScegli, onChiudi, nota }) {
  const [cerca, setCerca] = useState('');
  const { pianificate, recenti, tutti } = useMemo(() => attivitaDisponibili(d, storico), [d, storico]);
  const q = nomeConfrontabile(cerca);
  const filtra = (l) => (q ? l.filter((o) => nomeConfrontabile(`${o.nome} ${o.argomento}`).includes(q)) : l);
  // gli esami per periodo (prima quelli con un appello, poi 1° semestre, 2° semestre, annuali); cercando, una sola lista
  const periodi = [...new Set(tutti.map((o) => o.periodo))];
  const sezioni = [['Pianificate oggi', filtra(pianificate)], ['Recenti', q ? [] : recenti],
    ...(q ? [['Risultati', filtra(tutti)]] : periodi.map((p) => [p, tutti.filter((o) => o.periodo === p)]))].filter(([, l]) => l.length);
  const eAttuale = (o) => attuale && o.esameId === attuale.esameId && (o.bloccoId ?? null) === (attuale.bloccoId ?? null);
  return (
    <FoglioScuro titolo={titolo} onChiudi={onChiudi} largo>
      {nota && <p className="-mt-2 text-dettaglio text-focus-testo-2">{nota}</p>}
      <label className="relative block">
        <span className="sr-only">Cerca un esame</span>
        <input type="search" value={cerca} onChange={(e) => setCerca(e.target.value)} placeholder="Cerca un esame" autoComplete="off"
          className="h-12 w-full rounded-full bg-white/[0.05] pl-11 pr-4 text-[1rem] text-focus-testo shadow-[inset_0_0_0_1.5px_var(--focus-bordo-campo)] outline-none placeholder:text-focus-testo-2 focus:shadow-[inset_0_0_0_2px_var(--focus-accento)]" />
        <svg className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-focus-testo-2" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4 4" strokeLinecap="round" /></svg>
      </label>
      {sezioni.length ? sezioni.map(([nome, l]) => (
        <section key={nome} className="grid gap-1">
          <h3 className="px-1 font-sans text-[0.8rem] font-bold tracking-normal text-focus-testo-2">{nome}</h3>
          <ul className="m-0 grid list-none gap-0.5 p-0">{l.map((o) => <Voce key={o.chiave} o={o} onScegli={onScegli} attuale={eAttuale(o)} />)}</ul>
        </section>
      )) : <p className="py-6 text-center text-focus-testo-2">Nessun esame con questo nome.</p>}
    </FoglioScuro>
  );
}
