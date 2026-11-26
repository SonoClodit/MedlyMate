// "Invita un amico": il link con il proprio codice e il suo QR code. Chi lo apre diventa subito amico
// (supabase/gioco.sql, usa_invito). Condivisione nativa su iPhone e iPad, altrimenti copia del link.
import { useEffect, useState } from 'react';
import { linkInvito } from '@core/inviti.js';
import { mioInvito } from '../dati/gioco.js';
import { Foglio } from './Foglio.jsx';
import { Pulsante } from './base.jsx';
import { Icona } from './Icona.jsx';

// QR code come SVG (libreria qrcode-generator, caricata solo qui)
function QR({ testo }) {
  const [svg, setSvg] = useState(null);
  useEffect(() => {
    let vivo = true;
    import('qrcode-generator').then(({ default: qrcode }) => {
      const q = qrcode(0, 'M');
      q.addData(testo);
      q.make();
      const n = q.getModuleCount();
      let d = '';
      for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += `M${c} ${r}h1v1h-1z`;
      if (vivo) setSvg({ n, d });
    });
    return () => { vivo = false; };
  }, [testo]);
  return (
    <div className="mx-auto grid aspect-square w-[min(62vw,220px)] place-items-center rounded-[20px] bg-white p-3 shadow-[inset_0_0_0_1px_var(--linea)]">
      {svg
        ? <svg viewBox={`-1 -1 ${svg.n + 2} ${svg.n + 2}`} className="h-full w-full" role="img" aria-label="QR code del tuo invito" shapeRendering="crispEdges"><path d={svg.d} fill="#0B2223" /></svg>
        : <span className="text-dettaglio text-[#4A5E5C]">Preparo il QR code…</span>}
    </div>
  );
}

export function FoglioInvita({ profilo, onChiudi, onCreaProfilo }) {
  const [codice, setCodice] = useState(null);
  const [errore, setErrore] = useState(null);
  const [copiato, setCopiato] = useState(false);
  useEffect(() => {
    if (!profilo) return;
    mioInvito().then((c) => (c ? setCodice(c) : setErrore('Non riesco a preparare il tuo invito: riprova tra poco'))).catch((e) => setErrore(e?.message ?? 'Nessuna connessione: riprova quando sei online'));
  }, [profilo]);
  const link = codice ? linkInvito(location.origin, codice) : null;
  const testo = profilo ? `Studiamo insieme su MedlyMate: aggiungimi come amico (${profilo.nome_utente})` : '';
  const condividi = async () => {
    try { await navigator.share({ title: 'MedlyMate', text: testo, url: link }); } catch { /* chiuso dallo studente */ }
  };
  const copia = async () => {
    try { await navigator.clipboard.writeText(link); setCopiato(true); setTimeout(() => setCopiato(false), 2200); } catch { setErrore('Copia il link a mano: ' + link); }
  };
  return (
    <Foglio titolo="Invita un amico" onChiudi={onChiudi}>
      {!profilo ? (
        <>
          <p className="text-[0.95rem] text-testo-2">Per invitare qualcuno serve il tuo nome utente: è quello che vedranno i tuoi amici.</p>
          <Pulsante onClick={onCreaProfilo}>Scegli il nome utente</Pulsante>
        </>
      ) : (
        <>
          <p className="text-[0.95rem] text-testo-2">Chi apre il link o inquadra il QR code diventa subito tuo amico: vedrete i vostri ospedali e la classifica della settimana. Gli altri vedono solo i dati del gioco, mai esami, ore o email.</p>
          {link && <QR testo={link} />}
          {errore && <p role="alert" className="text-[0.92rem] font-semibold text-recupero">{errore}</p>}
          {link && (
            <div className="grid gap-2">
              {typeof navigator.share === 'function' && <Pulsante onClick={condividi}><Icona nome="condividi" size={18} />Condividi il link</Pulsante>}
              <Pulsante variante={typeof navigator.share === 'function' ? 'secondario' : 'principale'} onClick={copia} aria-live="polite">
                {copiato ? <><Icona nome="spunta" size={18} />Link copiato</> : 'Copia il link'}
              </Pulsante>
              <p className="break-all text-center text-dettaglio text-testo-3 selezionabile">{link}</p>
            </div>
          )}
        </>
      )}
    </Foglio>
  );
}
