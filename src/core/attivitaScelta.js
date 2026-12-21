// Attività a scelta del piano (Medicina e Odontoiatria, coorte 2025). Lo studente le segna: ogni scelta diventa
// un esame del suo corso e del suo anno, con appelli e ore dal motore come gli altri (stato.js, carico.js).
// Tipo di studio «misto»: stima, non c’è ancora una scheda di forma d’esame per le attività a scelta.
import dati from '../data/scelte-2025.json' with { type: 'json' };

export function elencoAttivita() {
  return Object.entries(dati.corsi).flatMap(([corso, anni]) =>
    Object.entries(anni).flatMap(([anno, g]) => g.voci.map((v) => ({ ...v, corso, anno: Number(anno), gruppo: g.gruppo }))));
}

// scelte: [{ codice }]: l’anno è quello del piano dell’attività, non quello in cui lo studente l’ha segnata
export function pianiConScelte({ piani, corso, scelte = [] }) {
  const elenco = new Map(elencoAttivita().map((x) => [x.codice, x]));
  const extra = scelte.flatMap((s) => {
    const v = elenco.get(s.codice);
    if (!v) return [];
    return [{ corso, anno: v.anno, nome: v.nome, cfu: v.cfu, tipo: 'misto', semestre: 'annuale', scelta: true, codice: v.codice }];
  });
  return [...piani, ...extra];
}

// Segna o toglie un’attività: niente duplicati. Ritorna il nuovo elenco.
export function sceltaAttivita(scelte = [], codice, anno, attiva) {
  const resto = scelte.filter((s) => s.codice !== codice);
  return attiva ? [...resto, { codice, anno }] : resto;
}
