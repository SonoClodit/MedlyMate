// Materiali di un esame (pagina Esami): link e file privati dello studente, da aprire anche da Focus.
import { useState } from 'react';
import { aggiungiLink, aggiungiFile, togliMateriale, materialiDi, controllaFile } from '@core/materiali.js';
import { CHIAVI, leggi, scrivi } from '../dati/archivio.js';
import { caricaFile, apriFile, togliFile } from '../dati/materiali.js';
import { Pulsante } from './base.jsx';
import { Icona } from './Icona.jsx';

const CAMPO = 'h-11 rounded-campo bg-superficie px-3 text-[0.95rem] text-testo bordo-sottile outline-none focus:shadow-[inset_0_0_0_2px_var(--grafica)]';
const nuovoId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const peso = (b) => (b < 1024 * 1024 ? `${Math.max(1, Math.round(b / 1024))} KB` : `${(b / 1024 / 1024).toFixed(1).replace('.', ',')} MB`);

// Elenco con apertura: i link vanno nel browser, i file con un link firmato che dura 10 minuti
export function ElencoMateriali({ voci, chiave, esame, modifica = true, scuro = false }) {
  const [errore, setErrore] = useState(null);
  const apri = async (m) => {
    setErrore(null);
    if (m.tipo === 'link') { window.open(m.url, '_blank', 'noopener'); return; }
    const w = window.open('', '_blank'); // aperta subito, se no Safari la blocca
    try { const url = await apriFile(m.percorso); if (w) w.location = url; else location.href = url; } catch (e) { w?.close(); setErrore(e.message); }
  };
  const togli = (m) => {
    scrivi(CHIAVI.impostazioni, togliMateriale(leggi(CHIAVI.impostazioni, {}), chiave, esame, m.id));
    if (m.tipo === 'file') togliFile(m.percorso);
  };
  return (
    <>
      <ul className="m-0 grid list-none gap-1.5 p-0">
        {voci.map((m) => (
          <li key={m.id} className="flex items-center gap-1">
            <button type="button" onClick={() => apri(m)} className={`flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-riga px-3 py-1.5 text-left ${scuro ? 'hover:bg-white/5' : 'hover:bg-superficie-2'}`}>
              <Icona nome={m.tipo === 'link' ? 'link' : 'documento'} size={18} className={`shrink-0 ${scuro ? 'text-focus-testo-2' : 'text-testo-3'}`} />
              <span className="grid min-w-0">
                <span className="truncate text-[0.92rem] font-semibold">{m.titolo}</span>
                <span className={`truncate text-dettaglio ${scuro ? 'text-focus-testo-2' : 'text-testo-3'}`}>{m.tipo === 'link' ? new URL(m.url).hostname : peso(m.dimensione)}</span>
              </span>
            </button>
            {modifica && (
              <button type="button" onClick={() => togli(m)} aria-label={`Togli ${m.titolo}`} className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-testo-3 hover:text-recupero">
                <Icona nome="chiudi" size={16} />
              </button>
            )}
          </li>
        ))}
      </ul>
      {errore && <p role="alert" className="text-dettaglio font-semibold text-recupero">{errore}</p>}
    </>
  );
}

export function Materiali({ chiave, esame, oggi }) {
  const imp = leggi(CHIAVI.impostazioni, {});
  const voci = materialiDi(imp, chiave, esame);
  const [url, setUrl] = useState('');
  const [titolo, setTitolo] = useState('');
  const [errore, setErrore] = useState(null);
  const [carico, setCarico] = useState(null); // nome del file in caricamento
  const idBase = `mat-${esame.replace(/[^a-z0-9]+/gi, '-')}`;
  const salvaLink = (ev) => {
    ev.preventDefault();
    const r = aggiungiLink(leggi(CHIAVI.impostazioni, {}), chiave, esame, { url, titolo }, nuovoId(), oggi);
    if (r.errore) { setErrore(r.errore); return; }
    scrivi(CHIAVI.impostazioni, r.imp); setUrl(''); setTitolo(''); setErrore(null);
  };
  const scegliFile = async (ev) => {
    const f = ev.target.files?.[0];
    ev.target.value = '';
    if (!f) return;
    const no = controllaFile(f);
    if (no) { setErrore(no); return; }
    setErrore(null); setCarico(f.name);
    try {
      const id = nuovoId();
      const percorso = await caricaFile(f, id);
      const r = aggiungiFile(leggi(CHIAVI.impostazioni, {}), chiave, esame, { titolo: f.name, percorso, dimensione: f.size, mime: f.type }, id, oggi);
      scrivi(CHIAVI.impostazioni, r.imp);
    } catch (e) { setErrore(e.message); }
    setCarico(null);
  };
  return (
    <details className="group rounded-riga bordo-sottile" open={voci.length > 0 || undefined}>
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-2 px-3 text-[0.9rem] font-semibold text-testo-2">
        {voci.length ? `Materiali (${voci.length})` : 'Materiali: link e file'}
        <Icona nome="freccia" size={16} className="rotate-90 transition-transform group-open:-rotate-90" />
      </summary>
      <div className="grid gap-3 border-t border-linea p-3">
        {voci.length > 0 && <ElencoMateriali voci={voci} chiave={chiave} esame={esame} />}
        <form onSubmit={salvaLink} noValidate className="grid gap-2">
          <label htmlFor={`${idBase}-url`} className="text-[0.9rem] font-semibold text-testo-2">Aggiungi un link</label>
          <input id={`${idBase}-url`} value={url} onChange={(e) => { setUrl(e.target.value); setErrore(null); }} inputMode="url" autoCapitalize="none" autoCorrect="off" placeholder="moodle2.units.it/…" className={CAMPO} />
          <div className="flex flex-wrap gap-2">
            <input aria-label="Titolo del link (facoltativo)" value={titolo} onChange={(e) => setTitolo(e.target.value)} placeholder="Titolo (facoltativo)" className={`${CAMPO} min-w-0 flex-1`} />
            <Pulsante type="submit" variante="secondario" className="!h-11" disabled={!url.trim()}>Aggiungi</Pulsante>
          </div>
        </form>
        <div className="flex flex-wrap items-center gap-2">
          <label className={`inline-flex h-11 cursor-pointer items-center gap-2 rounded-full px-4 text-[0.9rem] font-bold text-azione bordo-sottile focus-within:outline-2 focus-within:outline-grafica ${carico ? 'pointer-events-none opacity-60' : ''}`}>
            <Icona nome="documento" size={18} />{carico ? `Carico ${carico}…` : 'Carica un file'}
            <input type="file" className="sr-only" onChange={scegliFile} disabled={Boolean(carico)} accept=".pdf,.doc,.docx,.ppt,.pptx,.key,.pages,.txt,.md,.png,.jpg,.jpeg,.heic,.webp,.mp3,.m4a,.mp4,.zip" />
          </label>
          <span className="text-dettaglio text-testo-3">Fino a 20 MB. Restano privati: li vedi solo tu.</span>
        </div>
        {errore && <p role="alert" className="text-dettaglio font-semibold text-recupero">{errore}</p>}
      </div>
    </details>
  );
}
