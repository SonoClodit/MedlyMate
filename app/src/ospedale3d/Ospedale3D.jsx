// Contenitore React dell'ospedale 3D. Si carica a parte (React.lazy), così Three.js pesa solo qui.
// Senza WebGL resta l'etichetta testuale: il gioco funziona lo stesso.
import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'motion/react';
import { creaScena } from './scena.js';

// luce: minuti dalla mezzanotte per la luce dinamica giorno/sera (solo nell'Ospedale); senza, la luce è quella di sempre
export default function Ospedale3D({ stato, etichetta, className = '', vicino = false, luce }) {
  const luceDinamica = luce != null;
  const primaLuce = useRef(true);
  const box = useRef(null);
  const scena = useRef(null);
  const ridotto = useReducedMotion();
  const [errore, setErrore] = useState(false);

  useEffect(() => {
    try {
      scena.current = creaScena(box.current, { ridotto, vicino, luceDinamica }); primaLuce.current = true;
    } catch {
      setErrore(true);
    }
    return () => { scena.current?.distruggi(); scena.current = null; };
  }, [ridotto, vicino, luceDinamica]);

  const firma = JSON.stringify({ i: stato.indiceStadio, r: stato.reparti, f: stato.facciata, n: stato.nome, m: stato.mappa ?? null, e: stato.evidenzia ?? null }); // il nome: l'insegna si aggiorna mentre si scrive
  useEffect(() => { scena.current?.aggiorna(stato); }, [firma, ridotto]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { if (luceDinamica) { scena.current?.impostaLuce(luce, primaLuce.current); primaLuce.current = false; } }, [luce, luceDinamica, ridotto, vicino]);

  return (
    <div ref={box} role="img" aria-label={etichetta} className={`relative h-full w-full ${className}`}>
      {errore && <p className="absolute inset-0 grid place-items-center p-6 text-center text-dettaglio text-testo-3">Il tuo browser non mostra il 3D. L’ospedale c’è comunque: {etichetta}.</p>}
    </div>
  );
}
