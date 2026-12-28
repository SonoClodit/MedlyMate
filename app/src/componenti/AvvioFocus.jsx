// Avvio rapido di Focus da qualsiasi pagina: App.jsx fornisce `avvia` (stesso meccanismo del "Prossimo passo" di Oggi:
// sessione sul blocco o sull'esame scelto, poi si apre Focus) e `inCorso` (con una sessione aperta si torna a quella).
import { createContext, useContext } from 'react';
import { Icona } from './Icona.jsx';

export const AvvioFocus = createContext(null);
export const useAvvioFocus = () => useContext(AvvioFocus);

// Pulsante pieno "Focus" con il play, alto 44 px. `variante="discreto"` per i punti dove non deve dominare.
export function PulsanteFocus({ esameId, argomento = 'Studio', bloccoId = null, minuti = null, nome, etichetta = 'Focus', variante = 'pieno', className = '' }) {
  const ctx = useAvvioFocus();
  if (!ctx) return null;
  const { avvia, inCorso } = ctx;
  const stile = variante === 'discreto' ? 'bg-tenue text-azione hover:bg-azione hover:text-su-azione' : 'bg-azione text-su-azione';
  return (
    <button type="button" onClick={() => (inCorso || !esameId ? (location.hash = '#focus') : avvia({ esameId, argomento, bloccoId, minuti }))}
      aria-label={inCorso ? 'Torna alla sessione Focus in corso' : `${etichetta === 'Focus' ? 'Studia in Focus' : etichetta}${nome ? `: ${nome}` : ''}`}
      className={`inline-flex h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-full pl-3 pr-4 text-[0.88rem] font-bold transition-colors ${stile} ${className}`}>
      <Icona nome={inCorso ? 'focus' : 'avvia'} size={16} />{inCorso ? 'Torna a Focus' : etichetta}
    </button>
  );
}
