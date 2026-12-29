// Tutto ciò che serve al piano di oggi, dai dati dello studente.
// Quantità: fabbisogno = fatto prima di oggi + pianificato da oggi (+ mancante se non c'è tempo).
// Le ore saltate restano nel residuo (fabbisogno − fatto): il piano le ridistribuisce, non sono un debito da saldare.
import { cfuTeorici, fabbisognoMin, fabbisognoConPagineLette, fattorePagine, ORE_PER_CFU_PRATICO } from './carico.js';
import { stimaMpe } from './mpe/index.js';
import { costruisciPiano, SALTATI_ALLARME_MIN } from './piano.js';
export { SALTATI_ALLARME_MIN };
import { idBlocco, minutiFatti } from './oggi.js';
import { eRichiamo, storicoRichiami } from './richiamo.js';
import { fattoreDifficolta } from './preferenzeEsame.js';
import { SEP_MODULO, gruppiModuli, idGruppo, nomeGruppo, cfuGruppo, cfuPraticiGruppo, moduliDaId } from './moduli.js';

// Moduli dal piano di studi ufficiale, uniti dallo studente quando si fanno lo stesso giorno (src/core/moduli.js).
// Ogni gruppo diventa un esame a sé, con i suoi CFU: la somma è sempre quella dell'insegnamento.
export { SEP_MODULO, idModulo } from './moduli.js';

// la stima mostrata segue le pagine: stesse ore del piano, con accanto quelle senza
function stimaConPagine(stima, f) {
  if (f === 1) return stima;
  const ore = Object.fromEntries(Object.entries(stima.ore).map(([k, v]) => [k, v * f]));
  return { ...stima, ore, fattorePagine: f, oreSenzaPagine: stima.ore.consigliate };
}

// esame pesante: più ore, nel piano e nella stima mostrata (leggero cambia solo la precedenza, in distribuzione.js)
function conDifficolta(base, d) {
  const f = fattoreDifficolta(d);
  if (f === 1) return { ...base, difficolta: d ?? 'normale' };
  return { ...base, difficolta: d, orePerCfu: base.orePerCfu * f, stima: { ...base.stima, ore: Object.fromEntries(Object.entries(base.stima.ore).map(([k, v]) => [k, v * f])) } };
}

function conAppelli(grezzo, appelli, pagine, difficolta) {
  const base = conDifficolta(grezzo, difficolta[grezzo.id]);
  const mie = appelli[base.id] ?? {};
  const date = [...new Set(mie.appelli ?? [])].sort();
  const data = date.includes(mie.scelto) ? mie.scelto : null;
  const n = pagine[base.id] > 0 ? pagine[base.id] : 0;
  const e = { ...base, appelli: date, data, ...(n ? { pagine: n, stima: stimaConPagine(base.stima, fattorePagine(cfuTeorici(base.cfu, base.cfuPratici), n)) } : {}) };
  return { ...e, fabbisognoMin: fabbisognoMin(e) };
}

// appelli: { [id esame o gruppo]: { appelli: ['AAAA-MM-GG', …], scelto: 'AAAA-MM-GG' | null } }
// moduli: { [nome esame]: [[nome modulo, …], …] } (scelte non valide: moduli separati, vedi gruppiModuli)
// fattore: profilo personale del MPE (src/core/mpe/profilo.js), moltiplica tutte le ore dell'esame
// pagine: { [id esame o gruppo]: pagine di materiale }
export function esamiDelPiano({ piani, corso, anno, appelli = {}, moduli = {}, fattore = 1, pagine = {}, difficolta = {} }) {
  return piani
    .filter((e) => e.corso === corso && e.anno === anno)
    .flatMap((e) => {
      const gruppi = e.moduli?.length ? gruppiModuli(e, moduli[e.nome], appelli) : null;
      // ore dal Maximum Preparation Engine (src/core/mpe): stesse ore per CFU per tutti i gruppi dell'insegnamento
      const stima = (cfu, cfuPratici) => stimaMpe({ corso, anno, nome: e.nome, cfu, cfuPratici }, { fattore });
      if (!gruppi || gruppi.length === 1) {
        const st = stima(e.cfu, cfuPraticiGruppo(e));
        return [conAppelli({ id: e.nome, nome: e.nome, cfu: e.cfu, cfuPratici: cfuPraticiGruppo(e), tipo: e.tipo, orePerCfu: st.orePerCfu, fattore, stima: st, gruppo: null }, appelli, pagine, difficolta)];
      }
      return gruppi.map((g) => {
        const st = stima(cfuGruppo(e, g), cfuPraticiGruppo(e, g));
        return conAppelli({ id: idGruppo(e, g), nome: nomeGruppo(e, g), cfu: cfuGruppo(e, g), cfuPratici: cfuPraticiGruppo(e, g), tipo: e.tipo, orePerCfu: st.orePerCfu, fattore, stima: st, gruppo: e.nome, moduli: g,
          cfuModuli: Object.fromEntries(e.moduli.filter((m) => g.includes(m.nome)).map((m) => [m.nome, m.cfu])) }, appelli, pagine, difficolta);
      });
    });
}


