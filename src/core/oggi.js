// La giornata di oggi: dove cade lo studio tra le lezioni e cosa dire allo studente.
// Regola d'oro: i minuti richiesti sono sempre = minuti collocati + minuti dichiarati come senza spazio.
import { modalitaEsame } from './modalitaesame.js';
import { addDays, daysBetween } from './dates.js';
import { INIZIO_MIN, FINE_MIN, MINIMO_MIN, finestreStudio, giornataDi, opzioniDel } from './occupazioni.js';
import { singolare, formatoDurata, nomeLeggibile, dataLunga, giornoSettimana } from './testi.js';
import { SALTATI_ALLARME_MIN } from './piano.js';

export { INIZIO_MIN, FINE_MIN };

// Blocchi di studio continui: nessuna pausa programmata. Le pause le decide lo studente in Focus, che conta
// solo il tempo netto. Lo studio lungo sta in un blocco solo (fino a 4 ore); il ripasso sta tra 45 e 90 minuti
// (30–45 la sera, dalle 18) e alterna gli esami nella stessa mezza giornata.
export const BLOCCO_MAX = 240;
// Avvio di Focus: lo studio può andare oltre la fine della giornata abituale, fino a mezzanotte (la giornata si può estendere).
const FINE_STUDIO_AVVIO = 24 * 60 - 1;
export const RIPASSO_MAX = 90;
export const RIPASSO_SERA_MAX = 45;
const SERA_MIN = 18 * 60;

// Pause, pasti e uscite segnati dallo studente: non sono impegni da cui "inizia la sera".
const EVENTI_STUDENTE = new Set(['pausa', 'pasto', 'uscita']);

// Mette le attività (già in ordine di priorità) nelle finestre di studio. Prima ogni pezzo intero nella prima
// finestra dove entra; poi il resto si riempie nei buchi, senza mai lasciare un pezzo sotto MINIMO_MIN.
// Pezzi dello stesso esame attaccati in una finestra diventano un solo blocco, entro il tetto del blocco.
// Preferenza "sera": prima dopo l'ultimo impegno (lezioni, tirocini, impegni; non pasti e pause), poi i buchi
// precedenti dal più tardi, riempiti dalla fine. Preferenza "mattina": dal primo buco in avanti.
// Cambia solo l'ordine, mai le quantità: quello che non entra è dichiarato in nonCollocati.
export function collocaStudio({ occupazioni, attivita, opzioni = {}, minimoMin = MINIMO_MIN }) {
  return colloca({ occupazioni, attivita, opzioni, minimoMin });
}

// Ogni attività di m minuti si divide in k = ⌈m / massimo⌉ pezzi (nessun taglio in più del necessario): le prime
// piene, le ultime due quasi uguali (mai una coda corta).
export function paiDi(m, massimo) {
  const k = Math.max(1, Math.ceil(m / massimo));
  const interi = Math.max(0, k - 2);
  const r = m - interi * massimo;
  const meta = k === 1 ? r : Math.round(r / 2 / 5) * 5;
  const parti = [...Array(interi).fill(massimo), ...(k === 1 ? [r] : [meta, r - meta])];
  return parti.filter((x) => x > 0);
}

// Ordine dei pezzi da collocare: come le attività; i ripassi di esami diversi uno dopo l’altro, mai alternati.
function codaPezzi(attivita) {
  const coda = [];
  const ripassi = attivita.filter((a) => a.tipo === 'ripasso').map((a) => ({ att: a, parti: paiDi(a.minuti, RIPASSO_MAX) }));
  let ripassiMessi = false;
  for (const a of attivita) {
    if (a.tipo === 'ripasso') {
      if (ripassiMessi) continue;
      ripassiMessi = true;
      for (const r of ripassi) for (const m of r.parti) coda.push({ att: r.att, m }); // ogni esame di seguito: non si spezza
    } else {
      for (const m of paiDi(a.minuti, BLOCCO_MAX)) coda.push({ att: a, m });
    }
  }
  return coda;
}

