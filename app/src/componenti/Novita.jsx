// Canale "Novità & Avvisi": campanella nell'intestazione, pannello (finestra ancorata in alto a destra su iPad e computer,
// pannello a scorrimento da destra su telefono) e toast discreto quando arriva qualcosa di nuovo con l'app aperta.
// Dati e regole: app/src/dati/novita.js, src/core/novita.js, supabase/novita.sql.
import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { molle, curvaIos } from '@sistema/movimento.js';
import { dataBreve, etichettaScheda, statoTitolo, LIMITI } from '@core/novita.js';
import { Icona } from './Icona.jsx';
import { Indicatore } from './Indicatore.jsx';
import { TastoChiudi, Pulsante } from './base.jsx';
import { Campo, CAMPO, Segmenti, Spunta, Esito } from './moduli.jsx';
import { usaPannello } from './Drawer.jsx';

const useLargo = () => {
  const q = '(min-width: 744px)';
  const [largo, setLargo] = useState(() => globalThis.matchMedia?.(q).matches ?? false);
  useEffect(() => {
    const m = globalThis.matchMedia?.(q);
    if (!m) return undefined;
    const f = () => setLargo(m.matches);
    m.addEventListener('change', f);
    return () => m.removeEventListener('change', f);
  }, []);
  return largo;
};

// Campanella da 44 px; il segno sopra dice quante novità non hai letto (9+ da dieci in su).
export function CampanellaNovita({ nonLette, onClick, aperta }) {
  const ridotto = useReducedMotion();
  return (
    <motion.button type="button" onClick={onClick} aria-haspopup="dialog" aria-expanded={aperta}
      aria-label={nonLette > 0 ? `Novità e avvisi, ${nonLette} da leggere` : 'Novità e avvisi'}
      whileTap={ridotto ? undefined : { scale: 0.94 }} transition={molle.tocco}
      className="relative grid h-11 w-11 shrink-0 place-items-center rounded-full bg-superficie-2 text-testo-2 hover:text-azione">
      <Icona nome="campana" size={20} />
      <AnimatePresence>
        {nonLette > 0 && (
          <motion.span key="segno" aria-hidden="true" initial={ridotto ? { opacity: 0 } : { scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.4, opacity: 0 }} transition={molle.tocco}
            className="absolute -right-0.5 -top-0.5 grid h-[19px] min-w-[19px] place-items-center rounded-full bg-azione px-1 text-[0.75rem] font-extrabold leading-none text-su-azione shadow-[0_0_0_2px_var(--fondo)] numeri">
            {nonLette > 9 ? '9+' : nonLette}
          </motion.span>
        )}
      </AnimatePresence>
    </motion.button>
  );
}

function Scheda({ v, letta, onLetta }) {
  const ridotto = useReducedMotion();
  const [aperta, setAperta] = useState(false);
  const avviso = v.categoria === 'avviso';
  return (
    <article className="grid gap-3 rounded-scheda bg-superficie-2 p-4">
      <div className="flex items-center justify-between gap-2">
        <span className={`rounded-full px-2.5 py-1 text-[0.75rem] font-extrabold leading-none tracking-wide ${avviso ? 'bg-recupero/15 text-recupero' : 'bg-grafica/15 text-azione'}`}>{etichettaScheda(v)}</span>
        <span className="flex items-center gap-2 text-dettaglio text-testo-3 numeri">
          {!letta && <span role="img" aria-label="Da leggere" className="h-2 w-2 rounded-full bg-azione" />}
          {dataBreve(v.creata)}
        </span>
      </div>
      <h3 className="text-[1.05rem] font-[700] leading-snug">{v.titolo}</h3>
      {v.estratto && <blockquote className="border-l-2 border-grafica pl-3 text-[0.95rem] leading-relaxed text-testo-2">{v.estratto}</blockquote>}
      <AnimatePresence initial={false}>
        {aperta && v.testo && (
          <motion.div key="testo" initial={ridotto ? { opacity: 0 } : { height: 0, opacity: 0 }} animate={ridotto ? { opacity: 1 } : { height: 'auto', opacity: 1 }} exit={ridotto ? { opacity: 0 } : { height: 0, opacity: 0 }}
            transition={ridotto ? { duration: 0.12 } : { duration: 0.26, ease: curvaIos }} className="overflow-hidden">
            <p className="whitespace-pre-line text-[0.95rem] leading-relaxed">{v.testo}</p>
          </motion.div>
        )}
      </AnimatePresence>
      <div className="flex min-h-11 items-center justify-between gap-2">
        {v.testo ? (
          <button type="button" aria-expanded={aperta} onClick={() => setAperta((a) => !a)}
            className="-ml-2 inline-flex h-11 items-center gap-1.5 rounded-full px-2 text-[0.92rem] font-bold text-azione">
            {aperta ? 'Nascondi dettagli' : 'Leggi dettagli'}
            <Icona nome="freccia" size={14} className={`transition-transform duration-200 ${aperta ? 'rotate-90' : ''}`} />
          </button>
        ) : <span />}
        {letta ? (
          <span className="inline-flex h-11 items-center gap-1.5 px-2 text-[0.92rem] font-semibold text-testo-3"><Icona nome="spunta" size={16} />Letto</span>
        ) : (
          <motion.button type="button" onClick={onLetta} whileTap={ridotto ? undefined : { scale: 0.96 }} transition={molle.tocco}
            className="h-11 rounded-full bordo-sottile bg-superficie px-4 text-[0.92rem] font-bold text-testo-2">Segna come letto</motion.button>
        )}
      </div>
    </article>
  );
}

