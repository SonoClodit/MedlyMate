// Template HTML con escape automatico dei valori.
const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const esc = (v) => String(v).replace(/[&<>"']/g, (c) => ESC[c]);

export class Sicuro { constructor(s) { this.s = s; } toString() { return this.s; } }
export const grezzo = (s) => new Sicuro(s);

const valore = (v) => {
  if (v === null || v === undefined || v === false) return '';
  if (Array.isArray(v)) return v.map(valore).join('');
  if (v instanceof Sicuro) return v.s;
  return esc(v);
};

export const html = (parti, ...valori) => new Sicuro(parti.reduce((s, p, i) => s + p + (i < valori.length ? valore(valori[i]) : ''), ''));

export const SPUNTA = grezzo('<svg class="icona" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>');

// Selettore a pulsanti (scelta singola): etichetta sopra, come gli altri campi, e i pulsanti sotto.
// opzioni: [{ valore, testo, id, icona? }]; nascondiEtichetta: l'etichetta resta solo per i lettori di schermo.
export function segmentato({ id, etichetta, nome, opzioni, scelto, nascondiEtichetta = false, verticale = false }) {
  return html`
    <div class="campo campo-segmentato">
      <span id="${id}" class="etichetta${nascondiEtichetta ? ' solo-lettori' : ''}">${etichetta}</span>
      <div class="selettore${verticale ? ' verticale' : ''}" role="radiogroup" aria-labelledby="${id}" style="--n:${opzioni.length}">
        ${opzioni.map((o) => html`
          <label>${o.icona ?? ''}<span>${o.testo}</span><input id="${o.id}" type="radio" name="${nome}" value="${o.valore}" ${o.valore === scelto ? grezzo('checked') : ''}></label>`)}
      </div>
    </div>`;
}
