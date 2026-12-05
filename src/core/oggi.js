// La giornata di oggi: dove cade lo studio tra le lezioni e cosa dire allo studente.
// Regola d'oro: i minuti richiesti sono sempre = minuti collocati + minuti dichiarati come senza spazio.
import { modalitaEsame } from './modalitaesame.js';
import { addDays, daysBetween } from './dates.js';
import { INIZIO_MIN, FINE_MIN, MINIMO_MIN, finestreStudio, giornataDi, opzioniDel } from './occupazioni.js';
import { singolare, formatoDurata, nomeLeggibile, dataLunga, giornoSettimana } from './testi.js';

export { INIZIO_MIN, FINE_MIN };

// Sessioni di studio e pause consigliate: dopo SESSIONE_MAX minuti di studio di fila l'app propone una pausa
// (corta, poi lunga ogni due sessioni). Se la giornata non ha spazio per tutto, le pause si accorciano fino a
// sparire: i minuti di studio non si perdono mai per far posto a una pausa.
export const SESSIONE_MAX = 90;
export const PAUSE_CONSIGLIATE = [[15, 30], [10, 15], [5, 5], [0, 0]]; // [corta, lunga], dalla più comoda alla più stretta

// Pause, pasti e uscite segnati dallo studente: non sono impegni da cui "inizia la sera".
const EVENTI_STUDENTE = new Set(['pausa', 'pasto', 'uscita']);

// Mette le attività (già in ordine di priorità) nelle finestre di studio, in sessioni di al massimo
// SESSIONE_MAX minuti separate da pause consigliate. Un'attività può essere divisa in più pezzi.
// Primo giro: pezzi di almeno MINIMO_MIN; secondo giro: anche ritagli, così se lo spazio totale basta
// nessun minuto resta fuori.
// Preferenza "sera": prima dopo l'ultimo impegno (lezioni, tirocini, impegni; non pasti e pause), poi i buchi
// precedenti dal più tardi, riempiti dalla fine. Preferenza "mattina": dal primo buco in avanti.
// Cambia solo l'ordine, mai le quantità.
export function collocaStudio({ occupazioni, attivita, opzioni = {}, minimoMin = MINIMO_MIN }) {
  let ultimo = null;
  for (const [corta, lunga] of PAUSE_CONSIGLIATE) {
    ultimo = colloca({ occupazioni, attivita, opzioni, minimoMin, corta, lunga });
    if (!ultimo.nonCollocati.length) return ultimo;
  }
  return ultimo;
}

// Sessioni intere: ogni attività di m minuti si divide in k = ⌈m / massimo⌉ sessioni (nessun taglio in più del
// necessario): le prime piene, le ultime due quasi uguali (mai una coda corta); ogni sessione si colloca intera nella prima
// finestra in cui entra. Una sessione che non entra intera in nessuna finestra si spezza come prima, così lo spazio
// totale si usa tutto e nessun minuto resta fuori. Mai pezzi fusi oltre il massimo.
export function paiDi(m, massimo) {
  const k = Math.max(1, Math.ceil(m / massimo));
  const interi = Math.max(0, k - 2); // le prime sessioni restano lunghe quanto il massimo
  const r = m - interi * massimo;     // il resto si divide in due (o resta uno solo) quasi uguali, mai una coda corta
  const meta = k === 1 ? r : Math.round(r / 2 / 5) * 5;
  const parti = [...Array(interi).fill(massimo), ...(k === 1 ? [r] : [meta, r - meta])];
  return parti.filter((x) => x > 0);
}

