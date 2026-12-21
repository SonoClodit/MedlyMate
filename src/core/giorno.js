// Modifiche rapide di un giorno (schermata Oggi), funzioni pure condivise dalle due interfacce.
// perGiorno = { 'AAAA-MM-GG': { inizioMin, eventi: [{ id, tipo, daMin, aMin }], scelti: [{ esameId, minuti }] } }
import { addDays } from './dates.js';
import { validaEvento } from './occupazioni.js';
import { minutiFatti } from './oggi.js';

// Cambia il giorno `oggi` con fn(giorno) e tiene solo le modifiche delle ultime due settimane.
export function modificaGiorno(perGiorno = {}, oggi, fn) {
  const limite = addDays(oggi, -14);
  const tenuti = Object.fromEntries(Object.entries(perGiorno).filter(([d]) => d >= limite));
  return { ...tenuti, [oggi]: fn({ eventi: [], ...(tenuti[oggi] ?? {}) }) };
}

// Pausa, pasto o uscita: { giorno, errore }. Con errore il giorno resta com'era.
export function aggiungiEvento(giorno, evento, id) {
  const errore = validaEvento(evento);
  if (errore) return { giorno, errore };
  const eventi = [...(giorno.eventi ?? []), { ...evento, id }].sort((p, q) => p.daMin - q.daMin);
  return { giorno: { ...giorno, eventi }, errore: null };
}

export const togliEvento = (giorno, id) => ({ ...giorno, eventi: (giorno.eventi ?? []).filter((e) => e.id !== id) });

// "Oggi preferisco studiare…": i minuti di un blocco vanno a un altro esame (il piano lo gestisce con `scelti`).
export function aggiungiScelta(giorno, esameId, minuti) {
  if (!(minuti > 0)) return giorno;
  return { ...giorno, scelti: [...(giorno.scelti ?? []), { esameId, minuti }] };
}

export const togliScelta = (giorno, esameId) => ({ ...giorno, scelti: (giorno.scelti ?? []).filter((x) => x.esameId !== esameId) });

// "Ho studiato altro": il blocco conta come fatto, ma i minuti vanno all'esame studiato davvero.
export function contaPer(fatti, idBlocco, esameId, minuti, oggi) {
  if (!(minuti > 0)) return fatti;
  return { ...fatti, [idBlocco]: { esameId, minuti, data: fatti[idBlocco]?.data ?? oggi } };
}

// «Segna fatta» su una sessione di oggi (funzione pura, usata da Oggi).
//  - la stessa sessione già spuntata o un blocco già chiuso: annulla (un blocco spuntato per intero torna com'era);
//  - nessun minuto di Focus sul blocco: la sessione conta per intera, come prima;
//  - minuti di Focus già registrati: il blocco si chiude per oggi accreditando solo quelli reali, il resto va nei
//    recuperi (il blocco chiuso ha voce con minuti 0 e `chiuso`, i minuti reali restano quelli di Focus).
// Restituisce i fatti nuovi e i numeri per il messaggio: accreditati, recuperi, parziale.
export function segnaSessione({ fatti, sessione, daFare, oggi }) {
  const b = sessione.blocco;
  const senza = (chiave) => { const { [chiave]: _tolta, ...resto } = fatti; return resto; };
  if (fatti[sessione.id]) return { fatti: senza(sessione.id), parziale: false, accreditati: 0, recuperi: 0 };
  if (fatti[b]?.chiuso) return { fatti: senza(b), parziale: false, accreditati: 0, recuperi: 0 };
  if (fatti[b]) { // blocco spuntato per intero: si toglie la spunta e le altre sue sessioni restano fatte
    const intero = fatti[b];
    const resto = senza(b);
    for (const x of daFare.filter((y) => y.blocco === b && y.id !== sessione.id)) resto[x.id] = { esameId: intero.esameId, minuti: x.minuti, data: intero.data };
    return { fatti: resto, parziale: false, accreditati: 0, recuperi: 0 };
  }
  const reali = minutiFatti(fatti, b);
  if (reali > 0) {
    const totale = daFare.filter((x) => x.blocco === b).reduce((t, x) => t + x.minuti, 0);
    return { fatti: { ...fatti, [b]: { esameId: sessione.esameId, minuti: 0, data: oggi, chiuso: true } }, parziale: true, accreditati: reali, recuperi: Math.max(0, totale - reali) };
  }
  return {
    fatti: { ...fatti, [sessione.id]: { esameId: sessione.esameId, minuti: sessione.minuti, data: oggi, daMin: sessione.daMin, aMin: sessione.aMin } },
    parziale: false, accreditati: sessione.minuti, recuperi: 0,
  };
}

