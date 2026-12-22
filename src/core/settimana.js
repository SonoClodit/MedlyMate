// La settimana (lunedì–domenica): per ogni giorno ore per materia, lezioni e impegni col loro orario, più i totali
// per esame. Lo studio non ha orari.
import { addDays, eachDay, weekdayOf } from './dates.js';
import { idBlocco } from './oggi.js';
import { nomeLeggibile, dataLunga, giornoSettimana } from './testi.js';

export const lunediDi = (iso) => addDays(iso, -((weekdayOf(iso) + 6) % 7));

const BREVI = ['Dom', 'Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab'];

function titoloSettimana(dal, al) {
  const [g1] = dataLunga(dal).split(' ');
  return dal.slice(5, 7) === al.slice(5, 7) ? `${g1} – ${dataLunga(al)}` : `${dataLunga(dal)} – ${dataLunga(al)}`;
}

// Le ore di un giorno per materia: un esame una riga, con i suoi blocchi e quanto è già fatto.
function perMateria(blocchi, nomi) {
  const materie = new Map();
  for (const b of blocchi) {
    const m = materie.get(b.esameId) ?? { esameId: b.esameId, esame: nomi.get(b.esameId) ?? b.esameId, minuti: 0, fatto: 0, blocchi: [] };
    m.minuti += b.minuti;
    if (b.fatto) m.fatto += b.minuti;
    m.blocchi.push({ id: idBlocco(b), tipo: b.tipo, minuti: b.minuti, fatto: Boolean(b.fatto) });
    materie.set(b.esameId, m);
  }
  return [...materie.values()].map((m) => ({ ...m, resta: m.minuti - m.fatto })).sort((a, b) => b.minuti - a.minuti || a.esame.localeCompare(b.esame));
}

// avanzamento (facoltativo): quello di oggi (src/core/avanzamento.js), così oggi il fatto è lo stesso di Oggi.
export function settimana({ dataRif, oggi, occupazioni, pianificati, esami, avanzamento = null }) {
  const dal = lunediDi(dataRif);
  const al = addDays(dal, 6);
  const nomi = new Map(esami.map((e) => [e.id, nomeLeggibile(e.nome)]));

  // il richiamo si conta a parte: non è studio
  const studio = pianificati.filter((b) => b.tipo !== 'richiamo');
  const fattoOggi = new Map((avanzamento?.materie ?? []).map((m) => [m.esameId, m]));
  const giorni = eachDay(dal, al).map((data) => {
    const blocchi = pianificati.filter((b) => b.data === data);
    const delGiorno = occupazioni.filter((o) => o.data === data).sort((a, b) => a.daMin - b.daMin);
    const valide = delGiorno.filter((o) => o.stato !== 'annullata').map((o) => ({ daMin: o.daMin, aMin: o.aMin, tipo: o.tipo, titolo: nomeLeggibile(o.titolo) }));
    const eLezione = (o) => o.tipo === 'lezione' || o.tipo === 'tirocinio';
    let materie = perMateria(blocchi.filter((b) => b.tipo !== 'richiamo'), nomi);
    if (data === oggi) materie = materie.map((m) => {
      const av = fattoOggi.get(m.esameId);
      return av ? { ...m, fatto: Math.min(av.fatto, m.minuti), resta: Math.max(0, m.minuti - av.fatto) } : m;
    });
    const richiami = perMateria(blocchi.filter((b) => b.tipo === 'richiamo'), nomi);
    return {
      data,
      giorno: giornoSettimana(data),
      breve: BREVI[weekdayOf(data)],
      numero: Number(data.slice(8, 10)),
      oggi: data === oggi,
      passato: data < oggi,
      impegni: valide.filter((o) => !eLezione(o)),
      lezioni: valide.filter((o) => o.tipo === 'lezione').length,
      lezioniElenco: valide.filter(eLezione),
      tirocinio: delGiorno.some((o) => o.tipo === 'tirocinio'),
      materie,
      richiami,
      studioMin: materie.reduce((t, m) => t + m.minuti, 0),
      richiamoMin: richiami.reduce((t, m) => t + m.minuti, 0),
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
