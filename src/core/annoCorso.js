// Anno di corso ricavato dalla coorte: la coorte 2025 (anno accademico 2025/26) è al 1° nel 2025/26, al 2° nel 2026/27.
// Cambia a ottobre, con l'inizio dell'anno accademico. Fermo al sesto anno.
export const ANNI_CORSO = 6;

export const annoAccademico = (iso) => {
  const [anno, mese] = iso.split('-').map(Number);
  return mese >= 10 ? anno : anno - 1;
};

// Anno di corso di una coorte (la prima annata, es. '2025') alla data di oggi. Null se la coorte non è ancora iniziata.
export function annoDaCoorte(coorte, oggi) {
  const anno = annoAccademico(oggi) - Number(coorte) + 1;
  if (anno < 1) return null;
  return Math.min(ANNI_CORSO, anno);
}

// Coorte delle impostazioni vecchie (anno e data di riferimento salvati; senza data vale oggi).
export function coorteDaAnno({ anno, annoDal }, oggi) {
  const dal = annoDal ?? annoAccademico(oggi);
  return String(dal - Number(anno) + 1);
}