const VUOTA = { categoria: 'novita', etichetta: '', titolo: '', estratto: '', testo: '', push: true };

// Compositore dell'amministratore: compatto, un solo pulsante Pubblica.
function Compositore({ n, onFatto }) {
  const [v, setV] = useState(VUOTA);
  const [esito, setEsito] = useState(null);
  const [inCorso, setInCorso] = useState(false);
  const cambia = (k) => (val) => setV((p) => ({ ...p, [k]: typeof val === 'string' ? val : val.target.value }));
  const invia = async (e) => {
    e.preventDefault();
    if (inCorso) return;
    setInCorso(true); setEsito(null);
    const r = await n.pubblica(v);
    setInCorso(false);
    if (r.ok) onFatto(); else setEsito({ errore: r.errore });
  };
  return (
    <form onSubmit={invia} className="grid gap-4" noValidate>
      <Segmenti etichetta="Categoria" valore={v.categoria} onCambia={cambia('categoria')} opzioni={[{ valore: 'novita', testo: 'Novità & Versioni' }, { valore: 'avviso', testo: 'Avviso' }]} />
      <Campo etichetta="Etichetta o versione (facoltativa)" value={v.etichetta} onChange={cambia('etichetta')} maxLength={LIMITI.etichetta} placeholder="v2.4 · Nuova funzione" />
      <Campo etichetta="Titolo" value={v.titolo} onChange={cambia('titolo')} maxLength={LIMITI.titolo} required />
      <div className="grid gap-1.5">
        <label htmlFor="nov-estratto" className="text-[0.9rem] font-semibold text-testo-2">Estratto in evidenza</label>
        <textarea id="nov-estratto" rows={2} className={`${CAMPO} h-auto min-h-[76px] resize-none py-3 leading-snug`} value={v.estratto} onChange={cambia('estratto')} maxLength={LIMITI.estratto} />
      </div>
      <div className="grid gap-1.5">
        <label htmlFor="nov-testo" className="text-[0.9rem] font-semibold text-testo-2">Testo completo (si apre con “Leggi dettagli”)</label>
        <textarea id="nov-testo" rows={5} className={`${CAMPO} h-auto min-h-[120px] resize-y py-3 leading-snug`} value={v.testo} onChange={cambia('testo')} maxLength={LIMITI.testo} />
      </div>
      <Spunta etichetta="Invia anche notifica Push agli utenti con avvisi attivi" checked={v.push} onChange={(push) => setV((p) => ({ ...p, push }))} />
      <div className="sticky bottom-0 -mx-5 -mb-4 grid gap-2 border-t border-linea bg-superficie px-5 pb-4 pt-3">
        <Esito esito={esito} id="nov-esito" />
        <Pulsante type="submit" disabled={inCorso} className="w-full">{inCorso ? 'Pubblico…' : 'Pubblica'}</Pulsante>
      </div>
    </form>
  );
}

