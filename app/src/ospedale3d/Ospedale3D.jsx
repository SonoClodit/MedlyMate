// Contenitore React dell'ospedale 3D. Si carica a parte (React.lazy), così Three.js pesa solo qui.
// Senza WebGL resta l'etichetta testuale: il gioco funziona lo stesso.
import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'motion/react';
import { creaScena } from './scena.js';
import { provaAttiva } from '../dati/prova.js';

// luce: minuti dalla mezzanotte per la luce dinamica giorno/sera (solo nell'Ospedale); senza, la luce è quella di sempre
// modifica: { id, pos, da, altri, posti, valida(pos), onCambia(pos, esito) } mentre si piazza o si sposta un reparto; comando: ref che riceve
// { ruota, sposta, imposta, posizione } della modifica aperta; sulTocco(id): tocco su un reparto; sulSollevamento(id): pressione prolungata su un
// reparto finito (torna false se non si può spostare); progresso: { idReparto: { progresso } } dei lavori in corso (i cantieri salgono per piani);
// stato.sinergie: coppie di reparti in sinergia, disegnate a riposo.
export default function Ospedale3D({ stato, etichetta, className = '', vicino = false, luce, modifica = null, comando = null, sulTocco = null, sulSollevamento = null, progresso = null }) {
  const luceDinamica = luce != null;
  const firmaProgresso = JSON.stringify(progresso ?? null);
  const primaLuce = useRef(true);
  const box = useRef(null);
  const scena = useRef(null);
  const ridotto = useReducedMotion();
  const [errore, setErrore] = useState(false);

  useEffect(() => {
    try {
      scena.current = creaScena(box.current, { ridotto, vicino, luceDinamica }); primaLuce.current = true;
      if (provaAttiva() && !vicino) window.__scena = scena.current; // collaudi: telecamera e contatori del renderer
    } catch {
      setErrore(true);
    }
    return () => { scena.current?.distruggi(); scena.current = null; };
  }, [ridotto, vicino, luceDinamica]);

  const firma = JSON.stringify({ i: stato.indiceStadio, r: stato.reparti, f: stato.facciata, n: stato.nome, t: stato.terreno ?? null, s: stato.speciali ?? null, y: stato.sinergie ?? null }); // il nome: l'insegna si aggiorna mentre si scrive
  useEffect(() => { scena.current?.aggiorna(stato); }, [firma, ridotto]); // eslint-disable-line react-hooks/exhaustive-deps

  const cfg = useRef(modifica);
  cfg.current = modifica;
  const id = modifica?.id ?? null, avvio = modifica?.avvio ?? 0;
  useEffect(() => {
    if (!id || !scena.current) return undefined;
    const c = cfg.current;
    const ctrl = scena.current.modifica({ id, pos: c.pos, da: c.da, altri: c.altri, posti: c.posti, valida: (p) => cfg.current.valida(p), onCambia: (p, e) => cfg.current.onCambia?.(p, e) });
    if (comando) comando.current = ctrl;
    return () => { ctrl.chiudi(); if (comando && comando.current === ctrl) comando.current = null; };
  }, [id, avvio, ridotto, vicino, luceDinamica]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { scena.current?.impostaProgresso(progresso ?? {}); }, [firmaProgresso, firma, ridotto, vicino, luceDinamica]); // eslint-disable-line react-hooks/exhaustive-deps

  const sollevamento = useRef(sulSollevamento);
  sollevamento.current = sulSollevamento;
  useEffect(() => { scena.current?.sulSollevamento(sulSollevamento ? (x) => sollevamento.current?.(x) : null); }, [ridotto, vicino, luceDinamica, Boolean(sulSollevamento)]); // eslint-disable-line react-hooks/exhaustive-deps

  const tocco = useRef(sulTocco);
  tocco.current = sulTocco;
  useEffect(() => { scena.current?.sulTocco((x) => tocco.current?.(x)); }, [ridotto, vicino, luceDinamica]);

  useEffect(() => { if (luceDinamica) { scena.current?.impostaLuce(luce, primaLuce.current); primaLuce.current = false; } }, [luce, luceDinamica, ridotto, vicino]);

  return (
    <div ref={box} role="img" aria-label={etichetta} className={`relative h-full w-full ${className}`}>
      {errore && <p className="absolute inset-0 grid place-items-center p-6 text-center text-dettaglio text-testo-3">Il tuo browser non mostra il 3D. L’ospedale c’è comunque: {etichetta}.</p>}
    </div>
  );
}