function colloca({ occupazioni, attivita, opzioni, minimoMin }) {
  const g = giornataDi(opzioni);
  const validi = occupazioni.filter((o) => o.stato !== 'annullata');
  const impegni = validi.filter((o) => !EVENTI_STUDENTE.has(o.tipo));
  const ultimaFine = impegni.length ? Math.max(...impegni.map((o) => o.aMin)) : -Infinity;
  const tutti = finestreStudio(occupazioni, { ...g, minimoMin });
  const sera = tutti.filter(([a]) => a >= ultimaFine);
  const prima = tutti.filter(([a]) => a < ultimaFine).reverse();
  const finestra = (a, b, dallaFine) => ({ inizio: a, fine: b, da0: a, dallaFine });
  const ordine = g.preferenza === 'mattina' || opzioni.daAdesso
    ? tutti.map(([a, b]) => finestra(a, b, false))
    : [...sera.map(([a, b]) => finestra(a, b, false)), ...prima.map(([a, b]) => finestra(a, b, true))];

  const pezzi = [];
  const nonCollocati = [];
  // tetto di un blocco in questa finestra: studio fino a 4 ore; ripasso 45–90 minuti, 45 la sera
  const tetto = (att, b) => {
    const base = att.tipo !== 'ripasso' ? BLOCCO_MAX : (b.da0 >= SERA_MIN ? RIPASSO_SERA_MAX : RIPASSO_MAX);
    return Math.min(base, g.sessioneMax ?? base);
  };
  // pezzo della stessa attività che tocca il cursore della finestra (null se nessuno)
  const attaccato = (b, att) => {
    const cur = b.dallaFine ? b.fine : b.inizio;
    return pezzi.find((p) => p.id === att.id && (b.dallaFine ? p.daMin === cur : p.aMin === cur)) ?? null;
  };
  const lunghezzaAttaccata = (b, att) => { const x = attaccato(b, att); return x ? x.aMin - x.daMin : 0; };
  // quanto può ancora crescere il blocco che parte dal cursore: si allunga il blocco attaccato finché sta nel tetto,
  // altrimenti parte un blocco nuovo (sempre entro il tetto)
  const capienza = (b, att) => {
    const L = lunghezzaAttaccata(b, att);
    return L > 0 && L < tetto(att, b) ? tetto(att, b) - L : tetto(att, b);
  };
  const puo = (b, att, m) => b.fine - b.inizio >= m && m <= capienza(b, att);
  const metti = (b, att, m) => {
    const cur = b.dallaFine ? b.fine : b.inizio;
    const x = attaccato(b, att);
    if (x && x.aMin - x.daMin + m <= tetto(att, b)) { if (b.dallaFine) x.daMin -= m; else x.aMin += m; }
    else pezzi.push(b.dallaFine ? { ...att, daMin: cur - m, aMin: cur } : { ...att, daMin: cur, aMin: cur + m });
    if (b.dallaFine) b.fine -= m; else b.inizio += m;
  };
  // riempimento nei buchi, a pezzi; mai un resto sotto MINIMO_MIN: il pezzo si accorcia, o si allunga di poco
  const riempi = (b, att, residuo) => {
    let r = residuo;
    while (r > 0) {
      const spazio = b.fine - b.inizio;
      const cap = capienza(b, att);
      let m = Math.min(spazio, r, cap);
      if (r - m > 0 && r - m < minimoMin) {
        if (r - minimoMin >= minimoMin && r - minimoMin <= Math.min(spazio, cap)) m = r - minimoMin;
        else if (r <= spazio && r <= cap + minimoMin - 1) m = r;
        else break;
      }
      // un pezzo sotto minimo non apre un blocco nuovo: può solo allungare quello dello stesso esame che lo precede
      if (m < minimoMin && !(attaccato(b, att) && lunghezzaAttaccata(b, att) + m <= tetto(att, b))) break;
      if (m <= 0) break;
      metti(b, att, m);
      r -= m;
    }
    return r;
  };

  const residui = new Map(attivita.map((a) => [a.id, 0]));
  // daAdesso (avvio di Focus): si riempie dalla prima finestra in ordine di orario, senza saltare a quella più grande
  for (const { att, m } of codaPezzi(attivita)) {
    const b = opzioni.daAdesso ? null : ordine.find((w) => puo(w, att, m));
    if (b) metti(b, att, m); else residui.set(att.id, residui.get(att.id) + m);
  }
  for (const att of attivita) {
    let r = residui.get(att.id);
    for (const b of ordine) { r = riempi(b, att, r); if (r <= 0) break; }
    if (r > 0) nonCollocati.push({ id: att.id, minuti: r });
  }
  pezzi.sort((x, y) => x.daMin - y.daMin);
  return { pezzi, nonCollocati };
}

