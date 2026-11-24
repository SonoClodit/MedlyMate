// Sessione Focus (PRD §7): tempo ricostruito dai timestamp, pause sempre manuali, cambi di attività
// registrati come segmenti, nessuna inattività contata come studio senza chiederlo. Funzioni pure:
// ogni operazione restituisce una nuova sessione (o la stessa, se l'operazione non ha senso nello stato attuale).
//
// sessione: { id, modo, obiettivoMin, stato: 'attiva'|'pausa'|'finita', inizio, fine, ultimoSegno, cambi, segmenti }
// segmento: { tipo: 'studio'|'pausa'|'interruzione', da, a (null = aperto), esameId?, argomento?, bloccoId? }

// Oltre questa assenza (app chiusa, schermo bloccato) si chiede allo studente se stava studiando.
export const SOGLIA_ASSENZA_MS = 15 * 60_000;
export const MODI = ['libero', 'programmato', 'cicli'];

const attivitaDi = (seg) => ({ esameId: seg.esameId, argomento: seg.argomento, bloccoId: seg.bloccoId });
const chiudiUltimo = (segmenti, ora) => segmenti.map((x, i) => (i === segmenti.length - 1 && x.a === null ? { ...x, a: Math.max(ora, x.da) } : x));
const ultimoStudio = (s) => [...s.segmenti].reverse().find((x) => x.tipo === 'studio');

export function avvia({ id, ora, attivita, modo = 'libero', obiettivoMin = null }) {
  return {
    id, modo: MODI.includes(modo) ? modo : 'libero', obiettivoMin: modo === 'libero' ? null : obiettivoMin,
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

export function termina(s, ora) {
  if (s.stato === 'finita') return s;
  return { ...s, stato: 'finita', fine: ora, ultimoSegno: ora, segmenti: chiudiUltimo(s.segmenti, ora) };
}

// Segno di vita mentre l'app è aperta e visibile: serve a capire quanto è durata un'assenza.
export const segno = (s, ora) => (s.stato === 'finita' ? s : { ...s, ultimoSegno: Math.max(ora, s.ultimoSegno ?? ora) });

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
// "no" lo registra come interruzione e mette la sessione in pausa: decide lui quando riprendere.
export function rispondiAssenza(s, ora, studiavo) {
  if (studiavo) return { ...s, ultimoSegno: ora };
  const dalle = s.ultimoSegno;
  const segmenti = [
    ...chiudiUltimo(s.segmenti, dalle),
    { tipo: 'interruzione', da: dalle, a: ora },
    { tipo: 'pausa', da: ora, a: null },
  ];
  return { ...s, stato: 'pausa', ultimoSegno: ora, segmenti };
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
    const sulBlocco = a.bloccoId && completati.includes(a.bloccoId) && !esistenti[a.bloccoId] && !out[a.bloccoId];
    const id = sulBlocco ? a.bloccoId : `${a.esameId}|focus|${sessione.id}|${i}`;
    out[id] = { esameId: a.esameId, minuti: a.minuti, data: oggi };
  });
  return out;
}
