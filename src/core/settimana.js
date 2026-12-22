// La settimana (lunedì–domenica): per ogni giorno lezioni e studio collocato, più i totali per esame.
import { addDays, eachDay, weekdayOf } from './dates.js';
import { giornata } from './oggi.js';
import { nomeLeggibile, dataLunga } from './testi.js';

export const lunediDi = (iso) => addDays(iso, -((weekdayOf(iso) + 6) % 7));

const BREVI = ['Dom', 'Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab'];

function titoloSettimana(dal, al) {
  const [g1] = dataLunga(dal).split(' ');
  return dal.slice(5, 7) === al.slice(5, 7) ? `${g1} – ${dataLunga(al)}` : `${dataLunga(dal)} – ${dataLunga(al)}`;
}

export function settimana({ dataRif, oggi, occupazioni, pianificati, esami, opzioni = {} }) {
  const dal = lunediDi(dataRif);
  const al = addDays(dal, 6);
  const nomi = new Map(esami.map((e) => [e.id, nomeLeggibile(e.nome)]));

  // il richiamo si conta a parte: non è studio
  const studio = pianificati.filter((b) => b.tipo !== 'richiamo');
  const giorni = eachDay(dal, al).map((data) => {
    const blocchi = pianificati.filter((b) => b.data === data);
    const g = giornata({ oggi: data, occupazioni, pianificati: blocchi, esami, opzioni });
    return {
      data,
      giorno: g.giorno,
      breve: BREVI[weekdayOf(data)],
      numero: Number(data.slice(8, 10)),
      oggi: data === oggi,
      passato: data < oggi,
      impegni: g.impegni,
      lezioni: g.lezioni.filter((l) => l.tipo === 'lezione' && l.stato !== 'annullata').length,
      lezioniElenco: g.lezioni.filter((l) => l.stato !== 'annullata'),
      tirocinio: g.lezioni.some((l) => l.tipo === 'tirocinio'),
      daFare: g.daFare,
      studioMin: blocchi.filter((b) => b.tipo !== 'richiamo').reduce((t, b) => t + b.minuti, 0),
      richiamoMin: blocchi.filter((b) => b.tipo === 'richiamo').reduce((t, b) => t + b.minuti, 0),
      recuperoMin: blocchi.filter((b) => b.tipo === 'recupero').reduce((t, b) => t + b.minuti, 0),
      avvisi: g.avvisi,
    };
  });

  const somme = new Map();
  for (const b of studio) {
    if (b.data < dal || b.data > al) continue;
    somme.set(b.esameId, (somme.get(b.esameId) ?? 0) + b.minuti);
  }
  const perEsame = [...somme]
    .map(([esameId, minuti]) => ({ esameId, esame: nomi.get(esameId) ?? esameId, minuti }))
    .sort((a, b) => b.minuti - a.minuti || a.esame.localeCompare(b.esame));

  return { dal, al, titolo: titoloSettimana(dal, al), giorni, perEsame, studioMin: perEsame.reduce((t, e) => t + e.minuti, 0), richiamoMin: giorni.reduce((t, g) => t + g.richiamoMin, 0) };
}