const PRIORITA = { recupero: 0, scelto: 0.5, ripasso: 1, prova: 2, studio: 3 };
const NOME_TIPO = { studio: 'Studio', ripasso: 'Ripasso dell’esame', prova: 'Simulazione d’esame', scelto: 'Scelto da te' };
export const idBlocco = (b) => `${b.esameId}|${b.data}|${b.tipo}${b.daData ? `|${b.daData}` : ''}`;
// Le sessioni di un blocco si spuntano una per una: id "blocco#n" (n = ordine nella giornata), con i loro minuti.
export const idSessione = (bloccoId, n) => `${bloccoId}#${n}`;
// Minuti registrati su un blocco: voce del blocco, sue sessioni spuntate e minuti di Focus legati al blocco.
// Minuti previsti della giornata, contando per i blocchi chiusi solo quelli accreditati.
export function pianificatoMin(daFare) {
  return daFare.reduce((t, a) => t + (a.registratiMin ?? a.minuti), 0);
}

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
    testo: 'Il piano le ridistribuisce nei giorni che restano, ma ogni giorno saltato aumenta il carico dei giorni dopo. Prova a tenere le sessioni di oggi.',
  };
}

const luogo = (o) => [o.docente ? nomeLeggibileParole(o.docente) : '', (o.aula ?? '').replace(/\s*\[([^\]]*)\]/, ', $1')].filter(Boolean).join(' · ');
const nomeLeggibileParole = (s) => s.toLowerCase().replace(/(^|\s)(\S)/g, (_, sp, c) => sp + c.toUpperCase());


// Chi inizia in ritardo (`perGiorno[oggi].ritardo = { da, a }`: la prima sessione prevista alle `da` è partita alle `a`):
// le sessioni non ancora iniziate slittano dello stesso ritardo, con le stesse durate e lo stesso ordine.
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
  return { pezzi, nonCollocati: [] };
}

