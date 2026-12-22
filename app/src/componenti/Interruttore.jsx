// Interruttore con la pallina che parte subito. Il lavoro della pagina (salvataggi, nuovi render) aspetta
// la fine della transizione (320 ms): se parte prima, sul thread principale blocca il movimento all'inizio.
import { useEffect, useState } from 'react';

export function Interruttore({ checked, onChange, ...resto }) {
  const [visto, setVisto] = useState(!!checked);
  useEffect(() => { setVisto(!!checked); }, [checked]);
  return (
    <input type="checkbox" {...resto} className="interruttore" checked={visto}
      onChange={(e) => {
        setVisto(e.target.checked);
        const checked = e.target.checked; // catturato ora: due tocchi ravvicinati restano distinti
        setTimeout(() => onChange?.({ target: { checked } }), 340);
      }} />
  );
}
