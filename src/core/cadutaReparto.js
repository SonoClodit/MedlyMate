// Animazione "caduta dal cielo" di un reparto appena acquistato (scena 3D dell'ospedale): solo geometria del tempo, niente Three.js,
// così si prova senza GPU né requestAnimationFrame. Sola presentazione: nessun effetto su costi, durate o punti.
export const CADUTA_MS = 320;      // discesa accelerata
export const TOTALE_MS = 650;      // discesa + schiacciata e assestamento
export const ALTEZZA = 14;         // da dove parte, sopra la posizione finale
export const INCLINAZIONE = 0.07;  // rad, si raddrizza prima di toccare terra
export const THUD_MS = 180;
export const THUD = 0.08;          // rinculo verticale della scena all'impatto
export const POLVERE_MS = 350;
export const POLVERE_N = 7;

const SQUASH_MS = 85;              // schiacciata rapida
const SQUASH_Y = -0.26;            // scale.y = 0,74 (e x/z = 1,16)
const ZETA = 0.317;                // molla smorzata: primo rimbalzo a ≈ +0,09 (scale.y 1,09 e x/z 0,95)
const OMEGA = 30.2;
const OMEGA_D = OMEGA * Math.sqrt(1 - ZETA * ZETA);
const RIMBALZO = 0.15;             // micro-rimbalzo in altezza
const PICCO = 0.091;
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const liscia = (x) => { const t = clamp01(x); return t * t * (3 - 2 * t); };

// Stato del reparto `ms` millisecondi dopo la comparsa in quota.
export function cadutaReparto(ms) {
  if (!(ms > 0)) ms = 0;
  if (ms >= TOTALE_MS) return { fine: true, y: 0, rotX: 0, rotZ: 0, scala: [1, 1, 1], ombra: { opacita: 0, raggio: 1 }, thud: 0, impatto: true };
  if (ms < CADUTA_MS) {
    const p = ms / CADUTA_MS;
    const raddrizza = 1 - liscia((p - 0.5) / 0.45);
    return { fine: false, y: ALTEZZA * (1 - p * p), rotX: INCLINAZIONE * 0.6 * raddrizza, rotZ: INCLINAZIONE * raddrizza, scala: [1, 1, 1],
      ombra: { opacita: 0.1 + 0.25 * p * p, raggio: 1.6 - 0.6 * p }, thud: 0, impatto: false };
  }
  const tau = (ms - CADUTA_MS) / 1000;
  let dev;
  if (tau < SQUASH_MS / 1000) { const k = tau / (SQUASH_MS / 1000); dev = SQUASH_Y * (1 - (1 - k) ** 3); }
  else { const u = tau - SQUASH_MS / 1000; dev = SQUASH_Y * Math.exp(-ZETA * OMEGA * u) * (Math.cos(OMEGA_D * u) + (ZETA * OMEGA / OMEGA_D) * Math.sin(OMEGA_D * u)); }
  dev *= 1 - liscia((ms - (TOTALE_MS - 80)) / 80); // gli ultimi 80 ms chiudono dolcemente su 1
  const q = clamp01((ms - CADUTA_MS) / THUD_MS);
  return { fine: false, y: RIMBALZO * Math.max(0, dev / PICCO) , rotX: 0, rotZ: 0, scala: [1 - 0.6 * dev, 1 + dev, 1 - 0.6 * dev],
    ombra: { opacita: 0.35 * (1 - clamp01((ms - CADUTA_MS) / 120)), raggio: 1 }, thud: q >= 1 ? 0 : -THUD * (1 - q) ** 2, impatto: true };
}

// Una nuvoletta di polvere `ms` dopo l'impatto: quanto è lontana dal centro (0..1), quanto è grande (1 → 0), quanto è visibile.
export function polvereReparto(ms) {
  const q = clamp01(ms / POLVERE_MS);
  return { fine: q >= 1, fuori: 1 - (1 - q) ** 2, scala: 1 - q, opacita: 0.85 * (1 - q) };
}