// "Hai già studiato per questo esame?": ore inserite a mano dallo studente. Una sola voce per esame, datata
// ieri, così conta come studio fatto prima di oggi e il piano ricalcola il resto. 0 ore la tolgono.
export const idGiaStudiato = (esameId) => `manuale|${esameId}`;
export const giaStudiato = (fatti, esameId) => fatti[idGiaStudiato(esameId)]?.minuti ?? 0;

export function impostaGiaStudiato(fatti, esameId, ore, oggi) {
  if (!Number.isFinite(ore)) return { fatti, errore: 'Scrivi un numero di ore' };
  if (ore < 0) return { fatti, errore: 'Le ore non possono essere negative' };
  if (!Number.isInteger(ore * 2)) return { fatti, errore: 'Indica le ore a passi di mezz’ora' };
  if (ore > 1000) return { fatti, errore: 'Al massimo 1000 ore' };
  const { [idGiaStudiato(esameId)]: _vecchia, ...resto } = fatti;
  if (ore === 0) return { fatti: resto, errore: null };
  return { fatti: { ...resto, [idGiaStudiato(esameId)]: { esameId, minuti: ore * 60, data: addDays(oggi, -1), manuale: true } }, errore: null };
}

// Check-in del mattino: quanta energia ha lo studente (1–5) e quante ore vuole studiare oggi. Le ore
// sostituiscono quelle abituali di oggi (minutiLiberi), l'energia sceglie la lunghezza delle sessioni
// (collocaStudio). Si può cambiare durante la giornata; il piano si ricalcola subito.
// Batteria: ogni livello ha una fascia di ore e un valore proposto. Scegliendo il livello le ore vanno al valore
// proposto; cambiando le ore fuori dalla fascia, la batteria passa al livello che le contiene.
const FASCE_ENERGIA = { 1: [0, 1.5], 2: [2, 3], 3: [3.5, 5], 4: [5.5, 7], 5: [7.5, 16] };
const ORE_ENERGIA = { 1: 1, 2: 2.5, 3: 4, 4: 6, 5: 8 };
const SESSIONE_ENERGIA = { 1: 45, 2: 45, 3: 60, 4: 120, 5: 240 }; // blocco massimo per energia: con poca energia blocchi più corti
export const sessioneDaEnergia = (energia) => SESSIONE_ENERGIA[energia] ?? 240;
export const intervalloEnergia = (energia) => FASCE_ENERGIA[energia];
export const oreDaEnergia = (energia) => ORE_ENERGIA[energia];
export const energiaDaOre = (ore) => Number(Object.keys(FASCE_ENERGIA).find((n) => ore <= FASCE_ENERGIA[n][1]) ?? 5);
export const serveCheckin = (perGiorno = {}, oggi) => !perGiorno[oggi]?.checkin;

export function impostaCheckin(giorno, { energia, ore }) {
  if (!Number.isInteger(energia) || energia < 1 || energia > 5) return { giorno, errore: 'Scegli quanta energia hai, da 1 a 5' };
  if (!Number.isFinite(ore) || ore < 0 || ore > 16) return { giorno, errore: 'Le ore vanno da 0 a 16' };
  if (!Number.isInteger(ore * 2)) return { giorno, errore: 'Indica le ore a passi di mezz’ora' };
  return { giorno: { ...giorno, checkin: { energia, ore } }, errore: null };
}

// Avvio in ritardo: se parte la prima sessione ancora da fare e sono passati almeno 5 minuti dall'orario previsto,
// il giorno ricorda `ritardo = { da, a }` e il piano trasla le sessioni non iniziate. Solo il primo ritardo del giorno.
export function registraRitardo(giorno, sessioniAperte, bloccoId, oraMin) {
  if (giorno.ritardo) return giorno;
  const prima = [...sessioniAperte].filter((s) => !s.fatto).sort((a, b) => a.daMin - b.daMin)[0];
  if (!prima || !bloccoId || prima.blocco !== bloccoId || oraMin - prima.daMin < 5) return giorno;
  return { ...giorno, ritardo: { da: prima.daMin, a: oraMin } };
}

