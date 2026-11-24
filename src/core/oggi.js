// La giornata di oggi: dove cade lo studio tra le lezioni e cosa dire allo studente.
// Regola d'oro: i minuti richiesti sono sempre = minuti collocati + minuti dichiarati come senza spazio.
import { addDays, daysBetween } from './dates.js';
import { singolare, formatoDurata, nomeLeggibile, dataLunga, giornoSettimana } from './testi.js';

export const INIZIO_MIN = 8 * 60;
export const FINE_MIN = 22 * 60;

// Buchi liberi tra INIZIO e FINE, lasciando `margineMin` prima e dopo ogni impegno.
function buchi({ occupazioni, dalMin, alMin, margineMin }) {
  const occupati = occupazioni
    .filter((o) => o.stato !== 'annullata')
    .map((o) => [Math.max(dalMin, o.daMin - margineMin), Math.min(alMin, o.aMin + margineMin)])
    .filter(([a, b]) => b > a)
    .sort((x, y) => x[0] - y[0]);
  const liberi = [];
  let t = dalMin;
  for (const [a, b] of occupati) {
    if (a > t) liberi.push([t, a]);
    t = Math.max(t, b);
  }
  if (alMin > t) liberi.push([t, alMin]);
  return liberi;
}

// Mette le attività (già in ordine di priorità) nei buchi: prima la sera dopo l'ultimo impegno,
// poi i buchi tra un impegno e l'altro dal più tardi. Mai la mattina prima del primo impegno
// (lo studente si prepara e raggiunge la sede). Un'attività può essere divisa in più pezzi.
export function collocaStudio({ occupazioni, attivita, dalMin = INIZIO_MIN, alMin = FINE_MIN, margineMin = 30, minimoMin = 30 }) {
  const validi = occupazioni.filter((o) => o.stato !== 'annullata');
  const ultimaFine = validi.reduce((m, o) => Math.max(m, o.aMin), -Infinity);
  // giorno senza impegni: si può studiare da subito
  const primoInizio = validi.length ? Math.min(...validi.map((o) => o.daMin)) : -Infinity;
  const tutti = buchi({ occupazioni, dalMin, alMin, margineMin }).filter(([, b]) => b > primoInizio);
  const sera = tutti.filter(([a]) => a >= ultimaFine);
  const prima = tutti.filter(([a]) => a < ultimaFine).reverse();
  const ordine = [...sera, ...prima].map(([a, b]) => ({ inizio: a, fine: b }));

  const pezzi = [];
  const nonCollocati = [];
  for (const att of attivita) {
    let residuo = att.minuti;
    for (const b of ordine) {
      if (residuo <= 0) break;
      const spazio = b.fine - b.inizio;
      if (spazio < Math.min(minimoMin, residuo)) continue;
      const m = Math.min(spazio, residuo);
      pezzi.push({ ...att, daMin: b.inizio, aMin: b.inizio + m });
      b.inizio += m;
      residuo -= m;
    }
    if (residuo > 0) nonCollocati.push({ id: att.id, minuti: residuo });
  }
  pezzi.sort((x, y) => x.daMin - y.daMin);
  return { pezzi, nonCollocati };
}

const PRIORITA = { recupero: 0, ripasso: 1, prova: 2, studio: 3 };
const NOME_TIPO = { studio: 'Studio', ripasso: 'Ripasso', prova: 'Simulazione d’esame' };
export const idBlocco = (b) => `${b.esameId}|${b.data}|${b.tipo}`;

function etichettaRecupero(dataOrigine, oggi) {
  const giorni = daysBetween(dataOrigine, oggi);
  if (giorni === 1) return 'Recupero da ieri';
  if (giorni < 7) return `Recupero di ${giornoSettimana(dataOrigine).toLowerCase()}`;
  return `Recupero dal ${dataLunga(dataOrigine)}`;
}

const verboResta = (min) => (singolare(min) ? 'Resta' : 'Restano');
const conta = (n, uno, molti) => `${n} ${n === 1 ? uno : molti}`;

function frase({ lezioni, tirocini, studioMin, recuperi, oggi }) {
  const impegni = [];
  for (const t of tirocini) impegni.push(`Tirocinio in ${t.titolo}`);
  if (lezioni.length) impegni.push(conta(lezioni.length, 'lezione', 'lezioni'));
  const prima = impegni.length ? impegni.join(', ') : 'Nessuna lezione';
  const studio = studioMin > 0 ? `${formatoDurata(studioMin)} di studio` : 'nessuno studio in programma';
  let s = `${prima} e ${studio}.`;
  const recMin = recuperi.reduce((t, r) => t + r.minuti, 0);
  if (recMin > 0) {
    const tuttiIeri = recuperi.every((r) => r.data === addDays(oggi, -1));
    const v = verboResta(recMin);
    s += tuttiIeri ? ` Da ieri ${v.toLowerCase()} ${formatoDurata(recMin)} da recuperare.` : ` ${v} ${formatoDurata(recMin)} da recuperare.`;
  }
  return s;
}

