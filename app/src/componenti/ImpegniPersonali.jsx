// Impegni personali (sport, uscite, lavoro): un solo archivio (impostazioni.impegni) usato dal Profilo e da Oggi.
// Possono essere ricorrenti o di un giorno, anche futuro; "Senza margini" toglie i 30 minuti attorno e il tempo per prepararsi.
import { useState } from 'react';
import { validaImpegno } from '@core/occupazioni.js';
import { orario, dataLunga, GIORNI } from '@core/testi.js';
import { Pulsante } from './base.jsx';
import { Campo, Segmenti, Esito, Spunta } from './moduli.jsx';
import { Icona } from './Icona.jsx';
import { CHIAVI, leggi, scrivi } from '../dati/archivio.js';

export const ORDINE_GIORNI = [1, 2, 3, 4, 5, 6, 0];
export const BREVI = ['Dom', 'Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab'];
export const minuti = (hhmm) => { const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm ?? ''); return m ? Number(m[1]) * 60 + Number(m[2]) : NaN; };
export const fine = (m) => (m === 1440 ? '24:00' : orario(m));
export const salva = (cambi) => scrivi(CHIAVI.impostazioni, { ...leggi(CHIAVI.impostazioni, {}), ...cambi });
export const nuovoId = (p) => `${p}${Date.now().toString(36)}`;

export function Sezione({ id, titolo, descrizione, children }) {
  return (
    <section aria-labelledby={id} className="grid scroll-mt-20 gap-3 px-5 py-5 tablet:px-6"> {/* dentro la scheda del gruppo: niente scheda nella scheda, solo separatori */}
      <div className="grid gap-1">
        <h2 id={id} tabIndex={-1} className="text-sezione font-[650] outline-none">{titolo}</h2>
        {descrizione && <p className="text-[0.92rem] text-testo-2">{descrizione}</p>}
      </div>
      {children}
    </section>
  );
}

export function Voci({ voci, onTogli, etichettaTogli }) {
  if (!voci.length) return null;
  return (
    <ul className="m-0 grid list-none divide-y divide-linea p-0">
      {voci.map((v) => (
        <li key={v.id} className="flex items-center justify-between gap-3 py-2">
          <div className="grid min-w-0">
            <span className="font-bold">{v.titolo}</span>
            <span className="text-dettaglio text-testo-3 numeri">{v.dettaglio}</span>
          </div>
          <Pulsante variante="testo" className="!h-11" onClick={() => onTogli(v.id)} aria-label={etichettaTogli(v)}>Togli</Pulsante>
        </li>
      ))}
    </ul>
  );
}

export function Aggiungi({ titolo, aperto, setAperto, children }) {
  return (
    <div className="grid gap-3">
      {!aperto ? (
        <div><Pulsante variante="secondario" onClick={() => setAperto(true)}><Icona nome="piu" size={18} />{titolo}</Pulsante></div>
      ) : (
        <div className="grid gap-3 rounded-riga p-3 bordo-sottile">{children}</div>
      )}
    </div>
  );
}

