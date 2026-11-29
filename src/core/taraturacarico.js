// Taratura di prima ("taratura-0", 28/11/2026). Dal 29/11/2026 il piano usa il Maximum Preparation Engine (src/core/mpe):
// questi valori restano solo come riferimento per confronti e validazione.
// Taratura del carico di studio dal sondaggio anonimo "Quanto si studia al 1° anno di Medicina UniTS"
// (13 risposte, raccolte dal 24 al 26/11/2026; piano e metodo in taratura/README.md, analisi in taratura/analisi.py).
// Per ogni risposta: ore totali / CFU, scartando i valori fuori da 2–60 h/CFU; peso 1 alle ore contate, 0,7 alle stime
// precise, 0,4 a quelle a occhio. Per esame, con almeno 8 risposte: 60° percentile pesato (prudente: meglio qualche
// ora in più che in meno), al massimo 1,3 volte la mediana (una risposta isolata non gonfia l'esame), a mezz'ora.
// Gli esami misurati portano già dentro quanto la materia è impegnativa.
export const TARATURA_SONDAGGIO = {
  'medicina|1|BIOLOGIA': { orePerCfu: 23.5, n: 12 },
  'medicina|1|FISICA': { orePerCfu: 13.5, n: 11 },
  'medicina|1|CHIMICA E PROPEDEUTICA BIOCHIMICA': { orePerCfu: 11.5, n: 11 },
  'medicina|1|GENETICA MEDICA E BIOLOGIA MOLECOLARE': { orePerCfu: 11.5, n: 12 },
  'medicina|1|STATISTICA MEDICA': { orePerCfu: 10, n: 10 },
  'medicina|1|BIOCHIMICA': { orePerCfu: 18.5, n: 12 },
  'medicina|1|ISTOLOGIA ED EMBRIOLOGIA': { orePerCfu: 10, n: 12 },
  'medicina|1|SCIENZE UMANE': { orePerCfu: 4.5, n: 9 },
  "medicina|1|ANATOMIA DELL'APPARATO LOCOMOTORE": { orePerCfu: 34.5, n: 8 },
};

// Esami non misurati (pochi dati, altri anni, Odontoiatria): per tipo di studio, media sui CFU degli esami misurati
// di quel tipo (mnemonico 19, pratico 12,5, misto 15; esclusi gli esami leggeri), ma mai sotto le 15 h/CFU di prima:
// su esami che il sondaggio non ha visto i dati possono alzare le ore, non abbassarle.
const MINIMO_NON_MISURATI = 15;
export const ORE_PER_CFU_TIPO = {
  mnemonico: Math.max(MINIMO_NON_MISURATI, 19),
  pratico: Math.max(MINIMO_NON_MISURATI, 12.5),
  misto: Math.max(MINIMO_NON_MISURATI, 15),
};

export function orePerCfuDi({ corso, anno, nome, tipo }) {
  return TARATURA_SONDAGGIO[`${corso}|${anno}|${nome}`]?.orePerCfu ?? ORE_PER_CFU_TIPO[tipo] ?? MINIMO_NON_MISURATI;
}