export function PannelloNovita({ n, onChiudi }) {
  const ridotto = useReducedMotion();
  const largo = useLargo();
  const pannello = usaPannello(onChiudi);
  const [scheda, setScheda] = useState('novita');
  const [compon, setCompon] = useState(false);
  const [pubblicata, setPubblicata] = useState(false);
  const voci = n.elenco.filter((x) => (scheda === 'avvisi' ? x.categoria === 'avviso' : x.categoria !== 'avviso'));
  const totale = n.nonLette.totale;
  const SCHEDE = [['novita', 'Novità & Versioni', 'novita', n.nonLette.novita, 'Novità'], ['avvisi', 'Avvisi', 'megafono', n.nonLette.avvisi, 'Avvisi']];

  useEffect(() => { if (!pubblicata) return undefined; const t = setTimeout(() => setPubblicata(false), 3000); return () => clearTimeout(t); }, [pubblicata]);

  const ingresso = ridotto ? { opacity: 0 } : largo ? { opacity: 0, scale: 0.96, y: -8 } : { x: '100%' };
  const aperto = ridotto ? { opacity: 1 } : largo ? { opacity: 1, scale: 1, y: 0 } : { x: 0 };
  const uscita = ridotto ? { opacity: 0, transition: { duration: 0.12 } } : largo ? { opacity: 0, scale: 0.97, transition: { duration: 0.16, ease: curvaIos } } : { x: '100%', transition: { duration: 0.24, ease: curvaIos } };

  return (
    <motion.div className="fixed inset-0 z-40 overscroll-contain bg-black/40 tablet:bg-black/25" initial={{ opacity: 0 }} animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.18 } }} transition={{ duration: 0.22 }} onClick={onChiudi}>
      <motion.section ref={pannello} tabIndex={-1} role="dialog" aria-modal="true" aria-label="Novità e avvisi" onClick={(e) => e.stopPropagation()}
        initial={ingresso} animate={aperto} exit={uscita} transition={molle.foglio} style={{ transformOrigin: 'top right' }}
        className="absolute inset-y-0 right-0 flex w-full flex-col bg-superficie text-testo outline-none tablet:inset-y-auto tablet:right-4 tablet:top-[64px] tablet:max-h-[min(740px,calc(100dvh-80px))] tablet:w-[440px] tablet:rounded-foglio tablet:shadow-scheda tablet:bordo-sottile">
        <header className="flex shrink-0 items-center gap-3 border-b border-linea px-5 pb-4 pt-[max(16px,env(safe-area-inset-top))] tablet:pt-4">
          {compon ? (
            <>
              <button type="button" onClick={() => setCompon(false)} aria-label="Torna alle novità" className="-ml-2 grid h-11 w-11 shrink-0 place-items-center rounded-full bg-superficie-2 text-testo-2"><Icona nome="indietro" size={20} /></button>
              <h2 className="min-w-0 flex-1 text-[1.15rem] font-[700] leading-tight">Nuova pubblicazione</h2>
            </>
          ) : (
            <>
              <span aria-hidden="true" className="grid h-11 w-11 shrink-0 place-items-center rounded-riga bg-grafica/15 text-azione"><Icona nome="novita" size={22} /></span>
              <div className="min-w-0 flex-1">
                <h2 className="text-[1.15rem] font-[700] leading-tight">Novità & Avvisi</h2>
                <p role="status" className="mt-0.5 flex items-center gap-1.5 text-dettaglio font-semibold text-testo-3">
                  {totale === 0 && <Icona nome="spunta" size={14} className="text-azione" />}{statoTitolo(totale)}
                </p>
              </div>
              {n.admin && (
                <button type="button" onClick={() => setCompon(true)} className="inline-flex h-11 shrink-0 items-center gap-1 rounded-full bg-azione pl-3 pr-4 text-[0.92rem] font-bold text-su-azione">
                  <Icona nome="piu" size={16} />Pubblica
                </button>
              )}
            </>
          )}
          <TastoChiudi onClick={onChiudi} className="-mr-2 bg-superficie-2" />
        </header>

        <div className="min-h-0 flex-1 touch-pan-y overflow-y-auto overscroll-contain px-5 py-4">
          {compon ? <Compositore n={n} onFatto={() => { setCompon(false); setPubblicata(true); }} /> : (
            <div className="grid gap-4">
              <div role="tablist" aria-label="Sezioni" className="grid grid-cols-2 gap-1 rounded-full bg-superficie-2 p-1">
                {SCHEDE.map(([id, nome, icona, conta, corto]) => {
                  const on = scheda === id;
                  return (
                    <button key={id} type="button" role="tab" id={`nov-tab-${id}`} tabIndex={on ? 0 : -1} aria-selected={on} aria-controls="nov-lista" onClick={() => setScheda(id)}
                      className={`relative flex h-11 items-center justify-center gap-1.5 rounded-full px-2 text-[0.88rem] font-bold transition-colors duration-200 ${on ? 'text-su-azione' : 'text-testo-2'}`}>
                      <Indicatore attivo={on} gruppo="tab-novita" className="bg-azione" />
                      <Icona nome={icona} size={16} className="relative shrink-0" />
                      <span className="relative truncate"><span className="tablet:hidden">{corto}</span><span className="hidden tablet:inline">{nome}</span></span>
                      {conta > 0 && <span aria-label={`${conta} da leggere`} className={`relative grid h-5 min-w-5 place-items-center rounded-full px-1.5 text-[0.75rem] font-extrabold leading-none numeri ${on ? 'bg-su-azione text-azione' : 'bg-azione text-su-azione'}`}>{conta}</span>}
                    </button>
                  );
                })}
              </div>
              <AnimatePresence>{pubblicata && <motion.p role="status" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex items-center gap-2 rounded-full bg-grafica/15 px-4 py-2 text-[0.92rem] font-bold text-azione"><Icona nome="spunta" size={16} />Pubblicato: arriva a tutti gli utenti</motion.p>}</AnimatePresence>
              <div id="nov-lista" role="tabpanel" aria-labelledby={`nov-tab-${scheda}`} className="grid gap-3">
                {voci.length === 0 ? (
                  <p className="grid place-items-center gap-2 rounded-scheda bg-superficie-2 px-5 py-9 text-center text-[0.95rem] text-testo-2">
                    <Icona nome={scheda === 'avvisi' ? 'megafono' : 'novita'} size={26} className="text-testo-3" />
                    {scheda === 'avvisi' ? 'Nessun avviso. Qui trovi le comunicazioni importanti.' : 'Nessuna novità per ora. Qui arrivano i nuovi aggiornamenti.'}
                  </p>
                ) : voci.map((v) => <Scheda key={v.id} v={v} letta={n.lette.has(v.id)} onLetta={() => n.segnaLetta(v.id)} />)}
              </div>
            </div>
          )}
        </div>

        {!compon && (
          <footer className="flex shrink-0 items-center justify-between gap-3 border-t border-linea px-5 pb-[max(12px,env(safe-area-inset-bottom))] pt-3">
            <span className="flex min-w-0 items-center gap-1.5 whitespace-nowrap text-[0.78rem] text-testo-3 tablet:text-dettaglio"><Icona nome="spunta" size={14} className="shrink-0 text-azione" />Canale ufficiale MedlyMate</span>
            <button type="button" onClick={n.segnaTutte} disabled={totale === 0} className="-mr-2 inline-flex h-11 shrink-0 items-center whitespace-nowrap rounded-full px-2 text-[0.86rem] font-bold text-azione disabled:text-testo-3 disabled:opacity-60 tablet:px-3 tablet:text-[0.9rem]">Segna tutti come letti</button>
          </footer>
        )}
      </motion.section>
    </motion.div>
  );
}

