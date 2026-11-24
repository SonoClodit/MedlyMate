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
