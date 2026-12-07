// Check-in del mattino: una batteria per l'energia (1–5) e le ore che vuoi studiare oggi. Il piano si adatta
// subito (src/core/giorno.js: impostaCheckin; ore e sessioni in occupazioni.js e oggi.js). Si apre da solo al
// primo accesso del giorno e si può cambiare durante la giornata.
import { useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { impostaCheckin, intervalloEnergia, oreDaEnergia, energiaDaOre, sessioneDaEnergia, modificaGiorno } from '@core/giorno.js';
import { weekdayOf } from '@core/dates.js';
import { formatoDurata } from '@core/testi.js';
import { molle } from '@sistema/movimento.js';
import { Pulsante } from './base.jsx';
import { Esito } from './moduli.jsx';
import { Icona } from './Icona.jsx';
import { Foglio } from './Foglio.jsx';
import { CHIAVI, leggi, scrivi } from '../dati/archivio.js';

export const LIVELLI_ENERGIA = [
  { n: 1, nome: 'Scarico', colore: '#E5484D' },
  { n: 2, nome: 'Stanco', colore: '#F2953D' },
  { n: 3, nome: 'Così così', colore: '#C3CC4B' }, // giallo-verde: l'oro resta solo ai MedlyPoints
  { n: 4, nome: 'Carico', colore: '#6FCF7F' },
  { n: 5, nome: 'Al massimo', colore: '#36D995' },
];

// La batteria: 5 tacche, si tocca o si trascina; con la tastiera è un gruppo di scelte (frecce).
const fascia = (n) => { const [da, a] = intervalloEnergia(n); return n === 5 ? `${formatoDurata(da * 60)} e oltre` : da === 0 ? `fino a ${formatoDurata(a * 60)}` : `${formatoDurata(da * 60)}–${formatoDurata(a * 60)}`; };

// Fascia di ore in breve, sotto ogni tacca: "≤ 2 h", "2–4 h", … "8+ h" (stessi intervalli del calcolo, giorno.js)
const num = (x) => String(x).replace('.', ',');
const fasciaBreve = (n) => { const [da, a] = intervalloEnergia(n); return n === 5 ? `${num(da)}+\u00A0h` : da === 0 ? `≤\u00A0${num(a)}\u00A0h` : `${num(da)}–${num(a)}\u00A0h`; };

function Batteria({ valore, onCambia }) {
  const ridotto = useReducedMotion();
  const box = useRef(null);
  const livello = LIVELLI_ENERGIA[valore - 1];
  const daPunto = (x) => {
    const r = box.current.getBoundingClientRect();
    return Math.min(5, Math.max(1, Math.ceil(((x - r.left) / r.width) * 5)));
  };
  const trascina = (e) => { if (e.buttons || e.type === 'pointerdown') onCambia(daPunto(e.clientX)); };
  return (
    <div className="grid justify-items-center gap-2">
      <p className="text-[0.88rem] font-semibold text-testo-2">Tocca una tacca o trascina il dito</p>
      <div className="flex items-center gap-1.5">
        <div ref={box} role="radiogroup" aria-label="Energia di oggi" onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); trascina(e); }} onPointerMove={trascina}
          className="grid h-24 w-[min(78vw,300px)] touch-none select-none grid-cols-5 gap-1.5 rounded-[22px] p-2 shadow-[inset_0_0_0_3px_var(--testo-3)]">
          {LIVELLI_ENERGIA.map((l) => {
            const pieno = l.n <= valore;
            return (
              <button key={l.n} type="button" role="radio" aria-checked={valore === l.n} aria-label={`${l.n} su 5: ${l.nome}`} tabIndex={valore === l.n ? 0 : -1}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowRight' || e.key === 'ArrowUp') { e.preventDefault(); onCambia(Math.min(5, valore + 1)); }
                  if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') { e.preventDefault(); onCambia(Math.max(1, valore - 1)); }
                }}
                className={`relative overflow-hidden rounded-[12px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-grafica ${pieno ? 'bg-traccia' : 'border-2 border-dashed border-testo-3/50 hover:border-testo-2'}`}>
                <motion.span aria-hidden="true" className="absolute inset-0 rounded-[12px]"
                  initial={false} animate={{ opacity: pieno ? 1 : 0, scaleY: pieno ? 1 : 0.3, backgroundColor: livello.colore }}
                  transition={ridotto ? { duration: 0 } : { ...molle.tasto, delay: pieno ? (l.n - 1) * 0.04 : 0 }} style={{ originY: 1 }} />
              </button>
            );
          })}
        </div>
        <span aria-hidden="true" className="h-9 w-2.5 rounded-r-md bg-testo-3" />
      </div>
      <div aria-hidden="true" className="grid w-[min(78vw,300px)] grid-cols-5 gap-1.5 pr-4 text-center text-[0.72rem] font-bold text-testo-3 numeri">
        {LIVELLI_ENERGIA.map((l) => <span key={l.n} className={l.n === valore ? 'text-testo' : ''}>{fasciaBreve(l.n)}</span>)}
      </div>
      <motion.p key={valore} initial={ridotto ? false : { opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="grid justify-items-center">
        <span className="inline-flex items-center gap-2 font-display text-[1.5rem] font-bold text-testo"><span className="h-3 w-3 rounded-full" style={{ background: livello.colore }} aria-hidden="true" />{livello.nome}</span>
        <span className="text-dettaglio font-semibold text-testo-3">di solito {fascia(valore)} di studio</span>
      </motion.p>
    </div>
  );
}