// Toast discreto in alto: titolo della novità e "Apri". Sparisce da solo dopo 7 secondi.
export function ToastNovita({ voce, onApri, onChiudi }) {
  const ridotto = useReducedMotion();
  useEffect(() => {
    if (!voce) return undefined;
    const t = setTimeout(onChiudi, 7000);
    return () => clearTimeout(t);
  }, [voce?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <AnimatePresence>
      {voce && (
        <motion.div key={voce.id} role="status" initial={ridotto ? { opacity: 0 } : { opacity: 0, y: -16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, transition: { duration: 0.16 } }} transition={molle.foglio}
          className="fixed inset-x-3 top-[68px] z-[55] mx-auto flex max-w-[440px] items-center gap-2 rounded-full bg-superficie py-1.5 pl-4 pr-1.5 shadow-scheda bordo-sottile">
          <Icona nome={voce.categoria === 'avviso' ? 'megafono' : 'novita'} size={20} className="shrink-0 text-azione" />
          <p className="min-w-0 flex-1 truncate text-[0.92rem] font-bold">{voce.titolo}</p>
          <button type="button" onClick={onApri} className="h-11 shrink-0 rounded-full bg-azione px-4 text-[0.9rem] font-bold text-su-azione">Apri</button>
          <TastoChiudi onClick={onChiudi} etichetta="Chiudi avviso" size={18} />
        </motion.div>
      )}
    </AnimatePresence>
  );
}
