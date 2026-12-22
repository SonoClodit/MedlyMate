// Sessione Focus (PRD §7): tempo ricostruito dai timestamp, pause sempre manuali, cambi di attività
// registrati come segmenti, nessuna inattività contata come studio senza chiederlo. Funzioni pure:
// ogni operazione restituisce una nuova sessione (o la stessa, se l'operazione non ha senso nello stato attuale).
//
// sessione: { id, modo, obiettivoMin, stato: 'attiva'|'pausa'|'finita', inizio, fine, ultimoSegno, cambi, segmenti }
// segmento: { tipo: 'studio'|'pausa'|'interruzione', da, a (null = aperto), esameId?, argomento?, bloccoId? }

// Oltre questa assenza (app chiusa o in background, schermo bloccato) si chiede allo studente se stava studiando:
// il tempo fuori non diventa studio da solo.
export const SOGLIA_ASSENZA_MS = 2 * 60_000;
export const MODI = ['libero', 'programmato', 'cicli'];

const attivitaDi = (seg) => ({ esameId: seg.esameId, argomento: seg.argomento, bloccoId: seg.bloccoId, ...(seg.minuti ? { minuti: seg.minuti } : {}) });
const chiudiUltimo = (segmenti, ora) => segmenti.map((x, i) => (i === segmenti.length - 1 && x.a === null ? { ...x, a: Math.max(ora, x.da) } : x));
const ultimoStudio = (s) => [...s.segmenti].reverse().find((x) => x.tipo === 'studio');

// ciclo (solo per modo 'cicli'): { studioMin, pausaMin } scelti dallo studente; servono solo a mostrare
// a che punto è il tratto in corso: la sessione non passa mai da sola alla pausa o allo studio.
export function avvia({ id, ora, attivita, modo = 'libero', obiettivoMin = null, ciclo = null }) {
  const m = MODI.includes(modo) ? modo : 'libero';
  return {
    id, modo: m, obiettivoMin: m === 'programmato' ? obiettivoMin : null,
    ciclo: m === 'cicli' && ciclo?.studioMin > 0 && ciclo?.pausaMin > 0 ? { studioMin: ciclo.studioMin, pausaMin: ciclo.pausaMin } : null,
    stato: 'attiva', inizio: ora, fine: null, ultimoSegno: ora, cambi: 0,
    segmenti: [{ tipo: 'studio', da: ora, a: null, ...attivita }],
  };
}

export function pausa(s, ora) {
  if (s.stato !== 'attiva') return s;
  return { ...s, stato: 'pausa', ultimoSegno: ora, segmenti: [...chiudiUltimo(s.segmenti, ora), { tipo: 'pausa', da: ora, a: null }] };
}

export function riprendi(s, ora) {
  if (s.stato !== 'pausa') return s;
  return { ...s, stato: 'attiva', ultimoSegno: ora, segmenti: [...chiudiUltimo(s.segmenti, ora), { tipo: 'studio', da: ora, a: null, ...attivitaDi(ultimoStudio(s)) }] };
}

export function cambiaAttivita(s, ora, attivita) {
  if (s.stato === 'finita') return s;
  return { ...s, stato: 'attiva', ultimoSegno: ora, cambi: s.cambi + 1, segmenti: [...chiudiUltimo(s.segmenti, ora), { tipo: 'studio', da: ora, a: null, ...attivita }] };
}

// "Ho corretto la materia": lo studente continua a studiare la stessa cosa, aveva scelto quella sbagliata. Il tratto
// dall'ultimo cambio (pause comprese in mezzo) passa alla materia giusta: cambiano solo le etichette, mai i tempi.
export function correggiMateria(s, ora, attivita) {
  if (s.stato === 'finita') return s;
  const sbagliata = ultimoStudio(s);
  const stessa = (x) => x.esameId === sbagliata.esameId && x.argomento === sbagliata.argomento && x.bloccoId === sbagliata.bloccoId;
  const segmenti = [...s.segmenti];
  for (let i = segmenti.length - 1; i >= 0; i -= 1) {
    const x = segmenti[i];
    if (x.tipo !== 'studio') continue;
    if (!stessa(x)) break;
    segmenti[i] = { tipo: 'studio', da: x.da, a: x.a, ...attivita };
  }
  return { ...s, ultimoSegno: ora, segmenti };
}

export function termina(s, ora) {
  if (s.stato === 'finita') return s;
  return { ...s, stato: 'finita', fine: ora, ultimoSegno: ora, segmenti: chiudiUltimo(s.segmenti, ora) };
}

// Segno di vita mentre l'app è aperta e visibile: serve a capire quanto è durata un'assenza.
export const segno = (s, ora) => (s.stato === 'finita' ? s : { ...s, ultimoSegno: Math.max(ora, s.ultimoSegno ?? ora) });

