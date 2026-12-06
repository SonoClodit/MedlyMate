// Passeggiata delle persone nella scena 3D: ognuna va verso un punto scelto a caso e, quando incontra un ostacolo
// (edificio, padiglione, albero, veicolo) o un'altra persona, curva piano senza fermarsi né scontrarsi.
// Piano XZ, angolo `rot` come in Three.js (0 = verso +z). Gli ostacoli sono rettangoli { x0, x1, z0, z1 }.
export const VELOCITA = 0.7;      // unità al secondo
export const GIRO_MAX = 2.6;      // radianti al secondo: la curva è graduale
export const RAGGIO_OSTACOLO = 1.1; // da che distanza comincia a scansarlo
export const RAGGIO_PERSONA = 1.1;

const norma = (x, z) => Math.hypot(x, z) || 1;
const angolo = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };

// Punto del rettangolo più vicino a (x, z), distanza e direzione che se ne allontana.
export function dalRettangolo(x, z, r) {
  const qx = Math.min(Math.max(x, r.x0), r.x1), qz = Math.min(Math.max(z, r.z0), r.z1);
  let dx = x - qx, dz = z - qz, d = Math.hypot(dx, dz);
  if (d === 0) { dx = x - (r.x0 + r.x1) / 2; dz = z - (r.z0 + r.z1) / 2; }
  const n = norma(dx, dz);
  return { d, ax: dx / n, az: dz / n };
}

// Spinge il punto fuori dai rettangoli (più un margine) dal lato più vicino: rete di sicurezza, mai vista se la sterzata funziona.
export function fuoriDaiRettangoli(x, z, rettangoli, margine = 0.15) {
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

// Un passo: direzione voluta (verso la meta) più la spinta degli ostacoli e delle altre persone, poi girata di poco.
// Contro un muro frontale la spinta ha anche una parte laterale, dal lato che porta verso la meta: si striscia e si aggira.
export function passo(p, meta, ostacoli, altri, dt, { velocita = VELOCITA, giro = GIRO_MAX } = {}) {
  const n0 = norma(meta.x - p.x, meta.z - p.z);
  const vx = (meta.x - p.x) / n0, vz = (meta.z - p.z) / n0;
  let sx = vx, sz = vz;
  for (const r of ostacoli) {
    const { d, ax, az } = dalRettangolo(p.x, p.z, r);
    if (d >= RAGGIO_OSTACOLO) continue;
    const w = ((RAGGIO_OSTACOLO - d) / RAGGIO_OSTACOLO) ** 1.5 * 2.4;
    let tx = -az, tz = ax; // tangente
    // lato verso cui strisciare: quello che concorda con la meta e con la direzione già presa (così non cambia idea a ogni passo)
    const punteggio = tx * (vx + Math.sin(p.rot)) + tz * (vz + Math.cos(p.rot));
    if (punteggio < -1e-6) { tx = -tx; tz = -tz; }
    sx += ax * w + tx * w * 0.9; sz += az * w + tz * w * 0.9;
  }
  for (const o of altri) {
    const dx = p.x - o.x, dz = p.z - o.z, d = Math.hypot(dx, dz);
    if (d >= RAGGIO_PERSONA || d === 0) continue;
    const w = ((RAGGIO_PERSONA - d) / RAGGIO_PERSONA) * 2.6, ax = dx / d, az = dz / d;
    sx += ax * w - az * w * 0.7; sz += az * w + ax * w * 0.7; // ci si scansa sempre dallo stesso lato: due persone di fronte si superano
  }
  const voluta = Math.atan2(sx, sz);
  const diff = angolo(voluta - p.rot);
  const rot = p.rot + Math.max(-giro * dt, Math.min(giro * dt, diff));
  const v = velocita * Math.max(0.35, 1 - Math.abs(diff) / 2.2); // in curva stretta rallenta
  const nuovo = fuoriDaiRettangoli(p.x + Math.sin(rot) * v * dt, p.z + Math.cos(rot) * v * dt, ostacoli);
  return { x: nuovo.x, z: nuovo.z, rot };
}

// Punto a caso della zona libero da ostacoli (con margine) e abbastanza lontano da dove si è; null se non lo trova.
export function metaCasuale(zona, ostacoli, da, caso = Math.random, margine = 0.55, minimo = 2) {
  for (let i = 0; i < 40; i++) {
    const x = zona.x0 + caso() * (zona.x1 - zona.x0), z = zona.z0 + caso() * (zona.z1 - zona.z0);
    if (da && Math.hypot(x - da.x, z - da.z) < minimo) continue;
    if (ostacoli.some((r) => x > r.x0 - margine && x < r.x1 + margine && z > r.z0 - margine && z < r.z1 + margine)) continue;
    return { x, z };
  }
  return null;
}