function colloca({ occupazioni, attivita, opzioni, minimoMin, corta, lunga }) {
  const g = giornataDi(opzioni);
  const massimo = g.sessioneMax ?? SESSIONE_MAX;
  const validi = occupazioni.filter((o) => o.stato !== 'annullata');
  const impegni = validi.filter((o) => !EVENTI_STUDENTE.has(o.tipo));
  const ultimaFine = impegni.length ? Math.max(...impegni.map((o) => o.aMin)) : -Infinity;
  const tutti = finestreStudio(occupazioni, { ...g, minimoMin });
  const sera = tutti.filter(([a]) => a >= ultimaFine);
  const prima = tutti.filter(([a]) => a < ultimaFine).reverse();
  const finestra = (a, b, dallaFine) => ({ inizio: a, fine: b, dallaFine, diFila: 0, sessioni: 0 });
  const ordine = g.preferenza === 'mattina'
    ? tutti.map(([a, b]) => finestra(a, b, false))
    : [...sera.map(([a, b]) => finestra(a, b, false)), ...prima.map(([a, b]) => finestra(a, b, true))];

  const pezzi = [];
  const pause = [];
  const nonCollocati = [];
  const pausaDi = (b) => ((b.sessioni + 1) % 2 === 0 ? lunga : corta);
  // unisce al pezzo vicino della stessa attività solo se il risultato resta entro il massimo
  const metti = (b, att, m, unisci = false) => {
    if (b.dallaFine) {
      const vicino = unisci && pezzi.find((x) => x.id === att.id && x.daMin === b.fine && x.aMin - x.daMin + m <= massimo);
      if (vicino) vicino.daMin -= m; else pezzi.push({ ...att, daMin: b.fine - m, aMin: b.fine });
      b.fine -= m;
    } else {
      const vicino = unisci && pezzi.find((x) => x.id === att.id && x.aMin === b.inizio && x.aMin - x.daMin + m <= massimo);
      if (vicino) vicino.aMin += m; else pezzi.push({ ...att, daMin: b.inizio, aMin: b.inizio + m });
      b.inizio += m;
    }
    b.diFila += m;
  };
  const pausa = (b, p) => {
    b.sessioni += 1;
    if (p > 0) {
      if (b.dallaFine) { pause.push({ daMin: b.fine - p, aMin: b.fine }); b.fine -= p; }
      else { pause.push({ daMin: b.inizio, aMin: b.inizio + p }); b.inizio += p; }
    }
    b.diFila = 0;
  };
  const interaIn = (att, s) => {
    for (const b of ordine) {
      const serve = b.diFila > 0 && b.diFila + s > massimo;
      const p = serve ? pausaDi(b) : 0;
      if (b.fine - b.inizio < s + p) continue;
      if (serve) pausa(b, p);
      metti(b, att, s);
      return true;
    }
    return false;
  };
  // come prima: riempimento a minuti (solo per ciò che non entra intero)
  const aPezzi = (att, residuo) => {
    for (const soglia of [minimoMin, 1]) {
      for (const b of ordine) {
        while (residuo > 0) {
          if (b.diFila >= massimo) {
            const p = (b.sessioni + 1) % 2 === 0 ? lunga : corta;
            if (b.fine - b.inizio <= p) { b.inizio = b.fine; break; }
            pausa(b, p);
          }
          const spazio = b.fine - b.inizio;
          if (spazio <= 0 || spazio < Math.min(soglia, residuo)) break;
          const m = Math.min(spazio, residuo, massimo - b.diFila);
          metti(b, att, m, true);
          residuo -= m;
        }
        if (residuo <= 0) break;
      }
    }
    return residuo;
  };
  for (const att of attivita) {
    let resto = 0;
    for (const s of paiDi(att.minuti, massimo)) if (!interaIn(att, s)) resto += aPezzi(att, s);
    if (resto > 0) nonCollocati.push({ id: att.id, minuti: resto });
  }
  pezzi.sort((x, y) => x.daMin - y.daMin);
  const tra = pause.filter((p) => pezzi.some((x) => x.aMin === p.daMin) && pezzi.some((x) => x.daMin === p.aMin)).sort((x, y) => x.daMin - y.daMin);
  return { pezzi, pause: tra, nonCollocati };
}

