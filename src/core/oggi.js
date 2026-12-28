// La giornata di oggi: le lezioni e gli impegni con il loro orario vero, la frase del giorno e gli avvisi.
// Lo studio non ha orari: quante ore per materia lo dicono quote.js e avanzamento.js.
import { finestreStudio, opzioniDel } from './occupazioni.js';
import { singolare, formatoDurata, nomeLeggibile, dataLunga, giornoSettimana } from './testi.js';
import { SALTATI_ALLARME_MIN } from './piano.js';

export const idBlocco = (b) => `${b.esameId}|${b.data}|${b.tipo}${b.daData ? `|${b.daData}` : ''}`;
// Minuti registrati su un blocco: voce del blocco, minuti di Focus legati al blocco e, dai dati di prima, sessioni `#n`.
export function minutiFatti(fatti, bloccoId) {
  let tot = fatti[bloccoId]?.minuti ?? 0;
  for (const [id, f] of Object.entries(fatti)) {
    if (id === bloccoId) continue;
    if (id.startsWith(`${bloccoId}#`) && /^\d+$/.test(id.slice(bloccoId.length + 1))) tot += f?.minuti ?? 0;
    else if (f?.bloccoId === bloccoId) tot += f.minuti ?? 0;
  }
  return tot;
}


const verboResta = (min) => (singolare(min) ? 'Resta' : 'Restano');
const conta = (n, uno, molti) => `${n} ${n === 1 ? uno : molti}`;

function frase({ lezioni, tirocini, studioMin, ripassoMin = 0, saltatiMin = 0 }) {
  const impegni = [];
  for (const t of tirocini) impegni.push(`Tirocinio in ${t.titolo}`);
  if (lezioni.length) impegni.push(conta(lezioni.length, 'lezione', 'lezioni'));
  const prima = impegni.length ? impegni.join(', ') : 'Nessuna lezione';
  const studio = studioMin > 0 ? `${formatoDurata(studioMin)} di studio` : 'nessuno studio in programma';
  let s = `${prima} e ${studio}.`;
  // il ripasso sono ore dedicate al ripasso: non entrano nel conteggio dello studio
  if (ripassoMin > 0) s += ` Altri ${formatoDurata(ripassoMin)} sono di ripasso dell’esame.`;
  // le ore saltate non si recuperano: restano nel conto e il piano le ridistribuisce
  if (saltatiMin > 0) s += ` Ieri non hai studiato ${formatoDurata(saltatiMin)}: il piano le ridistribuisce nei giorni che restano.`;
  return s;
}

// Avviso quando le ore saltate dal giorno prima superano la soglia: prestare attenzione allo studio.
export function avvisoSaltati(saltatiMin) {
  if (saltatiMin < SALTATI_ALLARME_MIN) return null;
  return {
    tipo: 'saltati',
    titolo: `Hai saltato ${formatoDurata(saltatiMin)} di studio`,
    testo: 'Il piano le ridistribuisce nei giorni che restano, ma ogni giorno saltato aumenta il carico dei giorni dopo. Prova a fare le ore di oggi.',
  };
}

const luogo = (o) => [o.docente ? nomeLeggibileParole(o.docente) : '', (o.aula ?? '').replace(/\s*\[([^\]]*)\]/, ', $1')].filter(Boolean).join(' · ');
const nomeLeggibileParole = (s) => s.toLowerCase().replace(/(^|\s)(\S)/g, (_, sp, c) => sp + c.toUpperCase());