// Le ore già fatte sono registrate con l'esame com'era quando sono state spuntate. Se poi i moduli sono stati
// uniti o separati, vanno ai gruppi che contengono quei moduli (o a tutto l'insegnamento), per CFU.
// Il totale non cambia mai.
export function ripartisciFatti(somme, esami) {
  const ids = new Set(esami.map((e) => e.id));
  const out = {};
  const aggiungi = (id, m) => { out[id] = (out[id] ?? 0) + m; };
  for (const [id, minuti] of Object.entries(somme)) {
    if (ids.has(id)) { aggiungi(id, minuti); continue; }
    const gruppo = id.includes(SEP_MODULO) ? id.split(SEP_MODULO)[0] : id;
    if (ids.has(gruppo)) { aggiungi(gruppo, minuti); continue; }
    const tutte = esami.filter((e) => e.gruppo === gruppo);
    if (!tutte.length) { aggiungi(id, minuti); continue; } // esame di un altro corso o anno: resta com'è
    const nomi = moduliDaId(id);
    const toccate = nomi ? tutte.filter((e) => e.moduli?.some((n) => nomi.includes(n))) : [];
    const parti = toccate.length ? toccate : tutte;
    // peso = CFU dei moduli in comune (tutto il gruppo se l'id era dell'insegnamento intero o sconosciuto)
    const peso = (e) => (toccate.length ? cfuDi(e, nomi) : e.cfu);
    const tot = parti.reduce((t, e) => t + peso(e), 0);
    let dato = 0;
    parti.forEach((e, i) => {
      const quota = i === parti.length - 1 ? minuti - dato : Math.floor((minuti * peso(e)) / tot);
      dato += quota;
      aggiungi(e.id, quota);
    });
  }
  return out;
}

// CFU dei moduli di un gruppo che compaiono anche in `nomi`
function cfuDi(e, nomi) {
  const comuni = e.moduli.filter((n) => nomi.includes(n));
  return comuni.reduce((t, n) => t + (e.cfuModuli?.[n] ?? 0), 0);
}

// fatti: { [id blocco]: { esameId, minuti, data } } con data = giorno in cui è stato spuntato
export function fattiPrimaDi(fatti, oggi) {
  const somme = {};
  for (const [id, f] of Object.entries(fatti)) {
    if (eRichiamo(id, f)) continue; // il richiamo è fuori dalle ore dell'esame
    if (f.data >= oggi) continue; // lo studio di oggi, anche fuori da Focus, non cambia la quota di oggi
    somme[f.esameId] = (somme[f.esameId] ?? 0) + f.minuti;
  }
  return somme;
}

// Ultimo giorno di studio di ogni esame, fino a ieri. esami (facoltativo): lo studio registrato con i moduli
// raggruppati in un altro modo vale per i gruppi di oggi dello stesso insegnamento.
export function ultimoStudioPrimaDi(fatti, oggi, esami = []) {
  const out = {};
  for (const [id, f] of Object.entries(fatti)) {
    if (!(f?.minuti > 0) || f.data >= oggi || eRichiamo(id, f)) continue;
    for (const x of Object.keys(ripartisciFatti({ [f.esameId]: f.minuti }, esami))) if (!out[x] || f.data > out[x]) out[x] = f.data;
  }
  return out;
}

// pianoPrecedente: { data, blocchi } salvato l'ultimo giorno in cui l'app è stata aperta
export function recuperiDa({ pianoPrecedente, fatti, oggi }) {
  if (!pianoPrecedente || pianoPrecedente.data >= oggi) return [];
  // di un blocco fatto in parte (alcune sessioni) si recupera solo quello che manca; un blocco spuntato per intero
  // non si recupera, un blocco chiuso per oggi con minuti reali sì (vedi segnaSessione in giorno.js)
  // i minuti aggiunti per arrivare al minimo (arrotondatoMin) non erano ore necessarie: non sono ore saltate
  return pianoPrecedente.blocchi
    .filter((b) => !fatti[idBlocco(b)] || fatti[idBlocco(b)].chiuso)
    .map((b) => ({ esameId: b.esameId, minuti: b.minuti - (b.arrotondatoMin ?? 0) - minutiFatti(fatti, idBlocco(b)), daData: b.daData ?? b.data }))
    .filter((r) => r.minuti > 0);
}