const PRIORITA = { recupero: 0, scelto: 0.5, ripasso: 1, prova: 2, studio: 3 };
const NOME_TIPO = { studio: 'Studio', ripasso: 'Ripasso', prova: 'Simulazione d’esame', scelto: 'Scelto da te' };
export const idBlocco = (b) => `${b.esameId}|${b.data}|${b.tipo}${b.daData ? `|${b.daData}` : ''}`;
// Le sessioni di un blocco si spuntano una per una: id "blocco#n" (n = ordine nella giornata), con i loro minuti.
export const idSessione = (bloccoId, n) => `${bloccoId}#${n}`;
// Minuti registrati su un blocco: spunta del blocco intero (o Focus) più quelle delle sue sessioni.
export function minutiFatti(fatti, bloccoId) {
  let tot = fatti[bloccoId]?.minuti ?? 0;
  for (const [id, f] of Object.entries(fatti)) if (id.startsWith(`${bloccoId}#`) && /^\d+$/.test(id.slice(bloccoId.length + 1))) tot += f?.minuti ?? 0;
  return tot;
}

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


// Chi inizia in ritardo (`perGiorno[oggi].ritardo = { da, a }`: la prima sessione prevista alle `da` è partita alle `a`):
// le sessioni non ancora iniziate slittano dello stesso ritardo, con le stesse durate, lo stesso ordine e le stesse pause.
// Lo slittamento vale solo se tutto resta nelle finestre libere, senza toccare il già fatto, e le quantità tornano esatte;
// altrimenti si rifà il piano con l'algoritmo di sempre da quell'ora in poi.
const ritardoValido = (r) => (r && Number.isFinite(r.da) && Number.isFinite(r.a) && r.a > r.da ? r : null);

function traslaPiano({ occupazioni, attivita, fisse, usati, opzioni, ritardo }) {
  const originale = collocaStudio({ occupazioni, attivita, opzioni });
  if (originale.nonCollocati.length) return null;
  const delta = ritardo.a - ritardo.da;
  const g = giornataDi(opzioni);
  const conta = new Map();
  const pezzi = [];
  for (const p of originale.pezzi) { // già in ordine di orario: l'indice k è il numero di sessione del suo blocco
    const k = conta.get(p.id) ?? 0;
    conta.set(p.id, k + 1);
    if (usati.get(p.id)?.has(k)) continue; // questa è già stata fatta: sta nei fatti, con il suo orario vero
    pezzi.push(p.daMin >= ritardo.da ? { ...p, daMin: p.daMin + delta, aMin: p.aMin + delta } : p);
  }
  // Il ritardo è misurato sul piano che lo studente vedeva: se il piano è cambiato dopo (check-in, pasto, spunta) e un pezzo
  // ancora da fare resterebbe prima dell'ora reale, non si trasla: si ricalcola da lì in poi con l'algoritmo di sempre.
  if (pezzi.some((p) => p.daMin < ritardo.a)) return null;
  const occ = [...occupazioni, ...fisse.map((x) => ({ daMin: x.daMin, aMin: x.aMin, tipo: 'impegno', margine: 0, viaggio: false }))];
  const finestre = finestreStudio(occ, { ...g, minimoMin: 1 });
  if (!pezzi.every((p) => finestre.some(([a, b]) => p.daMin >= a && p.aMin <= b))) return null;
  for (const a of attivita) { // le quantità devono tornare esatte, blocco per blocco
    const fatte = fisse.filter((x) => x.bloccoId === a.id).reduce((t, x) => t + (x.aMin - x.daMin), 0);
    const daFare = pezzi.filter((p) => p.id === a.id).reduce((t, p) => t + (p.aMin - p.daMin), 0);
    if (fatte + daFare !== a.minuti) return null;
  }
  // le pause restano solo tra due sessioni: una pausa prima dell'ora reale o staccata dalle sessioni non ha più senso
  const pause = originale.pause.map((q) => (q.daMin >= ritardo.da ? { daMin: q.daMin + delta, aMin: q.aMin + delta } : q))
    .filter((q) => pezzi.some((p) => p.aMin === q.daMin) && pezzi.some((p) => p.daMin >= q.aMin));
  return { pezzi, pause, nonCollocati: [] };
}