export function giornata({ oggi, occupazioni, pianificati, esami, rischi = [], opzioni = {}, ripassiPrecedenti = [], saltatiMin = 0 }) {
  const esame = new Map(esami.map((e) => [e.id, e]));
  const nomeEsame = (id) => nomeLeggibile(esame.get(id)?.nome ?? id);
  const delGiorno = occupazioni.filter((o) => o.data === oggi).sort((a, b) => a.daMin - b.daMin);
  const valide = delGiorno.filter((o) => o.stato !== 'annullata');

  // il piano di oggi: nessun recupero, le ore saltate sono già ridistribuite nei blocchi di oggi
  const diOggi = pianificati.filter((b) => b.data === oggi);

  const avvisi = [];
  const saltati = avvisoSaltati(saltatiMin);
  if (saltati) avvisi.push(saltati);
  for (const r of rischi) {
    const e = esame.get(r.esameId);
    avvisi.push({
      tipo: 'ritardo',
      titolo: `${nomeEsame(r.esameId)} è in ritardo`,
      testo: `Al ${dataLunga(e.data)} mancano ${formatoDurata(r.mancantiMin)} anche usando tutto il tempo libero. Puoi dare la priorità a un esame, cambiare appello o aumentare le ore.`,
      azione: { testo: 'Scegli cosa fare', href: '#esami' },
    });
  }
  // Primo giorno del ripasso di un esame (non c'era ieri): lo studente ne viene avvisato una sola volta
  const ieri = new Set(ripassiPrecedenti);
  const conRipasso = [...new Set(pianificati.filter((b) => b.data === oggi && b.tipo === 'ripasso').map((b) => b.esameId))].filter((id) => !ieri.has(id));
  for (const id of conRipasso) {
    avvisi.push({
      tipo: 'ripasso',
      titolo: `Adesso è il momento del ripasso di ${nomeEsame(id)}`,
      testo: `${rischi.some((r) => r.esameId === id) ? 'Non tutte le ore di studio sono entrate nel piano, ma gli ultimi giorni restano per ripassare.' : 'Gli ultimi giorni prima dell’appello servono a ripassare.'} Le ore di ripasso non contano nelle ore di studio.`,
    });
  }
  // rete di sicurezza: lo studio di oggi contro il tempo libero tra lezioni, impegni e pasti (il richiamo non conta)
  const spazio = Math.max(0, finestreStudio(valide, opzioniDel(oggi, opzioni)).reduce((t, [da, a]) => t + (a - da), 0) - (opzioni.pastiMin ?? 0));
  const richiesti = diOggi.filter((b) => b.tipo !== 'richiamo').reduce((t, b) => t + b.minuti, 0);
  const senzaSpazio = Math.max(0, richiesti - spazio);
  if (senzaSpazio > 0) {
    avvisi.push({
      tipo: 'senza-spazio',
      titolo: `${formatoDurata(senzaSpazio)} ${singolare(senzaSpazio) ? 'non entra' : 'non entrano'} nella giornata`,
      testo: 'Tra lezioni, impegni e pasti oggi non c’è spazio per tutto lo studio previsto. Le ore restano nel conto: il piano le ridistribuisce nei giorni che restano.',
    });
  }

  return {
    oggi,
    giorno: giornoSettimana(oggi),
    titolo: dataLunga(oggi),
    frase: frase({
      lezioni: valide.filter((o) => o.tipo === 'lezione'),
      tirocini: valide.filter((o) => o.tipo === 'tirocinio'),
      studioMin: diOggi.filter((b) => b.tipo !== 'ripasso' && b.tipo !== 'prova' && b.tipo !== 'richiamo').reduce((s, b) => s + b.minuti, 0),
      ripassoMin: diOggi.filter((b) => b.tipo === 'ripasso').reduce((s, b) => s + b.minuti, 0),
      saltatiMin,
    }),
    impegni: valide.map((o) => ({ daMin: o.daMin, aMin: o.aMin, tipo: o.tipo })),
    lezioni: delGiorno.map((o) => ({ daMin: o.daMin, aMin: o.aMin, tipo: o.tipo, stato: o.stato ?? 'normale', previsto: Boolean(o.previsto), titolo: nomeLeggibile(o.titolo), luogo: luogo(o) })),
    avvisi,
  };
}
