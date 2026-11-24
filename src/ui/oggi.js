// Schermata Oggi. Solo presentazione: i calcoli arrivano da src/core/oggi.js.
import { INIZIO_MIN, FINE_MIN } from '../core/oggi.js';
import { orario } from '../core/testi.js';
import { html, SPUNTA } from './html.js';

const SPAN = FINE_MIN - INIZIO_MIN;
const pct = (min) => `${(((Math.min(FINE_MIN, Math.max(INIZIO_MIN, min)) - INIZIO_MIN) / SPAN) * 100).toFixed(3)}%`;
const larg = (da, a) => `${(((Math.min(FINE_MIN, a) - Math.max(INIZIO_MIN, da)) / SPAN) * 100).toFixed(3)}%`;
const ORE_SCALA = [8, 12, 16, 20, 22];

const VOCI = [
  ['lezione', 'Lezioni', 'var(--lezione)'],
  ['tirocinio', 'Tirocinio', 'var(--lezione-2)'],
  ['recupero', 'Recupero', 'var(--recupero)'],
  ['studio', 'Studio', 'var(--accento)'],
];

export function segmentiGiorno(impegniGiorno, daFare) {
  // due lezioni attaccate: la seconda in tono più chiaro, così si distinguono
  const impegni = [];
  for (const o of impegniGiorno) {
    const prec = impegni.at(-1);
    impegni.push({ ...o, attaccata: o.tipo === 'lezione' && prec?.tipo === 'lezione' && prec.aMin === o.daMin && !prec.attaccata });
  }
  return [
    ...impegni,
    ...daFare.map((a) => ({ daMin: a.daMin, aMin: a.aMin, tipo: a.tipo === 'recupero' ? 'recupero' : 'studio', fatto: a.fatto })),
  ].filter((s) => s.aMin > INIZIO_MIN && s.daMin < FINE_MIN).sort((a, b) => a.daMin - b.daMin);
}

export const descriviSegmenti = (segmenti) =>
  segmenti.map((s) => `${orario(s.daMin)}–${orario(s.aMin)} ${VOCI.find(([t]) => t === s.tipo)?.[1].toLowerCase() ?? s.tipo}`).join(', ') || 'Giornata libera';

export const disegnaSegmenti = (segmenti) =>
  segmenti.map((s) => html`<div class="seg seg-${s.tipo}${s.attaccata ? ' attaccata' : ''}${s.fatto ? ' fatto' : ''}" style="left:${pct(s.daMin)};width:${larg(s.daMin, s.aMin)}"></div>`);

export const legenda = (segmenti) => {
  const tipi = new Set(segmenti.map((s) => s.tipo));
  const voci = VOCI.filter(([t]) => tipi.has(t));
  return voci.length ? html`<ul class="legenda" aria-hidden="true">${voci.map(([, nome, colore]) => html`<li><i style="background:${colore}"></i>${nome}</li>`)}</ul>` : '';
};

export const scalaOre = () => html`
  <div class="scala numeri" aria-hidden="true">
    ${ORE_SCALA.map((o) => html`<span style="left:${pct(o * 60)}">${String(o).padStart(2, '0')}</span>`)}
  </div>`;

function barra(g, oraMin) {
  const segmenti = segmentiGiorno(g.impegni, g.daFare);
  const mostraOra = oraMin >= INIZIO_MIN && oraMin <= FINE_MIN;
  return html`
    <section class="barra-blocco" aria-label="La giornata dalle 8 alle 22">
      <div class="barra" role="img" aria-label="${descriviSegmenti(segmenti)}">
        <div class="barra-segmenti">${disegnaSegmenti(segmenti)}</div>
        ${mostraOra ? html`<div class="ora" style="left:${pct(oraMin)}" title="Adesso, ${orario(oraMin)}"></div>` : ''}
      </div>
      ${scalaOre()}
      ${legenda(segmenti)}
    </section>`;
}

function scheda(a) {
  const meta = `${orario(a.daMin)} – ${orario(a.aMin)} · ${a.etichetta}`;
  return html`
    <li class="scheda${a.tipo === 'recupero' ? ' scheda-recupero' : ''}${a.fatto ? ' fatta' : ''}">
      <div class="scheda-testo">
        <span class="scheda-meta numeri">${meta}</span>
        <span class="scheda-titolo">${a.esame}</span>
        <span class="scheda-dettaglio">${a.dettaglio}</span>
      </div>
      <button class="spunta" type="button" data-fatto="${a.id}" aria-pressed="${a.fatto ? 'true' : 'false'}"
        aria-label="${a.fatto ? 'Fatto' : 'Segna come fatto'}: ${a.esame}, ${meta}">${SPUNTA}</button>
    </li>`;
}

function lezione(l) {
  const stato = l.stato === 'annullata' ? 'Annullata' : l.stato === 'cambiata' ? 'Orario cambiato' : '';
  const luogo = [l.luogo, `fino alle ${orario(l.aMin)}`].filter(Boolean).join(' · ');
  return html`
    <li class="lezione${l.stato === 'annullata' ? ' annullata' : ''}">
      <span class="lezione-ora numeri">${orario(l.daMin)}</span>
      <div>
        <div class="lezione-titolo">${l.titolo}</div>
        <div class="lezione-luogo numeri">${luogo}</div>
        ${stato ? html`<div class="stato">${stato}</div>` : ''}
      </div>
    </li>`;
}

export function vistaOggi({ g, oraMin, corso, nota, suggerimento }) {
  const ilGiornoHaLezioni = g.lezioni.some((l) => l.tipo === 'lezione');
  return html`
    <header>
      <div class="testata">
        <span class="marchio">MedlyMate</span>
        <span class="corso">${corso}</span>
      </div>
      <div class="giorno">${g.giorno}</div>
      <h1>${g.titolo}</h1>
      <p class="frase">${g.frase}</p>
    </header>
    ${suggerimento ? html`<a class="invito" href="#esami"><span>${suggerimento}</span><span class="invito-azione">Vai a Esami</span></a>` : ''}
    ${barra(g, oraMin)}
    <div class="colonne">
      <section aria-labelledby="titolo-da-fare">
        <h2 id="titolo-da-fare">${g.titoloDaFare}</h2>
        ${g.daFare.length ? html`<ul class="attivita">${g.daFare.map(scheda)}</ul>` : html`<p class="vuoto">Niente studio in programma oggi</p>`}
        ${g.avvisi.map((a) => html`<div class="avviso" role="note"><strong>${a.titolo}</strong><span>${a.testo}</span></div>`)}
      </section>
      <section aria-labelledby="titolo-lezioni">
        <h2 id="titolo-lezioni">${ilGiornoHaLezioni || !g.lezioni.length ? 'Lezioni' : 'Impegni'}</h2>
        ${g.lezioni.length ? html`<ul class="lezioni">${g.lezioni.map(lezione)}</ul>` : html`<p class="vuoto">Nessuna lezione oggi</p>`}
      </section>
    </div>
    ${nota ? html`<p class="nota">${nota}</p>` : ''}`;
}
