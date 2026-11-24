// In che semestre cade un esame, per ordinare la schermata Esami.
// Ordine delle regole: scelta dello studente; corsi integrati (C.I.) = annuali = 2° semestre;
// lezioni pubblicate solo nel 1° semestre = 1°; tutto il resto (annuali, 2° semestre, nessuna lezione) = 2°.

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
        const k = String(i.label).toUpperCase();
        if (!out.has(k)) out.set(k, new Set());
        out.get(k).add(n);
      }
    }
  }
  return out;
}

export function semestreDi(esame, periodi, scelta) {
  if (scelta === 1 || scelta === 2) return scelta;
  if (/^C\.I\./i.test(esame.nome)) return 2;
  const nomi = [esame.nome, esame.nome.replace(/^C\.I\.\s+/i, ''), ...(esame.moduli ?? [])].map((n) => n.toUpperCase());
  const trovati = new Set(nomi.flatMap((n) => [...(periodi.get(n) ?? [])]));
  return trovati.size === 1 && trovati.has(1) ? 1 : 2;
}