export function FoglioCheckin({ d, oggi, onChiudi }) {
  const fatto = d.imp.perGiorno?.[oggi]?.checkin;
  const abituali = d.imp.oreStudio?.[weekdayOf(oggi)] ?? 4;
  // si parte dalle ore abituali di oggi, con la batteria sul livello che le contiene
  const iniziali = fatto?.ore ?? Math.min(16, abituali === 24 ? 8 : abituali);
  const [energia, setEnergia] = useState(fatto?.energia ?? energiaDaOre(iniziali));
  const [ore, setOre] = useState(iniziali);
  const [esito, setEsito] = useState(null);
  const cambiaEnergia = (n) => { setEnergia(n); setOre(oreDaEnergia(n)); };
  const salva = () => {
    let errore = null;
    const imp = leggi(CHIAVI.impostazioni, {});
    const perGiorno = modificaGiorno(imp.perGiorno ?? {}, oggi, (g) => { const r = impostaCheckin(g, { energia, ore }); errore = r.errore; return r.giorno; });
    if (errore) { setEsito({ errore }); return; }
    scrivi(CHIAVI.impostazioni, { ...imp, perGiorno });
    onChiudi();
  };
  // + e −: le ore restano tue; se escono dalla fascia della batteria, la batteria cambia livello
  const passo = (delta) => {
    const nuove = Math.min(16, Math.max(0, ore + delta));
    setOre(nuove);
    const [da, a] = intervalloEnergia(energia);
    if (nuove < da || nuove > a) setEnergia(energiaDaOre(nuove));
  };
  return (
    <Foglio titolo={fatto ? 'Com’è la giornata?' : 'Come stai oggi?'} onChiudi={onChiudi}>
      <p className="text-[0.95rem] text-testo-2">Dimmi quanta energia hai e quanto vuoi studiare: il turno di oggi si adatta subito, il resto passa ai prossimi giorni.</p>
      <Batteria valore={energia} onCambia={cambiaEnergia} />
      <div className="grid gap-2">
        <span className="text-[0.95rem] font-bold" id="ore-oggi">Ore di studio oggi</span>
        <div className="flex items-center justify-between gap-3 rounded-riga bg-superficie-2 p-2" role="group" aria-labelledby="ore-oggi">
          <button type="button" onClick={() => passo(-0.5)} aria-label="Mezz’ora in meno" className="grid h-12 w-12 place-items-center rounded-full bg-superficie text-testo shadow-scheda"><Icona nome="meno" size={22} /></button>
          <output aria-live="polite" className="font-display text-[2rem] font-bold numeri">{ore === 0 ? 'Riposo' : formatoDurata(ore * 60)}</output>
          <button type="button" onClick={() => passo(0.5)} aria-label="Mezz’ora in più" className="grid h-12 w-12 place-items-center rounded-full bg-superficie text-azione shadow-scheda"><Icona nome="piu" size={22} /></button>
        </div>
        <p className="text-dettaglio text-testo-3">
          Di solito {abituali === 24 ? 'tutto il tempo libero' : formatoDurata(abituali * 60)} il {['domenica', 'lunedì', 'martedì', 'mercoledì', 'giovedì', 'venerdì', 'sabato'][weekdayOf(oggi)]}.
          {' '}Blocchi di studio fino a {sessioneDaEnergia(energia)} minuti: le pause le scegli tu.
        </p>
      </div>
      <Esito esito={esito} />
      <Pulsante onClick={salva} className="w-full">{fatto ? 'Aggiorna il piano di oggi' : 'Salva e vedi il piano di oggi'}</Pulsante>
    </Foglio>
  );
}

// Riga compatta per Turno e Ospedale: energia e ore di oggi, con "Cambia".
export function RigaCheckin({ d, oggi, onApri }) {
  const c = d.imp.perGiorno?.[oggi]?.checkin;
  if (!c) {
    return (
      <button type="button" onClick={onApri} className="flex min-h-12 w-full items-center gap-3 rounded-riga bg-superficie-2 px-3 text-left text-[0.92rem] font-semibold text-testo-2">
        <Icona nome="oggi" size={18} className="text-azione" />Come stai oggi? Fai il check-in
        <Icona nome="freccia" size={16} className="ml-auto text-testo-3" />
      </button>
    );
  }
  const l = LIVELLI_ENERGIA[c.energia - 1];
  return (
    <button type="button" onClick={onApri} aria-label={`Energia ${l.nome}, ${c.ore ? formatoDurata(c.ore * 60) : 'riposo'} oggi: cambia`}
      className="flex min-h-12 w-full items-center gap-3 rounded-riga bg-superficie-2 px-3 text-left text-[0.92rem]">
      <span aria-hidden="true" className="flex shrink-0 items-center">
        <span className="flex h-[22px] w-[46px] items-stretch gap-[2px] rounded-[7px] p-[4px] shadow-[inset_0_0_0_2px_var(--testo-3)]">
          {[1, 2, 3, 4, 5].map((n) => <span key={n} className={`min-w-0 flex-1 rounded-[2px] border ${n <= c.energia ? 'border-transparent' : 'border-dashed border-testo-3/70'}`} style={{ background: n <= c.energia ? l.colore : 'transparent' }} />)}
        </span>
        <span className="ml-px h-[8px] w-[3px] rounded-r-[2px] bg-testo-3" />
      </span>
      <span><b>{l.nome}</b> <span className="text-testo-3">· {c.ore ? formatoDurata(c.ore * 60) : 'riposo'} oggi · <span className="whitespace-nowrap">fascia {fasciaBreve(c.energia)}</span></span></span>
      <span className="ml-auto text-[0.88rem] font-semibold text-azione">Cambia</span>
    </button>
  );
}
