// Notifiche programmate: l'app calcola quelle dei prossimi giorni sul dispositivo e le carica nel database
// (supabase/notifiche.sql); il server le manda quando arriva l'ora. Funzioni pure, orari locali 'AAAA-MM-GGTHH:MM'.
//
// - mattino: all'inizio della giornata di studio, "Buongiorno" con le ore abituali e il check-in dell'energia;
//   solo nei giorni con ore di studio e se c'è un appello scelto davanti (c'è un piano da seguire).
// - ripasso: quando iniziano i giorni di ripasso dell'esame (per CFU, ripasso.js), al posto del buongiorno.
// - esame: il giorno dell'appello, "In bocca al lupo", al posto del buongiorno.
// - esito: dall'appello passato senza esito segnato, il giorno dopo, dopo una settimana, 2 settimane, 1, 2 e 3 mesi.
import { addDays, weekdayOf, daysBetween } from './dates.js';
import { GIORNATA_BASE } from './occupazioni.js';
import { giorniRipasso } from './ripasso.js';
import { esitoDi } from './esiti.js';
import { superatiDi } from './superati.js';
import { formatoDurata, dataLunga } from './testi.js';

export const RICHIAMI_ESITO = [1, 7, 14, 30, 60, 90];
export const ORA_ESITO = '19:00';
export const ORA_ESAME = '07:30';

const hhmm = (min) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;

// appelli: gli appelli di questo corso e anno ({ id esame: { appelli, scelto } }); nomeDi(id) per i testi
// pianificati: i blocchi del piano (calcolaGiornata), per dire quante ore almeno quel giorno
export function programmaNotifiche({ imp = {}, appelli = {}, chiave, nomeDi = (x) => x, oggi, adesso, giorni = 14, esami = [], pianificati = [] }) {
  const out = [];
  const aggiungi = (n) => { if (n.quando > adesso) out.push(n); };
  const superati = new Set(superatiDi(imp, chiave));
  const scelti = Object.entries(appelli)
    .filter(([id, a]) => a?.scelto && !superati.has(id))
    .map(([id, a]) => ({ id, data: a.scelto, nome: nomeDi(id) }));
  const inizioDi = (d) => imp.perGiorno?.[d]?.inizioMin ?? imp.giornata?.inizioMin ?? GIORNATA_BASE.inizioMin;
  const fine = addDays(oggi, giorni);

  // giorni speciali: esame e inizio del ripasso prendono il posto del buongiorno
  const speciali = new Set();
  for (const e of scelti) {
    if (e.data >= oggi && e.data < fine) {
      speciali.add(e.data);
      aggiungi({ chiave: `esame|${e.data}|${e.id}`, tipo: 'esame', quando: `${e.data}T${ORA_ESAME}`,
        titolo: `In bocca al lupo per ${e.nome}!`, testo: 'Oggi è il giorno dell’appello. Respira, ripassa con calma e fidati di quello che sai.', url: '/#oggi' });
    }
    const cfu = esami.find((x) => x.id === e.id);
    const durata = giorniRipasso(cfu?.cfu, cfu?.cfuPratici);
    const r = addDays(e.data, -durata);
    if (r >= oggi && r < fine && !speciali.has(r)) {
      speciali.add(r);
      aggiungi({ chiave: `ripasso|${r}|${e.id}`, tipo: 'ripasso', quando: `${r}T${hhmm(inizioDi(r))}`,
        titolo: `Da oggi ripasso finale di ${e.nome}`, testo: `${durata === 1 ? 'Manca 1 giorno' : `Mancano ${durata} giorni`} all’appello del ${dataLunga(e.data)}. Apri il piano di oggi.`, url: '/?azione=checkin' });
    }
  }

  for (let d = oggi; d < fine; d = addDays(d, 1)) {
    if (speciali.has(d)) continue;
    const ore = Number(imp.oreStudio?.[weekdayOf(d)] ?? 0);
    if (ore <= 0 || !scelti.some((e) => e.data >= d)) continue;
    if (imp.perGiorno?.[d]?.checkin) continue; // check-in già fatto: la giornata è partita
    const quota = pianificati.filter((b) => b.data === d && b.tipo !== 'richiamo').reduce((t, b) => t + b.minuti, 0);
    aggiungi({ chiave: `mattino|${d}`, tipo: 'mattino', quando: `${d}T${hhmm(inizioDi(d))}`,
      titolo: `Buongiorno: oggi ${quota ? `almeno ${formatoDurata(quota)}` : `circa ${formatoDurata(ore * 60)}`} di studio`, testo: `${quota ? `Oggi almeno ${formatoDurata(quota)}.` : `Oggi circa ${formatoDurata(ore * 60)} di studio.`} Apri il piano di oggi.`, url: '/?azione=checkin' });
  }

  // Il tono cambia con i richiami: all'inizio una domanda, poi un promemoria breve, alla fine l'uscita onesta
// ("non sono andato") per chi non vuole più ricevere il richiamo.
const testoEsito = (i, data) => [
  `Segna l’esito dell’appello del ${dataLunga(data)}: il piano si aggiorna e il voto resta solo tuo.`,
  'Ti serve un minuto: il piano riparte dall’esito vero e il voto resta solo tuo.',
  'Manca ancora l’esito: con quello il piano sa cosa studiare dopo.',
  'Segnalo quando vuoi, anche senza voto: il piano ne ha bisogno.',
  'Se non l’hai più in programma, segna “non sono andato” e non ti ricordo più.',
  'Ultimo promemoria: segna l’esito o “non sono andato” e la cosa è chiusa.',
][i] ?? '';

// esiti da segnare: anche oltre la finestra dei giorni, finché ci sono richiami davanti
  for (const e of scelti) {
    if (e.data > oggi || esitoDi(imp, chiave, e.id, e.data)) continue;
    RICHIAMI_ESITO.forEach((n, i) => {
      const d = addDays(e.data, n);
      if (daysBetween(oggi, d) < 0) return;
      aggiungi({ chiave: `esito|${e.data}|${e.id}|${n}`, tipo: 'esito', quando: `${d}T${ORA_ESITO}`,
        titolo: i === 0 ? `Com’è andato ${e.nome}?` : `${e.nome}: segna com’è andata`, testo: testoEsito(i, e.data), url: '/?azione=esiti' });
    });
  }

  return out.sort((a, b) => a.quando.localeCompare(b.quando) || a.chiave.localeCompare(b.chiave));
}
