// Appelli condivisi tra amici dello stesso corso e anno (supabase/gioco.sql, appelli_condivisi): escono solo
// esame e data, e solo se lo studente lo sceglie. Chi riceve una data la vede come proposta: entra nei suoi appelli
// solo se tocca "Aggiungi".
export function vociDaCondividere(appelli = {}, oggi) {
  return Object.entries(appelli)
    .flatMap(([esame, a]) => (a?.appelli ?? []).filter((d) => d >= oggi).map((data) => ({ esame, data })))
    .sort((x, y) => x.esame.localeCompare(y.esame) || x.data.localeCompare(y.data));
}

export function proposteAmici(remoti, appelli = {}, oggi) {
  const out = new Map();
  for (const r of remoti ?? []) {
    if (!r?.data || r.data <= oggi) continue;
    if ((appelli[r.esame]?.appelli ?? []).includes(r.data)) continue;
    const l = out.get(r.esame) ?? [];
    l.push({ data: r.data, nomi: r.nomi ?? [] });
    out.set(r.esame, l.sort((a, b) => a.data.localeCompare(b.data)));
  }
  return out;
}