// Primo avvio del Focus del giorno (qualunque blocco): registra `primoFocus = inizioMin` (l'inizio reale della sessione,
// non l'ora del render) e, se la prima sessione ancora da fare era prevista almeno 5 minuti prima, `ritardo = { da, a }`:
// il piano trasla le sessioni non iniziate (traslaPiano), minuti per blocco invariati. Un solo calcolo al giorno:
// se `primoFocus` esiste, o un Focus è già partito oggi (`giaAvviato`, anche da un altro dispositivo), non cambia nulla.
export function registraPrimoAvvio(giorno, sessioniAperte, inizioMin, { giaAvviato = false } = {}) {
  if (giorno.primoFocus != null || giaAvviato || !Number.isFinite(inizioMin)) return giorno;
  const nuovo = { ...giorno, primoFocus: inizioMin };
  if (giorno.ritardo) return nuovo;
  const prima = [...sessioniAperte].filter((s) => !s.fatto).sort((a, b) => a.daMin - b.daMin)[0];
  if (prima && inizioMin - prima.daMin >= 5) nuovo.ritardo = { da: prima.daMin, a: inizioMin };
  return nuovo;
}

// Studio autonomo (fuori da Focus): minuti registrati a mano su un esame. Riducono il carico residuo come ogni
// ora studiata, ma non danno MedlyPoints (`manuale`: i punti vengono solo dal tempo effettivo in Focus). I capitoli
// li segna lo studente (argomenti.js): dal tempo non si deduce mai che un capitolo sia finito.
const MAX_AUTONOMO_MIN = 12 * 60;
export const eAutonomo = (id, f) => Boolean(f?.autonomo) && id.includes('|autonomo|');
export function registraStudioAutonomo(fatti, { esameId, minuti, oggi, id }) {
  if (!esameId) return { fatti, errore: 'Scegli l’esame' };
  if (!Number.isInteger(minuti) || minuti <= 0) return { fatti, errore: 'Scrivi quanti minuti hai studiato' };
  if (minuti > MAX_AUTONOMO_MIN) return { fatti, errore: 'Al massimo 12 ore alla volta' };
  // Stessa operazione ripetuta (stesso id): non si aggiunge né si altera nulla.
  if (fatti[`${esameId}|autonomo|${id}`]) return { fatti, errore: null, gia: true };
  return { fatti: { ...fatti, [`${esameId}|autonomo|${id}`]: { esameId, minuti, data: oggi, manuale: true, autonomo: true } }, errore: null };
}
export function togliStudioAutonomo(fatti, id) {
  if (!eAutonomo(id, fatti[id])) return fatti;
  const { [id]: _via, ...resto } = fatti;
  return resto;
}

// Ad ogni avvio del Focus (non solo il primo del giorno): il piano di oggi riparte dall'ora reale d'avvio. Sostituisce
// il ritardo: le sessioni ancora da fare non partono prima, il pranzo e la cena previsti restano fuori (giornata()).
export function registraRipartenza(giorno, inizioMin) {
  if (!Number.isFinite(inizioMin)) return giorno;
  return { ...giorno, ripartenza: inizioMin };
}

// Estendere la giornata: solo dopo più giorni (nelle ultime 2 settimane) con un avvio di Focus oltre la fine abituale.
// La fine proposta è l'orario mediano degli avvii tardivi più mezz'ora, arrotondato a 30 minuti, mai oltre mezzanotte.
export const GIORNI_PER_SUGGERIMENTO = 5;
const FINESTRA_GIORNI = 14;
export function suggerisciFineGiornata({ avviiTardivi = {} } = {}, { oggi, fineAttuale }) {
  const limite = new Date(`${oggi}T00:00:00Z`);
  limite.setUTCDate(limite.getUTCDate() - FINESTRA_GIORNI);
  const da = limite.toISOString().slice(0, 10);
  const tardivi = Object.entries(avviiTardivi)
    .filter(([data, ora]) => data <= oggi && data > da && Number.isFinite(ora) && ora > fineAttuale)
    .map(([, ora]) => ora).sort((a, b) => a - b);
  if (tardivi.length < GIORNI_PER_SUGGERIMENTO) return null;
  const mediana = tardivi[Math.floor(tardivi.length / 2)];
  const fine = Math.min(24 * 60 - 1, Math.ceil((mediana + 30) / 30) * 30);
  return fine > fineAttuale ? { fine } : null;
}