// superati: nomi degli insegnamenti superati (src/core/superati.js): escono dal piano con tutti i loro moduli
export function costruisciStato({ oggi, piani, corso, anno, appelli, moduli = {}, liberi, fatti = {}, pianoPrecedente = null, scelti = [], superati = [], fattore = 1, pagine = {}, pagineLette = {}, difficolta = {}, priorita = null }) {
  const via = new Set(superati);
  const tutti = esamiDelPiano({ piani, corso, anno, appelli, moduli, fattore, pagine, difficolta });
  const fuori = (e) => via.has(e.gruppo ?? e.id) || via.has(e.id);
  const inPiano = tutti.filter((e) => !fuori(e));
  // gli esami superati escono dal piano ma tengono lo studio fatto: i premi guadagnati (timbri, sigillo) restano
  const tolti = tutti.filter(fuori);
  const fattiTolti = tolti.length ? ripartisciFatti(fattiPrimaDi(fatti, oggi), tolti) : {};
  const conStudioOggi = new Set(Object.values(fatti).filter((f) => f?.data === oggi && f.minuti > 0).map((f) => f.esameId));
  const superatiStudiati = tolti.map((e) => ({ ...e, fattiMin: fattiTolti[e.id] ?? 0 })).filter((e) => e.fattiMin > 0 || conStudioOggi.has(e.id));
  const fattiMin = ripartisciFatti(fattiPrimaDi(fatti, oggi), inPiano);
  // pagine lette (solo fino a ieri, come le ore fatte): meno pagine rimaste, meno ore
  const esami = inPiano.map((e) => {
    const lette = pagineLette[e.id] ?? 0;
    if (!e.pagine || !lette) return e;
    const praticaMin = Math.round(Math.min(e.cfu, e.cfuPratici) * ORE_PER_CFU_PRATICO * 60 * (e.fattore ?? 1) * fattorePagine(cfuTeorici(e.cfu, e.cfuPratici), e.pagine));
    return { ...e, fabbisognoMin: fabbisognoConPagineLette({ fabbisognoMin: e.fabbisognoMin, praticaMin, pagine: e.pagine, lette, fattiMin: fattiMin[e.id] ?? 0 }) };
  });
  const conData = esami.filter((e) => e.data).map((e) => (e.id === priorita ? { ...e, prioritario: true } : e));
  // solo lo studio saltato conta: ripasso e prova non sono ore di studio da recuperare
  const daStudio = pianoPrecedente && { ...pianoPrecedente, blocchi: pianoPrecedente.blocchi.filter((b) => b.tipo !== 'ripasso' && b.tipo !== 'prova' && b.tipo !== 'richiamo') };
  const recuperi = recuperiDa({ pianoPrecedente: daStudio, fatti, oggi }).filter((r) => !via.has(r.esameId) && esami.some((e) => e.id === r.esameId));
  const piano = costruisciPiano({ esami: conData, oggi, liberi, fattiMin, scelti, richiami: storicoRichiami(fatti, oggi), ultimoStudio: ultimoStudioPrimaDi(fatti, oggi, conData) });
  const saltatiMin = recuperi.reduce((t, r) => t + r.minuti, 0);
  return { esami, conData, fattiMin, recuperi, saltatiMin, piano, superatiStudiati };
}

// Ore saltate (dal giorno prima) oltre la soglia: lo studente va avvisato di prestare attenzione allo studio.
export const saltatiEccessivi = (recuperi) => recuperi.reduce((t, r) => t + r.minuti, 0) >= SALTATI_ALLARME_MIN;

// Salvataggio del piano del giorno. Si tiene anche quello del giorno prima: alla seconda apertura
// di oggi il salvato è già di oggi, ma i recuperi vanno calcolati ancora su ieri.
export function pianoPrecedente(salvato, oggi) {
  if (!salvato) return null;
  if (salvato.data < oggi) return { data: salvato.data, chiave: salvato.chiave, blocchi: salvato.blocchi };
  return salvato.ieri ?? null;
}

export const daSalvare = ({ oggi, chiave, blocchi, precedente }) => ({ data: oggi, chiave, blocchi, ieri: precedente });

// Esami che una scelta del giorno mette a rischio (o di più): confronta il piano senza e con la scelta.
export function nuoviRischi(pianoPrima, pianoDopo) {
  const prima = new Map(pianoPrima.rischi.map((r) => [r.esameId, r.mancantiMin]));
  return pianoDopo.rischi
    .map((r) => ({ esameId: r.esameId, mancantiMin: r.mancantiMin - (prima.get(r.esameId) ?? 0) }))
    .filter((r) => r.mancantiMin > 0);
}
