// Anno di corso dalla coorte: la coorte 2025 (anno accademico 2025/26) è al 1° nel 2025/26, al 2° nel 2026/27.
// L'anno accademico comincia il 1° settembre. Fermo al sesto anno.
export const ANNI_CORSO = 6;

export const annoAccademico = (iso) => {
  const [anno, mese] = iso.split('-').map(Number);
  return mese >= 9 ? anno : anno - 1;
};

// Anno di una coorte (la prima annata, es. '2025') alla data di oggi, senza guardare le lezioni. Null se la coorte non è ancora iniziata.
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

const nomeConfronto = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();

// Passo al nuovo anno: si fa solo se la data lo richiede (dal 1° settembre) e se tra le lezioni c'è almeno un
// insegnamento dell'anno nuovo che non è anche nell'anno attuale. Un passo alla volta, mai oltre il sesto anno.
export function prossimoAnno({ anno, coorte, oggi, lezioni = [], esamiAttuale = [], esamiSuccessivo = [] }) {
  if (anno >= ANNI_CORSO) return anno;
  const dovuto = annoDaCoorte(coorte, oggi);
  if (dovuto == null || dovuto <= anno) return anno;
  const attuali = new Set(esamiAttuale.map(nomeConfronto));
  const successivi = new Set(esamiSuccessivo.map(nomeConfronto));
  const confermato = lezioni.some((l) => {
    const n = nomeConfronto(l.insegnamento);
    return successivi.has(n) && !attuali.has(n);
  });
  return confermato ? anno + 1 : anno;
}
