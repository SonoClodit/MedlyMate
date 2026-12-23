// U-14: cosa cambia oggi quando lo studente sceglie una materia diversa dal suggerimento.
// Sostituisce se la materia di partenza non ha più ore oggi; aggiunge se ne resta una parte.
// Il piano non si ricalcola da solo: questa funzione legge solo il confronto tra il piano di prima e quello con la scelta.
const minutiOggi = (piano, esameId, oggi) => (piano?.blocchi ?? [])
  .filter((b) => b.data === oggi && b.esameId === esameId)
  .reduce((t, b) => t + b.minuti, 0);

export function effettoSceltaOggi({ prima, dopo, oggi, daEsame, aEsame }) {
  if (daEsame === aEsame) return null;
  const aMin = minutiOggi(dopo, aEsame, oggi);
  if (!(aMin > 0)) return null;
  const daMin = minutiOggi(dopo, daEsame, oggi);
  return { tipo: daMin === 0 ? 'sostituisce' : 'aggiunge', daMin, aMin };
}