// Quando finisce il blocco programmato (obiettivo di studio) se la sessione prosegue: ora + studio che manca.
// Null se non c'è un obiettivo, la sessione non è attiva o l'obiettivo è già raggiunto (lo mostra l'app).
export function fineBlocco(s, ora) {
  if (s.stato !== 'attiva' || !s.obiettivoMin || s.modo !== 'programmato') return null;
  const manca = s.obiettivoMin * 60_000 - tempi(s, ora).studioMs;
  return manca > 0 ? ora + manca : null;
}

// Prossima tappa di una sessione attiva: quando scatta e cosa dice. Obiettivo: fine del tempo previsto;
// cicli: fine del tratto di studio; libero: fine dei minuti pianificati della materia (solo materie del programma).
export function prossimaTappa(s, ora) {
  if (!s || s.stato !== 'attiva') return null;
  if (s.modo === 'programmato') {
    const quando = fineBlocco(s, ora);
    return quando ? { quando, titolo: 'Obiettivo raggiunto', testo: 'Hai completato il tempo previsto. Tocca per fare una pausa o continuare.' } : null;
  }
  if (s.modo === 'cicli') {
    const c = statoCiclo(s, ora);
    if (!c || c.fase !== 'studio' || c.raggiunto) return null;
    return { quando: ora + (c.durataMs - c.trascorsoMs), titolo: 'È ora di fare pausa', testo: `Hai studiato ${s.ciclo.studioMin} min. Quando vuoi, metti in pausa.` };
  }
  if (s.modo === 'libero') {
    const ultimo = s.segmenti.at(-1);
    if (!ultimo || ultimo.tipo !== 'studio' || ultimo.a != null || !ultimo.minuti || !ultimo.esameId) return null;
    const fatto = s.segmenti.reduce((n, x) => (x.tipo === 'studio' && x.esameId === ultimo.esameId && x.argomento === ultimo.argomento
      ? n + Math.max(0, (x.a ?? ora) - x.da) : n), 0);
    const manca = ultimo.minuti * 60_000 - fatto;
    return manca > 0 ? { quando: ora + manca, titolo: 'Tempo di studio completato', testo: `${ultimo.argomento ?? 'Materia'}: ${ultimo.minuti} min. Tocca per fare una pausa o continuare.` } : null;
  }
  return null;
}

export function tempi(s, ora) {
  const t = { studioMs: 0, pausaMs: 0, interruzioniMs: 0 };
  for (const x of s.segmenti) {
    const durata = Math.max(0, (x.a ?? ora) - x.da);
    if (x.tipo === 'studio') t.studioMs += durata;
    else if (x.tipo === 'pausa') t.pausaMs += durata;
    else t.interruzioniMs += durata;
  }
  return t;
}

// Alla riapertura: se la sessione era attiva e l'app è rimasta via a lungo, il tempo non si conta da solo.
export function ripristina(s, ora) {
  const assenzaMs = ora - (s.ultimoSegno ?? ora);
  if (s.stato !== 'attiva' || assenzaMs < SOGLIA_ASSENZA_MS) return { sessione: s, chiedere: false, assenzaMs: Math.max(0, assenzaMs) };
  return { sessione: s, chiedere: true, dalle: s.ultimoSegno, assenzaMs };
}

// La risposta dello studente: "sì, stavo studiando" lascia il tempo come studio;
// "no": il tempo fuori è pausa da quando lo studente è uscito (dalle), non studio e non da quando riapre;
// la sessione va in pausa e decide lui quando riprendere.
export function rispondiAssenza(s, ora, studiavo) {
  if (studiavo) return { ...s, ultimoSegno: ora };
  const dalle = s.ultimoSegno;
  const segmenti = [...chiudiUltimo(s.segmenti, dalle), { tipo: 'pausa', da: dalle, a: null }];
  return { ...s, stato: 'pausa', ultimoSegno: ora, segmenti };
}

// Mentre la domanda "Stavi studiando?" è aperta lo studio non avanza: si ferma all'ultimo segno di vita.
// Solo per la presentazione; la sessione salvata non cambia.
export function congelaSospesa(s) {
  if (s.stato !== 'attiva') return s;
  return { ...s, segmenti: chiudiUltimo(s.segmenti, s.ultimoSegno ?? s.inizio) };
}