export function giornata({ oggi, occupazioni, pianificati, esami, rischi = [], opzioni = {}, fatti = {} }) {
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
  // Sessioni già fatte con il loro orario (segnato quando si spunta): restano dove sono. Si ricalcola solo il resto,
  // attorno a loro; le sessioni nuove non riusano i loro numeri.
  const fisse = [];
  const usati = new Map();
  for (const a of attivita) {
    for (const [id, f] of Object.entries(fatti)) {
      if (!id.startsWith(`${a.id}#`) || !/^\d+$/.test(id.slice(a.id.length + 1))) continue;
      const n = Number(id.slice(a.id.length + 1));
      if (Number.isFinite(f?.daMin) && Number.isFinite(f?.aMin) && f.aMin > f.daMin) usati.set(a.id, new Set([...(usati.get(a.id) ?? []), n]));
      if (Number.isFinite(f?.daMin) && Number.isFinite(f?.aMin) && f.aMin > f.daMin) fisse.push({ id, bloccoId: a.id, attivita: a, daMin: f.daMin, aMin: f.aMin });
    }
  }
  const restanti = attivita.map((a) => ({ ...a, minuti: Math.max(0, a.minuti - fisse.filter((x) => x.bloccoId === a.id).reduce((t, x) => t + (x.aMin - x.daMin), 0)) }));
  const ritardo = ritardoValido(opzioni.perGiorno?.[oggi]?.ritardo);
  const opzOggi = opzioniDel(oggi, opzioni);
  const traslato = ritardo ? traslaPiano({ occupazioni: valide, attivita, fisse, usati, opzioni: opzOggi, ritardo }) : null;
  const { pezzi, pause, nonCollocati } = traslato ?? collocaStudio({
    occupazioni: [...valide, ...fisse.map((x) => ({ daMin: x.daMin, aMin: x.aMin, tipo: 'impegno', margine: 0, viaggio: false }))],
    attivita: restanti, opzioni: ritardo ? { ...opzOggi, inizioMin: Math.max(opzOggi.inizioMin ?? 0, ritardo.a) } : opzOggi,
  });

  const numero = new Map();
  const inRitardo = new Set(rischi.map((r) => r.esameId));
  const finale = new Set(modalitaEsame(esami, oggi).map((e) => e.id).filter((id) => !inRitardo.has(id)));
  const daFare = pezzi.map((p) => {
    const e = esame.get(p.esameId);
    const inModalita = finale.has(p.esameId) && p.tipo === 'studio';
    let n = numero.get(p.id) ?? 0;
    while (usati.get(p.id)?.has(n)) n++;
    numero.set(p.id, n + 1);
    const id = idSessione(p.id, n);
    return {
      id, blocco: p.id, esameId: p.esameId, tipo: p.tipo, etichetta: inModalita ? 'Ripasso finale' : p.etichetta, modalitaEsame: inModalita, fatto: Boolean(p.fatto || fatti[id]),
      esame: nomeEsame(p.esameId), dataEsame: e?.data ?? null,
      daMin: p.daMin, aMin: p.aMin, minuti: p.aMin - p.daMin,
      dettaglio: [e?.data ? `Esame il ${dataLunga(e.data)}` : '', formatoDurata(p.aMin - p.daMin)].filter(Boolean).join(' · '),
    };
  });
  for (const x of fisse) {
    const e = esame.get(x.attivita.esameId);
    const inModalita = finale.has(x.attivita.esameId) && x.attivita.tipo === 'studio';
    daFare.push({
      id: x.id, blocco: x.bloccoId, esameId: x.attivita.esameId, tipo: x.attivita.tipo, etichetta: inModalita ? 'Ripasso finale' : x.attivita.etichetta, modalitaEsame: inModalita, fatto: true,
      esame: nomeEsame(x.attivita.esameId), dataEsame: e?.data ?? null, daMin: x.daMin, aMin: x.aMin, minuti: x.aMin - x.daMin,
      dettaglio: [e?.data ? `Esame il ${dataLunga(e.data)}` : '', formatoDurata(x.aMin - x.daMin)].filter(Boolean).join(' · '),
    });
  }
  daFare.sort((p, q) => p.daMin - q.daMin);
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
    lezioni: delGiorno.map((o) => ({ daMin: o.daMin, aMin: o.aMin, tipo: o.tipo, stato: o.stato ?? 'normale', previsto: Boolean(o.previsto), titolo: nomeLeggibile(o.titolo), luogo: luogo(o) })),
    daFare, pause, titoloDaFare, avvisi,
  };
}