const luogo = (o) => [o.docente ? nomeLeggibileParole(o.docente) : '', (o.aula ?? '').replace(/\s*\[([^\]]*)\]/, ', $1')].filter(Boolean).join(' · ');
const nomeLeggibileParole = (s) => s.toLowerCase().replace(/(^|\s)(\S)/g, (_, sp, c) => sp + c.toUpperCase());

export function giornata({ oggi, occupazioni, pianificati, esami, rischi = [], margineMin = 30 }) {
  const esame = new Map(esami.map((e) => [e.id, e]));
  const nomeEsame = (id) => nomeLeggibile(esame.get(id)?.nome ?? id);
  const delGiorno = occupazioni.filter((o) => o.data === oggi).sort((a, b) => a.daMin - b.daMin);
  const valide = delGiorno.filter((o) => o.stato !== 'annullata');

  const recuperi = pianificati.filter((b) => b.data < oggi && (!b.fatto || b.fattoIl === oggi)).sort((a, b) => a.data.localeCompare(b.data));
  const diOggi = pianificati.filter((b) => b.data === oggi).sort((a, b) => PRIORITA[a.tipo] - PRIORITA[b.tipo]);

  const attivita = [
    ...recuperi.map((b) => ({ id: idBlocco(b), esameId: b.esameId, tipo: 'recupero', tipoOriginale: b.tipo, minuti: b.minuti, fatto: b.fatto, etichetta: etichettaRecupero(b.data, oggi) })),
    ...diOggi.map((b) => ({ id: idBlocco(b), esameId: b.esameId, tipo: b.tipo, minuti: b.minuti, fatto: b.fatto, etichetta: NOME_TIPO[b.tipo] })),
  ];
  const { pezzi, nonCollocati } = collocaStudio({ occupazioni: valide, attivita, margineMin });

  const daFare = pezzi.map((p) => {
    const e = esame.get(p.esameId);
    return {
      id: p.id, tipo: p.tipo, etichetta: p.etichetta, fatto: p.fatto,
      esame: nomeEsame(p.esameId), dataEsame: e?.data ?? null,
      daMin: p.daMin, aMin: p.aMin, minuti: p.aMin - p.daMin,
      dettaglio: [e?.data ? `Esame il ${dataLunga(e.data)}` : '', formatoDurata(p.aMin - p.daMin)].filter(Boolean).join(' · '),
    };
  });
  const daFareAperti = daFare.filter((a) => !a.fatto);
  const titoloDaFare = daFareAperti.length && daFareAperti.every((a) => a.daMin >= 17 * 60) ? 'Da fare stasera' : 'Da fare oggi';

  const avvisi = [];
  for (const r of rischi) {
    const e = esame.get(r.esameId);
    avvisi.push({
      tipo: 'ritardo',
      titolo: `${nomeEsame(r.esameId)} è in ritardo`,
      testo: `Al ${dataLunga(e.data)} mancano ${formatoDurata(r.mancantiMin)} anche usando tutto il tempo libero. Aumenta le ore di studio in Profilo o valuta un appello successivo.`,
    });
  }
  const senzaSpazio = nonCollocati.reduce((s, n) => s + n.minuti, 0);
  if (senzaSpazio > 0) {
    avvisi.push({
      tipo: 'senza-spazio',
      titolo: `${formatoDurata(senzaSpazio)} ${singolare(senzaSpazio) ? 'non entra' : 'non entrano'} nella giornata`,
      testo: 'Tra lezioni e pause oggi non c’è spazio per tutto lo studio previsto. Restano da recuperare nei prossimi giorni.',
    });
  }

  return {
    oggi,
    giorno: giornoSettimana(oggi),
    titolo: dataLunga(oggi),
    frase: frase({
      lezioni: valide.filter((o) => o.tipo === 'lezione'),
      tirocini: valide.filter((o) => o.tipo === 'tirocinio'),
      studioMin: diOggi.reduce((s, b) => s + b.minuti, 0),
      recuperi: recuperi.filter((b) => !b.fatto), oggi,
    }),
    impegni: valide.map((o) => ({ daMin: o.daMin, aMin: o.aMin, tipo: o.tipo })),
    lezioni: delGiorno.map((o) => ({ daMin: o.daMin, aMin: o.aMin, tipo: o.tipo, stato: o.stato ?? 'normale', titolo: nomeLeggibile(o.titolo), luogo: luogo(o) })),
    daFare, titoloDaFare, avvisi,
  };
}