// Riepilogo di fine sessione: minuti interi per difetto (mai più di quanto studiato davvero).
export function riepilogo(s, ora = s.fine) {
  const t = tempi(s, ora);
  const perAttivita = [];
  for (const x of s.segmenti) {
    if (x.tipo !== 'studio') continue;
    const ms = Math.max(0, (x.a ?? ora) - x.da);
    const uguale = perAttivita.find((p) => p.esameId === x.esameId && p.argomento === x.argomento && p.bloccoId === x.bloccoId);
    if (uguale) uguale.ms += ms;
    else perAttivita.push({ ...attivitaDi(x), ms });
  }
  return {
    studioMin: Math.floor(t.studioMs / 60_000),
    pausaMin: Math.floor(t.pausaMs / 60_000),
    interruzioniMin: Math.floor(t.interruzioniMs / 60_000),
    cambi: s.cambi,
    perAttivita: perAttivita.map(({ ms, ...a }) => ({ ...a, minuti: Math.floor(ms / 60_000) })),
  };
}

// Studio di una sessione finita → voci del registro dei blocchi fatti ({ id: { esameId, minuti, data } }),
// lo stesso che usa il piano: i minuti sono quelli reali. Un blocco del piano conta come fatto solo se lo
// studente lo conferma (`completati`) e non era già spuntato; altrimenti i minuti vanno in una voce a parte
// e il blocco resta aperto. Le ore necessarie restano fabbisogno meno studio reale, senza doppi conteggi.
export function fattiDaSessione({ sessione, oggi, completati = [], esistenti = {} }) {
  if (sessione.stato !== 'finita') return {};
  const out = {};
  riepilogo(sessione).perAttivita.forEach((a, i) => {
    if (!a.esameId || a.minuti <= 0) return;
    // i minuti restano legati al blocco (bloccoId) così il piano sa quanto manca davvero
    const blocco = a.bloccoId?.replace(/#\d+$/, ''); // le vecchie sessioni aperte portano ancora "blocco#n"
    out[`${a.esameId}|focus|${sessione.id}|${i}`] = { esameId: a.esameId, minuti: a.minuti, data: oggi, ...(blocco ? { bloccoId: blocco } : {}) };
    // blocco confermato completato: si chiude per oggi con i minuti reali; il resto torna nei recuperi
    if (blocco && completati.includes(a.bloccoId) && !esistenti[blocco] && !out[blocco]) {
      out[blocco] = { esameId: a.esameId, minuti: 0, data: oggi, chiuso: true };
    }
  });
  return out;
}

// Cicli personalizzati: fase in corso (studio o pausa), numero del ciclo, tempo del tratto in corso.
// I tratti sono i segmenti consecutivi dello stesso tipo: un cambio di attività non interrompe lo studio,
// un'interruzione dopo un'assenza vale come pausa. `raggiunto` è solo un'informazione per lo studente.
export function statoCiclo(s, ora) {
  if (s.modo !== 'cicli' || !s.ciclo || s.stato === 'finita') return null;
  const tratti = [];
  for (const x of s.segmenti) {
    const studio = x.tipo === 'studio';
    const ms = Math.max(0, (x.a ?? ora) - x.da);
    if (tratti.length && tratti.at(-1).studio === studio) tratti.at(-1).ms += ms;
    else tratti.push({ studio, ms });
  }
  const ultimo = tratti.at(-1);
  const numero = tratti.filter((t) => t.studio).length || 1;
  const durataMs = (ultimo.studio ? s.ciclo.studioMin : s.ciclo.pausaMin) * 60_000;
  return { fase: ultimo.studio ? 'studio' : 'pausa', numero, trascorsoMs: ultimo.ms, durataMs, raggiunto: ultimo.ms >= durataMs };
}

// Sessione annullata dallo studente ("non registrare"): non conta nulla e non si riapre.
export function annulla(s, ora) {
  if (s.stato === 'finita' || s.stato === 'annullata') return s;
  return { ...s, stato: 'annullata', fine: ora, segmenti: chiudiUltimo(s.segmenti, ora) };
}

// Durata della pausa in corso (0 se si sta studiando).
export function pausaInCorsoMs(s, ora) {
  const ultimo = s.segmenti.at(-1);
  return s.stato === 'pausa' && ultimo?.tipo === 'pausa' && ultimo.a === null ? Math.max(0, ora - ultimo.da) : 0;
}

// Modo cicli: a fine di un tratto di studio la pausa è dovuta. La sessione non passa mai da sola alla pausa:
// l'avviso resta in attesa finché lo studente non conferma di averlo visto; la pausa la decide lui.
export function pausaDovuta(s, ora) {
  const c = statoCiclo(s, ora);
  if (!c || c.fase !== 'studio' || !c.raggiunto || s.stato !== 'attiva') return null;
  if ((s.avvisatoCiclo ?? 0) >= c.numero) return null;
  return { numero: c.numero };
}

export function confermaAvviso(s, ora) {
  const dovuta = pausaDovuta(s, ora);
  return dovuta ? { ...s, avvisatoCiclo: dovuta.numero } : s;
}
