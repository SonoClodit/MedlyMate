// In che semestre cade un esame, per ordinare la schermata Esami: 1, 2 o 'annuale'.
// Vale quello del piano di studi ufficiale 2025/26 (campo `semestre` di piani.json). Solo se manca: lezioni pubblicate su Agenda Web solo nel 1° semestre = 1°
// (anche per i corsi integrati, guardando anche i moduli); tutto il resto (annuali, 2° semestre, nessuna lezione) = 2°.
// I nomi del piano di studi e di Agenda Web non sono sempre scritti uguali: si confrontano normalizzati.

// "C.I. Igiene generale ED applicata (non mutuato)" → "IGIENE GENERALE E APPLICATA"
export function nomeConfrontabile(nome) {
  return String(nome ?? '')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/\([^)]*\)/g, ' ')
    .replace(/^\s*C\.\s*I\.\s*/, '')
    .replace(/['’`]/g, '')
    .replace(/[^A-Z0-9]+/g, ' ')
    .replace(/\bED\b/g, 'E')
    .replace(/\s+/g, ' ')
    .trim();
}

const numeroPeriodo = (label) => (/secondo|S2/i.test(label ?? '') ? 2 : /primo|S1/i.test(label ?? '') ? 1 : null);

// corsi: elenco di Agenda Web (anche più voci dello stesso corso); anno: 1–6
export function periodiDaCorsi(corsi, anno) {
  const etichette = new Map(corsi.flatMap((c) => (c.periodi ?? []).map((p) => [String(p.id), p.label])));
  const out = new Map();
  for (const c of corsi) {
    for (const a of (c.elenco_anni ?? []).filter((x) => String(x.valore ?? '').endsWith(`|${anno}`))) {
      for (const i of a.elenco_insegnamenti ?? []) {
        const n = numeroPeriodo(etichette.get(String(i.id_periodo)));
        if (!n) continue;
        const k = nomeConfrontabile(i.label);
        if (!out.has(k)) out.set(k, new Set());
        out.get(k).add(n);
      }
    }
  }
  return out;
}

export function semestreDi(esame, periodi = new Map()) {
  if (esame.semestre === 1 || esame.semestre === 2 || esame.semestre === 'annuale') return esame.semestre;
  const nomi = [esame.nome, ...(esame.moduli ?? []).map((m) => m.nome ?? m)].map(nomeConfrontabile).filter(Boolean);
  // stesso nome, oppure lo stesso seguito dal numero di una parte ("ANATOMIA PATOLOGICA 1")
  const corrisponde = (k, n) => k === n || (k.startsWith(`${n} `) && /^\d+$/.test(k.slice(n.length + 1)));
  const trovati = new Set();
  for (const [k, sem] of periodi) {
    if (nomi.some((n) => corrisponde(k, n))) for (const x of sem) trovati.add(x);
  }
  return trovati.size === 1 && trovati.has(1) ? 1 : 2;
}
