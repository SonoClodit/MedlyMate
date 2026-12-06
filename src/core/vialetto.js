// Raggio del percorso delle persone: fuori da tutti gli edifici del corpo (ali, torre, aule) e fuori da tutti i
// padiglioni dei reparti, che stanno su anelli attorno al corpo e lasciano meno di mezzo metro tra loro e le ali.
// Edifici e padiglioni sono rettangoli centrati { x, z, w, d }; un padiglione senza misure conta 1,5 dal suo centro.
export const MARGINE_VIALETTO = 0.4;
export const SPORGENZA_PADIGLIONE = 1.5;
const lontano = (p) => (p.w && p.d
  ? Math.hypot(Math.abs(p.x) + p.w / 2, Math.abs(p.z) + p.d / 2)
  : Math.hypot(p.x, p.z) + SPORGENZA_PADIGLIONE);
export function raggioVialetto(edifici, padiglioni = []) {
  return Math.max(0, ...[...edifici, ...padiglioni].map(lontano)) + MARGINE_VIALETTO;
}

// Spinge il punto fuori dai rettangoli { x0, x1, z0, z1 } (più un margine) dal lato più vicino.
export function fuoriDaiRettangoli(x, z, rettangoli, margine = 0.2) {
  for (let giro = 0; giro < 2; giro++) {
    for (const r of rettangoli) {
      const a = r.x0 - margine, b = r.x1 + margine, c = r.z0 - margine, d = r.z1 + margine;
      if (x <= a || x >= b || z <= c || z >= d) continue;
      const sx = x - a < b - x ? a : b, sz = z - c < d - z ? c : d;
      if (Math.abs(x - sx) < Math.abs(z - sz)) x = sx; else z = sz;
    }
  }
  return { x, z };
}
