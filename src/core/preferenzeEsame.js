// Quello che lo studente dice di ogni esame: quanto è pesante e quale coprire per primo quando le ore non bastano.
// impostazioni.difficolta['corso|anno'][esame] = 'leggero' | 'normale' | 'pesante'; impostazioni.priorita['corso|anno'] = esame | null.
// Tornare al valore di partenza lo scrive, non lo cancella: così la sincronia tra dispositivi lo vede.
export const DIFFICOLTA = ['leggero', 'normale', 'pesante'];
export const ORE_PESANTE = 1.2; // pesante: 20% di ore in più. Leggero abbassa solo la precedenza, mai le ore.

export const difficoltaDelPiano = (imp, chiave) => imp?.difficolta?.[chiave] ?? {};
export const difficoltaDi = (imp, chiave, esame) => (DIFFICOLTA.includes(difficoltaDelPiano(imp, chiave)[esame]) ? difficoltaDelPiano(imp, chiave)[esame] : 'normale');
export const fattoreDifficolta = (d) => (d === 'pesante' ? ORE_PESANTE : 1);

export function impostaDifficolta(imp, chiave, esame, valore) {
  if (!DIFFICOLTA.includes(valore)) return imp;
  return { ...imp, difficolta: { ...(imp?.difficolta ?? {}), [chiave]: { ...difficoltaDelPiano(imp, chiave), [esame]: valore } } };
}

export const prioritaDi = (imp, chiave) => imp?.priorita?.[chiave] ?? null;
export const impostaPriorita = (imp, chiave, esame) => ({ ...imp, priorita: { ...(imp?.priorita ?? {}), [chiave]: esame ?? null } });
