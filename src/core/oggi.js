// La giornata di oggi: dove cade lo studio tra le lezioni e cosa dire allo studente.
// Regola d'oro: i minuti richiesti sono sempre = minuti collocati + minuti dichiarati come senza spazio.
import { addDays, daysBetween } from './dates.js';
import { INIZIO_MIN, FINE_MIN, MINIMO_MIN, finestreStudio, giornataDi, opzioniDel } from './occupazioni.js';
import { singolare, formatoDurata, nomeLeggibile, dataLunga, giornoSettimana } from './testi.js';

export { INIZIO_MIN, FINE_MIN };

// Mette le attività (già in ordine di priorità) nelle finestre di studio: prima la sera dopo l'ultimo impegno,
// poi le finestre tra un impegno e l'altro dal più tardi. Un'attività può essere divisa in più pezzi.
// Primo giro: pezzi di almeno MINIMO_MIN; secondo giro: anche ritagli, così se lo spazio totale basta
// nessun minuto resta fuori.
// Preferenza "sera": prima dopo l'ultimo impegno, poi i buchi precedenti dal più tardi, riempiti dalla fine.
// Preferenza "mattina": dal primo buco della giornata in avanti. Cambia solo l'ordine, mai le quantità.
export function collocaStudio({ occupazioni, attivita, opzioni = {}, minimoMin = MINIMO_MIN }) {
  const g = giornataDi(opzioni);
  const validi = occupazioni.filter((o) => o.stato !== 'annullata');
  const ultimaFine = validi.length ? Math.max(...validi.map((o) => o.aMin)) : -Infinity;
  const tutti = finestreStudio(occupazioni, { ...g, minimoMin });
  const sera = tutti.filter(([a]) => a >= ultimaFine);
  const prima = tutti.filter(([a]) => a < ultimaFine).reverse();
  // con preferenza sera i buchi prima dell'ultimo impegno si riempiono dalla fine (il più tardi possibile)
  const ordine = g.preferenza === 'mattina'
    ? tutti.map(([a, b]) => ({ inizio: a, fine: b, dallaFine: false }))
    : [...sera.map(([a, b]) => ({ inizio: a, fine: b, dallaFine: false })), ...prima.map(([a, b]) => ({ inizio: a, fine: b, dallaFine: true }))];

  const pezzi = [];
  const nonCollocati = [];
  for (const att of attivita) {
    let residuo = att.minuti;
    for (const soglia of [minimoMin, 1]) {
      for (const b of ordine) {
        if (residuo <= 0) break;
        const spazio = b.fine - b.inizio;
        if (spazio <= 0 || spazio < Math.min(soglia, residuo)) continue;
        const m = Math.min(spazio, residuo);
        if (b.dallaFine) {
          const vicino = pezzi.find((p) => p.id === att.id && p.daMin === b.fine);
          if (vicino) vicino.daMin -= m; else pezzi.push({ ...att, daMin: b.fine - m, aMin: b.fine });
          b.fine -= m;
        } else {
          const vicino = pezzi.find((p) => p.id === att.id && p.aMin === b.inizio);
          if (vicino) vicino.aMin += m; else pezzi.push({ ...att, daMin: b.inizio, aMin: b.inizio + m });
          b.inizio += m;
        }
        residuo -= m;
      }
    }
    if (residuo > 0) nonCollocati.push({ id: att.id, minuti: residuo });
  }
  pezzi.sort((x, y) => x.daMin - y.daMin);
  return { pezzi, nonCollocati };
}

const PRIORITA = { recupero: 0, scelto: 0.5, ripasso: 1, prova: 2, studio: 3 };
const NOME_TIPO = { studio: 'Studio', ripasso: 'Ripasso', prova: 'Simulazione d’esame', scelto: 'Scelto da te' };
export const idBlocco = (b) => `${b.esameId}|${b.data}|${b.tipo}${b.daData ? `|${b.daData}` : ''}`;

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
    const tuttiIeri = recuperi.every((r) => r.daData === addDays(oggi, -1));
    const v = verboResta(recMin);
    s += tuttiIeri ? ` Da ieri ${v.toLowerCase()} ${formatoDurata(recMin)} da recuperare.` : ` ${v} ${formatoDurata(recMin)} da recuperare.`;
  }
  return s;
}

const luogo = (o) => [o.docente ? nomeLeggibileParole(o.docente) : '', (o.aula ?? '').replace(/\s*\[([^\]]*)\]/, ', $1')].filter(Boolean).join(' · ');
const nomeLeggibileParole = (s) => s.toLowerCase().replace(/(^|\s)(\S)/g, (_, sp, c) => sp + c.toUpperCase());

export function giornata({ oggi, occupazioni, pianificati, esami, rischi = [], opzioni = {} }) {
  const esame = new Map(esami.map((e) => [e.id, e]));
  const nomeEsame = (id) => nomeLeggibile(esame.get(id)?.nome ?? id);
  const delGiorno = occupazioni.filter((o) => o.data === oggi).sort((a, b) => a.daMin - b.daMin);
  const valide = delGiorno.filter((o) => o.stato !== 'annullata');

  // il piano di oggi: i recuperi sono blocchi di oggi con `daData`, il giorno in cui erano previsti
  const recuperi = pianificati.filter((b) => b.data === oggi && b.tipo === 'recupero').sort((a, b) => a.daData.localeCompare(b.daData));
  const diOggi = pianificati.filter((b) => b.data === oggi && b.tipo !== 'recupero').sort((a, b) => PRIORITA[a.tipo] - PRIORITA[b.tipo]);

  const attivita = [
    ...recuperi.map((b) => ({ id: idBlocco(b), esameId: b.esameId, tipo: 'recupero', minuti: b.minuti, fatto: b.fatto, etichetta: etichettaRecupero(b.daData, oggi) })),
    ...diOggi.map((b) => ({ id: idBlocco(b), esameId: b.esameId, tipo: b.tipo, minuti: b.minuti, fatto: b.fatto, etichetta: NOME_TIPO[b.tipo] })),
  ];
  const { pezzi, nonCollocati } = collocaStudio({ occupazioni: valide, attivita, opzioni: opzioniDel(oggi, opzioni) });

  const daFare = pezzi.map((p) => {
    const e = esame.get(p.esameId);
    return {
      id: p.id, esameId: p.esameId, tipo: p.tipo, etichetta: p.etichetta, fatto: p.fatto,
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
