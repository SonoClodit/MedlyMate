// Statistica robusta e trasparente per il Maximum Preparation Engine (MPE): mediane, quantili e MAD con pesi
// facoltativi. Funzioni pure, nessuna dipendenza. Con pesi null tutti valgono 1.

/** @param {number[]} valori @param {number[]|null} [pesi] @param {number} q tra 0 e 1 */
export function quantilePesato(valori, pesi = null, q = 0.5) {
  const n = valori.length;
  if (!n) return null;
  const coppie = valori.map((v, i) => [v, pesi ? pesi[i] : 1]).filter(([, w]) => w > 0).sort((a, b) => a[0] - b[0]);
  if (coppie.length === 1) return coppie[0][0];
  // posizione di ogni valore = centro del suo peso cumulato (definizione di Hazen); interpolazione lineare tra i centri,
  // fuori dagli estremi il primo o l'ultimo valore. Con pesi uguali e n dispari la mediana è quella solita.
  const tot = coppie.reduce((t, [, w]) => t + w, 0);
  let cum = 0;
  const pos = coppie.map(([v, w]) => { const p = (cum + w / 2) / tot; cum += w; return [v, p]; });
  if (q <= pos[0][1]) return pos[0][0];
  if (q >= pos.at(-1)[1]) return pos.at(-1)[0];
  for (let i = 1; i < pos.length; i++) {
    if (q <= pos[i][1]) {
      const [v0, p0] = pos[i - 1]; const [v1, p1] = pos[i];
      return p1 === p0 ? v1 : v0 + ((q - p0) / (p1 - p0)) * (v1 - v0);
    }
  }
  return pos.at(-1)[0];
}

export const medianaPesata = (valori, pesi = null) => quantilePesato(valori, pesi, 0.5);

// MAD scalata (×1,4826): con dati normali stima la deviazione standard, ma un valore estremo pesa poco
export function madPesata(valori, pesi = null) {
  if (valori.length < 2) return null;
  const m = medianaPesata(valori, pesi);
  return 1.4826 * medianaPesata(valori.map((v) => Math.abs(v - m)), pesi);
}

// quantili della normale standard usati dal modello (valori tabulati)
export const Z = { 0.1: -1.2816, 0.25: -0.6745, 0.5: 0, 0.75: 0.6745, 0.9: 1.2816 };

const ranghi = (x) => {
  const ord = x.map((v, i) => [v, i]).sort((a, b) => a[0] - b[0]);
  const r = new Array(x.length);
  for (let i = 0; i < ord.length;) {
    let j = i; while (j + 1 < ord.length && ord[j + 1][0] === ord[i][0]) j++;
    for (let k = i; k <= j; k++) r[ord[k][1]] = (i + j) / 2 + 1;
    i = j + 1;
  }
  return r;
};

// correlazione di Spearman (solo descrittiva: con pochi dati non dice nulla di causale)
export function spearman(x, y) {
  if (x.length !== y.length || x.length < 3) return null;
  const a = ranghi(x), b = ranghi(y);
  const ma = a.reduce((t, v) => t + v, 0) / a.length, mb = b.reduce((t, v) => t + v, 0) / b.length;
  let num = 0, da = 0, db = 0;
  for (let i = 0; i < a.length; i++) { num += (a[i] - ma) * (b[i] - mb); da += (a[i] - ma) ** 2; db += (b[i] - mb) ** 2; }
  return da && db ? Math.round((num / Math.sqrt(da * db)) * 1000) / 1000 : null;
}
