// Righe e misure dell'insegna con il nome dell'ospedale (la disegna ospedale3d/dettagli.js). Non supera mai la
// larghezza del tetto: prima una riga a lettere piene, poi due, poi tre righe (divise per avere righe simili),
// rimpicciolendo le lettere solo quanto serve. misura(testo, altezzaLettere) = larghezza del testo.
const MARGINE = 0.5;

function divisioni(parole, n) {
  if (n === 1) return [[parole.join(' ')]];
  const out = [];
  for (let i = 1; i <= parole.length - n + 1; i++) {
    for (const resto of divisioni(parole.slice(i), n - 1)) out.push([parole.slice(0, i).join(' '), ...resto]);
  }
  return out;
}

export function righeInsegna(nome, misura, { max = 3.8, lettere = 0.52, minime = 0.34 } = {}) {
  const testo = String(nome ?? '').trim() || 'Il mio ospedale';
  const parole = testo.split(/\s+/);
  const larga = (righe, h) => Math.max(...righe.map((r) => misura(r, h)));
  const esito = (righe, h) => ({ righe, lettere: h, larghezza: Math.min(max, larga(righe, h) + MARGINE), altezza: righe.length * h * 1.25 + 0.22 });
  for (let n = 1; n <= Math.min(3, parole.length); n++) {
    // la divisione più equilibrata in n righe, poi le lettere più grandi che ci stanno
    const migliore = divisioni(parole, n).reduce((a, b) => (larga(b, 1) < larga(a, 1) ? b : a));
    const passiMin = n === 1 ? lettere : minime; // una riga sola resta a lettere piene, se no si va a capo
    for (let h = lettere; h >= passiMin - 1e-9; h -= 0.02) if (larga(migliore, h) + MARGINE <= max) return esito(migliore, h);
  }
  // una parola sola lunghissima (o tre righe che non bastano): lettere più piccole finché ci sta
  const ultime = parole.length >= 3 ? divisioni(parole, 3).reduce((a, b) => (larga(b, 1) < larga(a, 1) ? b : a)) : parole.length === 2 ? [parole[0], parole[1]] : [testo];
  let h = minime;
  while (h > 0.1 && larga(ultime, h) + MARGINE > max) h -= 0.01;
  return esito(ultime, h);
}