export function Giorni({ etichetta, scelti, onCambia, giorni = ORDINE_GIORNI }) {
  return (
    <fieldset className="m-0 grid gap-1.5 border-0 p-0">
      <legend className="pb-1.5 text-[0.9rem] font-semibold text-testo-2">{etichetta}</legend>
      <div className="flex flex-wrap gap-1.5">
        {giorni.map((g) => (
          <label key={g} className="cursor-pointer">
            <input type="checkbox" className="peer sr-only" checked={scelti.includes(g)} onChange={(e) => onCambia(e.target.checked ? [...scelti, g] : scelti.filter((x) => x !== g))} />
            <span className="grid h-11 min-w-12 place-items-center rounded-full px-3 text-[0.9rem] font-bold text-testo-2 bordo-sottile transition-colors duration-200 peer-checked:bg-azione peer-checked:text-su-azione peer-checked:shadow-none peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-grafica">{BREVI[g]}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function Impegni({ imp, oggi = null, titolo = true, inizio = null }) {
  const [aperto, setAperto] = useState(Boolean(inizio));
  const [x, setX] = useState({ nome: '', ricorrente: !inizio, giorni: [], data: inizio?.data ?? '', da: inizio?.da ?? '18:00', a: inizio?.a ?? '20:00', senzaMargine: Boolean(inizio?.senzaMargine) });
  const [esito, setEsito] = useState(null);
  const quando = (i) => (i.ricorrente ? `Ogni ${ORDINE_GIORNI.filter((d) => i.giorni.includes(d)).map((d) => BREVI[d]).join(', ')}` : `${GIORNI[new Date(`${i.data}T12:00:00`).getDay()]} ${dataLunga(i.data)}`);
  const aggiungi = (e) => {
    e.preventDefault();
    const nuovo = { nome: x.nome.trim(), ricorrente: x.ricorrente, giorni: x.giorni, data: x.data, daMin: minuti(x.da), aMin: x.a === '00:00' ? 1440 : minuti(x.a), ...(x.senzaMargine ? { senzaMargine: true } : {}) };
    const errore = validaImpegno(nuovo);
    if (errore) { setEsito({ errore }); return; }
    salva({ impegni: [...(imp.impegni ?? []), { ...(nuovo.ricorrente ? { ...nuovo, data: null } : { ...nuovo, giorni: [] }), id: nuovoId('i') }] });
    setEsito({ ok: `${nuovo.nome} aggiunto: lo studio si ricalcola attorno` });
    setX({ ...x, nome: '', giorni: [], data: inizio?.data ?? '' });
  };
  return (
    <Sezione id="sez-impegni" titolo="Impegni personali" descrizione="Sport, uscite, feste, lavoro: in quelle ore non si studia. Anche un’uscita improvvisa è un impegno.">
      <Voci voci={(imp.impegni ?? []).map((i) => ({ id: i.id, titolo: i.nome, dettaglio: `${quando(i)} · ${orario(i.daMin)}–${fine(i.aMin)}${i.senzaMargine ? ' · senza margini' : ''}` }))}
        onTogli={(id) => { salva({ impegni: imp.impegni.filter((i) => i.id !== id) }); setEsito({ ok: 'Impegno tolto' }); }} etichettaTogli={(v) => `Togli ${v.titolo}`} />
      <Aggiungi titolo="Aggiungi un impegno" aperto={aperto} setAperto={setAperto}>
        <form onSubmit={aggiungi} noValidate className="grid gap-3">
          <Campo etichetta="Che impegno è" value={x.nome} onChange={(e) => setX({ ...x, nome: e.target.value })} placeholder="Per esempio Palestra" autoComplete="off" />
          <Segmenti etichetta="Quando" valore={x.ricorrente ? 'si' : 'no'} onCambia={(v) => setX({ ...x, ricorrente: v === 'si' })}
            opzioni={[{ valore: 'si', testo: 'Ogni settimana' }, { valore: 'no', testo: 'Una volta sola' }]} />
          {x.ricorrente
            ? <Giorni etichetta="Giorni" scelti={x.giorni} onCambia={(g) => setX({ ...x, giorni: g })} />
            : <Campo etichetta="Giorno" type="date" min={oggi ?? undefined} value={x.data} onChange={(e) => setX({ ...x, data: e.target.value })} />}
          <div className="grid grid-cols-2 gap-3">
            <Campo etichetta="Dalle" type="time" step={900} value={x.da} onChange={(e) => setX({ ...x, da: e.target.value })} />
            <Campo etichetta="Alle" type="time" step={900} value={x.a} onChange={(e) => setX({ ...x, a: e.target.value })} />
          </div>
          <Spunta etichetta="Senza margini (niente 30 minuti prima e dopo, né tempo per prepararsi)" checked={x.senzaMargine} onChange={(v) => setX({ ...x, senzaMargine: v })} />
          <Esito esito={esito} />
          <div className="flex flex-wrap gap-2"><Pulsante type="submit">Aggiungi impegno</Pulsante><Pulsante variante="testo" onClick={() => { setAperto(false); setEsito(null); }}>Chiudi</Pulsante></div>
        </form>
      </Aggiungi>
      {!aperto && <Esito esito={esito} />}
    </Sezione>
  );
}

