// Profilo personale del MPE: dopo ogni esame dato, quanto lo studente ha avuto bisogno rispetto alle ore consigliate.
// fattore = exp( n/(n+k) · media(ln r) ), con r = ore fatte / ore consigliate, tra 0,85 e 1,5.
// Regole prudenti (sottostimare è l'errore peggiore):
//  - meno ore del consigliato abbassano il fattore solo con un voto da 28 in su (o lode): con un voto più basso,
//    o con un esame non superato, non si deduce che bastasse meno (r conta come 1);
//  - esami con meno di metà delle ore registrate nell'app non contano: non sappiamo quanto ha studiato davvero;
//  - k = 3: un esame solo sposta poco, servono più esami perché il profilo cambi davvero.
export const PROFILO = Object.freeze({ k: 3, minimo: 0.85, massimo: 1.5, quotaRegistrata: 0.5, votoAlto: 28 });

/** @param {{oreConsigliate:number, oreFatte:number, esito:string, voto:number|null, lode?:boolean}[]} esami */
export function fattorePersonale(esami, par = PROFILO) {
  const r = [];
  for (const e of esami ?? []) {
    if (!(e.oreConsigliate > 0) || !(e.oreFatte >= 0)) continue;
    const x = e.oreFatte / e.oreConsigliate;
    if (x < par.quotaRegistrata) continue;
    const alto = e.esito === 'superato' && ((e.voto ?? 0) >= par.votoAlto || e.lode);
    r.push(alto ? x : Math.max(x, 1));
  }
  if (!r.length) return { fattore: 1, n: 0 };
  const media = r.reduce((t, x) => t + Math.log(x), 0) / r.length;
  const f = Math.exp((r.length / (r.length + par.k)) * media);
  return { fattore: Math.round(Math.min(par.massimo, Math.max(par.minimo, f)) * 100) / 100, n: r.length };
}
