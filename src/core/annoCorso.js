// Anno di corso: cambia a ottobre, con l'inizio dell'anno accademico. `annoDal` è l'anno accademico (es. 2025 = 2025/26)
// a cui vale `anno`. Senza `annoDal` (impostazioni vecchie) non c’è salto: si parte da oggi.
export const ANNI_CORSO = 6;

export const annoAccademico = (iso) => {
  const [anno, mese] = iso.split('-').map(Number);
  return mese >= 10 ? anno : anno - 1;
};

// Ritorna il cambio da salvare, o null se l’anno è lo stesso.
export function avanzaAnno({ anno, annoDal }, oggi) {
  const ora = annoAccademico(oggi);
  if (annoDal == null) return { annoDal: ora };
  if (ora <= annoDal) return null;
  return { anno: Math.min(ANNI_CORSO, Number(anno) + (ora - annoDal)), annoDal: ora };
}

// Anno scelto dallo studente (setup o Profilo): vale per l’anno accademico in corso.
export const impostaAnno = (anno, oggi) => ({ anno, annoDal: annoAccademico(oggi) });
