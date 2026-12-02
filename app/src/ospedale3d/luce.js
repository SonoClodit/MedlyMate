// Luce dinamica dell'ospedale 3D (Fase C): giorno, tramonto e sera dall'ora locale, con passaggi graduali.
// Solo dati e interpolazione, niente Three.js: la scena (scena.js) applica i valori alle luci che ha già.
// È una scelta visiva: non tocca geometrie, progressione, economia o interazioni.

// Preset: luce ambiente (emisfero), faro (la scialitica), luce di riempimento, esposizione, quanto brillano le
// finestre (0 spente, 1 accese) e i colori del fondo dietro la scena (che è trasparente).
export const PRESET = {
  // com'era prima della luce dinamica: resta il valore per chi non la usa (anteprime, amici, accesso, stanze)
  attuale: {
    emisfero: { cielo: '#E8FFF8', terra: '#0B2524', i: 1.1 },
    faro: { colore: '#FFFFFF', i: 260 },
    riempimento: { colore: '#BFEFE2', i: 0.5 },
    esposizione: 1.05, finestre: 0,
    fondo: { alto: '#1D4C4A', basso: '#0E2A2B' },
  },
  giorno: {
    emisfero: { cielo: '#F4FFFB', terra: '#5C8E86', i: 1.5 },
    faro: { colore: '#FFF8EA', i: 150 },
    riempimento: { colore: '#FFF1D2', i: 1.35 },
    esposizione: 1.12, finestre: 0,
    fondo: { alto: '#2F7B7A', basso: '#17494A' },
  },
  tramonto: {
    emisfero: { cielo: '#FFD9B8', terra: '#3A3552', i: 1.05 },
    faro: { colore: '#FFE3BE', i: 210 },
    riempimento: { colore: '#FF9E6B', i: 0.85 },
    esposizione: 1.05, finestre: 0.55,
    fondo: { alto: '#5B4A6B', basso: '#1E2A3A' },
  },
  sera: {
    emisfero: { cielo: '#C7D4EA', terra: '#0B1E24', i: 0.6 },
    faro: { colore: '#FFE9C7', i: 300 },
    riempimento: { colore: '#7FA0D8', i: 0.28 },
    esposizione: 1.0, finestre: 1,
    fondo: { alto: '#1D4C4A', basso: '#0E2A2B' },
  },
};

// Giornata come punti fissi (minuti dalla mezzanotte): notte fino alle 5:30, alba, giorno dalle 9 alle 17,
// tramonto verso le 18:30, sera dalle 20.
export const PUNTI = [
  [0, 'sera'], [330, 'sera'], [420, 'tramonto'], [540, 'giorno'],
  [1020, 'giorno'], [1110, 'tramonto'], [1200, 'sera'], [1440, 'sera'],
];

const liscia = (t) => t * t * (3 - 2 * t);
const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
const colore = (a, b, t) => `#${hex(a).map((x, i) => Math.round(x + (hex(b)[i] - x) * t).toString(16).padStart(2, '0')).join('')}`;

// Mescola due preset: numeri e colori (#RRGGBB) si interpolano, le strutture si visitano
export function mescola(a, b, t) {
  if (typeof a === 'number') return a + (b - a) * t;
  if (typeof a === 'string') return colore(a, b, t);
  return Object.fromEntries(Object.keys(a).map((k) => [k, mescola(a[k], b[k], t)]));
}

// Luce all'ora data (minuti dalla mezzanotte, anche oltre il giorno: si riporta nel giorno)
export function luceAllOra(minuti) {
  const m = ((Math.round(minuti) % 1440) + 1440) % 1440;
  for (let i = 0; i < PUNTI.length - 1; i++) {
    const [m0, n0] = PUNTI[i]; const [m1, n1] = PUNTI[i + 1];
    if (m >= m0 && m <= m1) return m1 === m0 ? PRESET[n1] : mescola(PRESET[n0], PRESET[n1], liscia((m - m0) / (m1 - m0)));
  }
  return PRESET.sera;
}

// Fascia a parole, per l'etichetta e i test
export function fasciaOra(minuti) {
  const m = ((Math.round(minuti) % 1440) + 1440) % 1440;
  if (m >= 540 && m < 1020) return 'giorno';
  if ((m >= 330 && m < 540) || (m >= 1020 && m < 1200)) return 'tramonto';
  return 'sera';
}

// Dispositivi con poche risorse: la luce si applica senza transizioni e senza luci dalle finestre
export function prestazioniLimitate(nav = typeof navigator !== 'undefined' ? navigator : {}) {
  return (nav.deviceMemory != null && nav.deviceMemory <= 2) || (nav.hardwareConcurrency != null && nav.hardwareConcurrency <= 2);
}