export function giornata({ oggi, occupazioni, pianificati, esami, rischi = [], opzioni = {}, fatti = {}, ripassiPrecedenti = [], saltatiMin = 0 }) {
  const esame = new Map(esami.map((e) => [e.id, e]));
  const nomeEsame = (id) => nomeLeggibile(esame.get(id)?.nome ?? id);
  const delGiorno = occupazioni.filter((o) => o.data === oggi).sort((a, b) => a.daMin - b.daMin);
  const valide = delGiorno.filter((o) => o.stato !== 'annullata');

  // il piano di oggi: nessun recupero, le ore saltate sono già ridistribuite nei blocchi di oggi
  const diOggi = pianificati.filter((b) => b.data === oggi).sort((a, b) => PRIORITA[a.tipo] - PRIORITA[b.tipo]);

  const attivita = diOggi.map((b) => ({ id: idBlocco(b), esameId: b.esameId, tipo: b.tipo, minuti: b.minuti, fatto: b.fatto, etichetta: NOME_TIPO[b.tipo] }));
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
  // ripartenza (ogni avvio di Focus): il piano riparte dall'ora reale, pranzo e cena restano fuori. Ha la precedenza sul
  // ritardo del primo avvio, che resta per i dati già salvati.
  const ripartenza = Number.isFinite(opzioni.perGiorno?.[oggi]?.ripartenza) ? opzioni.perGiorno[oggi].ripartenza : null;
  const ritardo = ripartenza == null ? ritardoValido(opzioni.perGiorno?.[oggi]?.ritardo) : null;
  const opzOggi = opzioniDel(oggi, opzioni);
  const traslato = ritardo ? traslaPiano({ occupazioni: valide, attivita, fisse, usati, opzioni: opzOggi, ritardo }) : null;
  const partenza = ripartenza ?? ritardo?.a ?? null;
  const { pezzi, nonCollocati } = traslato ?? collocaStudio({
    occupazioni: [...valide, ...fisse.map((x) => ({ daMin: x.daMin, aMin: x.aMin, tipo: 'impegno', margine: 0, viaggio: false }))],
    attivita: restanti, opzioni: partenza != null ? { ...opzOggi, inizioMin: ripartenza ?? Math.max(opzOggi.inizioMin ?? 0, partenza), fineMin: ripartenza != null ? Math.max(opzOggi.fineMin ?? 0, FINE_STUDIO_AVVIO) : opzOggi.fineMin, daAdesso: ripartenza != null } : opzOggi,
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
      id, blocco: p.id, esameId: p.esameId, tipo: p.tipo, etichetta: inModalita ? 'Ripasso finale' : p.etichetta, modalitaEsame: inModalita, fatto: Boolean(p.fatto || fatti[id] || fatti[p.id]?.chiuso), // un blocco chiuso per oggi chiude tutte le sue sessioni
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
  // Blocco chiuso per oggi con minuti reali (chiusura parziale): i minuti reali si ripartono nelle sue sessioni
  // in ordine di orario, così ogni riga mostra quanto è stato accreditato. Gli altri blocchi non cambiano.
  const reali = new Map(daFare.filter((x) => fatti[x.blocco]?.chiuso).map((x) => [x.blocco, minutiFatti(fatti, x.blocco)]));
  for (const x of [...daFare].sort((p, q) => p.daMin - q.daMin)) {
    if (!reali.has(x.blocco)) continue;
    const quota = Math.min(x.minuti, reali.get(x.blocco));
    reali.set(x.blocco, reali.get(x.blocco) - quota);
    x.registratiMin = quota;
  }
  daFare.sort((p, q) => p.daMin - q.daMin);
  const daFareAperti = daFare.filter((a) => !a.fatto);
  const titoloDaFare = daFareAperti.length && daFareAperti.every((a) => a.daMin >= 17 * 60) ? 'Da fare stasera' : 'Da fare oggi';

  const avvisi = [];
  const saltati = avvisoSaltati(saltatiMin);
  if (saltati) avvisi.push(saltati);
  for (const r of rischi) {
    const e = esame.get(r.esameId);
    avvisi.push({
      tipo: 'ritardo',
      titolo: `${nomeEsame(r.esameId)} è in ritardo`,
      testo: `Al ${dataLunga(e.data)} mancano ${formatoDurata(r.mancantiMin)} anche usando tutto il tempo libero. Aumenta le ore di studio in Profilo o valuta un appello successivo.`,
    });
  }
  // Primo giorno del ripasso di un esame (non c'era ieri): lo studente ne viene avvisato una sola volta
  const ieri = new Set(ripassiPrecedenti);
  const conRipasso = [...new Set(pianificati.filter((b) => b.data === oggi && b.tipo === 'ripasso').map((b) => b.esameId))].filter((id) => !ieri.has(id));
  for (const id of conRipasso) {
    avvisi.push({
      tipo: 'ripasso',
      titolo: `Adesso è il momento del ripasso di ${nomeEsame(id)}`,
      testo: 'Hai completato le ore di studio previste. Le ore di ripasso sono solo per ripassare, non contano nelle ore di studio.',
    });
  }
  const senzaSpazio = nonCollocati.reduce((s, n) => s + n.minuti, 0);
  if (senzaSpazio > 0) {
    avvisi.push({
      tipo: 'senza-spazio',
      titolo: `${formatoDurata(senzaSpazio)} ${singolare(senzaSpazio) ? 'non entra' : 'non entrano'} nella giornata`,
      testo: 'Tra lezioni e impegni oggi non c’è spazio per tutto lo studio previsto. Le ore restano nel conto: il piano le ridistribuisce nei giorni che restano.',
    });
  }

  return {
    oggi,
    giorno: giornoSettimana(oggi),
    titolo: dataLunga(oggi),
    frase: frase({
      lezioni: valide.filter((o) => o.tipo === 'lezione'),
      tirocini: valide.filter((o) => o.tipo === 'tirocinio'),
      studioMin: diOggi.filter((b) => b.tipo !== 'ripasso' && b.tipo !== 'prova').reduce((s, b) => s + b.minuti, 0),
      ripassoMin: diOggi.filter((b) => b.tipo === 'ripasso').reduce((s, b) => s + b.minuti, 0),
      saltatiMin,
    }),
    impegni: valide.map((o) => ({ daMin: o.daMin, aMin: o.aMin, tipo: o.tipo })),
    lezioni: delGiorno.map((o) => ({ daMin: o.daMin, aMin: o.aMin, tipo: o.tipo, stato: o.stato ?? 'normale', previsto: Boolean(o.previsto), titolo: nomeLeggibile(o.titolo), luogo: luogo(o) })),
    daFare, titoloDaFare, avvisi,
  };
}
