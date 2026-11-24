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

// Marchio (design/brand/kit): monogramma a nastro + MEDLYMATE in Manrope. Il testo resta vero testo per i lettori di schermo.
export const MONOGRAMMA = grezzo('<svg class="monogramma" viewBox="46 48 164 156" aria-hidden="true"><path fill="currentColor" d="M128 87.57L88.43 48L46 48L128 130L210 48L167.57 48ZM76 90.73L46 60.73L46 189A15 15 0 0 0 76 189ZM210 60.73L180 90.73L180 189A15 15 0 0 0 210 189ZM85 103.15L85 142.15L128 185.15L171 142.15L171 103.15L167.57 103.15L128 142.73L88.43 103.15Z"/></svg>');
export const MARCHIO = html`<span class="marchio">${MONOGRAMMA}<span class="parola">Medly<b>Mate</b></span></span>`;
