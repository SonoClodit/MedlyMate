// Schermata Oggi. Solo presentazione: i calcoli arrivano da src/core/oggi.js.
import { INIZIO_MIN, FINE_MIN } from '../core/oggi.js';
import { orario, formatoDurata } from '../core/testi.js';
import { MARCHIO, html, grezzo, SPUNTA, segmentato } from './html.js';

// La barra va dall'inizio alla fine della giornata scelta dallo studente (08–22 di base).
let DA = INIZIO_MIN;
let A = FINE_MIN;
export function impostaGiornata({ inizioMin = INIZIO_MIN, fineMin = FINE_MIN } = {}) {
  DA = inizioMin;
  A = Math.max(fineMin, inizioMin + 60);
}
const pct = (min) => `${(((Math.min(A, Math.max(DA, min)) - DA) / (A - DA)) * 100).toFixed(3)}%`;
const larg = (da, a) => `${(((Math.min(A, a) - Math.max(DA, da)) / (A - DA)) * 100).toFixed(3)}%`;
// etichette ogni 4 ore, più l'inizio e la fine; quella prima della fine sparisce se troppo vicina
function oreScala() {
  const inizio = Math.ceil(DA / 60);
  const fine = Math.floor(A / 60);
  const ore = [inizio];
  for (let o = inizio + 4; o < fine; o += 4) ore.push(o);
  if (fine - ore.at(-1) < 2 && ore.length > 1) ore.pop();
  if (fine > inizio) ore.push(fine);
  return ore;
}

const VOCI = [
  ['lezione', 'Lezioni', 'var(--lezione)'],
  ['tirocinio', 'Tirocinio', 'var(--lezione-2)'],
  ['impegno', 'Impegni e pause', 'var(--impegno)'],
  ['recupero', 'Recupero', 'var(--recupero)'],
  ['studio', 'Studio', 'var(--accento)'],
];

export function segmentiGiorno(impegniGiorno, daFare) {
  // due lezioni attaccate: la seconda in tono più chiaro, così si distinguono
  const impegni = [];
  for (const o0 of impegniGiorno) {
    // pause, pasti e uscite hanno lo stesso colore degli impegni
    const o = ['pausa', 'pasto', 'uscita'].includes(o0.tipo) ? { ...o0, tipo: 'impegno' } : o0;
    const prec = impegni.at(-1);
    impegni.push({ ...o, attaccata: o.tipo === 'lezione' && prec?.tipo === 'lezione' && prec.aMin === o.daMin && !prec.attaccata });
  }
  return [
    ...impegni,
    ...daFare.map((a) => ({ daMin: a.daMin, aMin: a.aMin, tipo: a.tipo === 'recupero' ? 'recupero' : 'studio', fatto: a.fatto })),
  ].filter((s) => s.aMin > DA && s.daMin < A).sort((a, b) => a.daMin - b.daMin);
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
    ${oreScala().map((o) => html`<span style="left:${pct(o * 60)}">${String(o % 24).padStart(2, '0')}</span>`)}
  </div>`;

function barra(g, oraMin) {
  const segmenti = segmentiGiorno(g.impegni, g.daFare);
  const mostraOra = oraMin >= DA && oraMin <= A;
  return html`
    <section class="barra-blocco" aria-label="La giornata dalle ${Math.floor(DA / 60)} alle ${Math.floor(A / 60)}">
      <div class="barra" role="img" aria-label="${descriviSegmenti(segmenti)}">
        <div class="barra-segmenti">${disegnaSegmenti(segmenti)}</div>
        ${mostraOra ? html`<div class="ora" style="left:${pct(oraMin)}" title="Adesso, ${orario(oraMin)}"></div>` : ''}
      </div>
      ${scalaOre()}
      ${legenda(segmenti)}
    </section>`;
}

// cambio: { candidati: [{ esameId, nome }], effetto(esameId, minuti) → testo, contatoPer: { id blocco: nome } }
function altraMateria(a, cambio) {
  const altri = (cambio?.candidati ?? []).filter((c) => c.esameId !== a.esameId);
  if (a.tipo === 'scelto' && !a.fatto) {
    return html`<div class="altra-materia"><button type="button" class="link" data-annulla-scelta="${a.esameId}">Annulla la scelta</button></div>`;
  }
  if (!altri.length) return '';
  const contato = cambio?.contatoPer?.[a.id];
  return html`
    <details class="altra-materia">
      <summary>${a.fatto ? (contato ? `Contato per ${contato}: cambia` : 'Ho studiato altro') : 'Cambia materia'}</summary>
      ${a.fatto ? '' : html`
        <p class="altra-titolo">Oggi preferisco studiare</p>
        <ul class="candidati">
          ${altri.map((c) => html`
            <li><button type="button" class="candidato" data-scegli="${c.esameId}|${a.id}">
              <span class="candidato-nome">${c.nome}</span>
              <span class="candidato-effetto">${cambio.effetto(c.esameId, cambio.minutiDi(a.id))}</span>
            </button></li>`)}
        </ul>`}
      <p class="altra-titolo">${a.fatto ? 'In realtà ho studiato' : 'Ho già studiato altro'}</p>
      <ul class="candidati">
        ${(a.fatto ? [{ esameId: a.esameId, nome: a.esame }, ...altri] : altri).map((c) => html`
          <li><button type="button" class="candidato" data-studiato="${a.id}|${c.esameId}">
            <span class="candidato-nome">${c.nome}</span>
            <span class="candidato-effetto">${a.fatto ? 'Conta queste ore per questo esame' : 'Segna come fatto e conta le ore per questo esame'}</span>
          </button></li>`)}
      </ul>
    </details>`;
}

function scheda(a, cambio) {
  const meta = `${orario(a.daMin)} – ${orario(a.aMin)} · ${a.etichetta}`;
  return html`
    <li class="scheda${a.tipo === 'recupero' ? ' scheda-recupero' : ''}${a.fatto ? ' fatta' : ''}">
      <div class="scheda-riga">
        <div class="scheda-testo">
          <span class="scheda-meta numeri">${meta}</span>
          <span class="scheda-titolo">${a.esame}</span>
          <span class="scheda-dettaglio">${a.dettaglio}</span>
        </div>
        <button class="spunta" type="button" data-fatto="${a.id}" aria-pressed="${a.fatto ? 'true' : 'false'}"
          aria-label="${a.fatto ? 'Fatto' : 'Segna come fatto'}: ${a.esame}, ${meta}">${SPUNTA}</button>
      </div>
      ${altraMateria(a, cambio)}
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

// Anello dello studio di oggi: minuti spuntati su minuti in programma, e il prossimo blocco da fare.
function anello(daFare, oraMin) {
  const totale = daFare.reduce((t, a) => t + a.minuti, 0);
  if (!totale) return '';
  const fatto = daFare.filter((a) => a.fatto).reduce((t, a) => t + a.minuti, 0);
  const v = Math.min(1, fatto / totale);
  const prossimo = daFare.find((a) => !a.fatto && a.aMin > oraMin) ?? daFare.find((a) => !a.fatto);
  return html`
    <section class="focus" aria-label="Studio di oggi">
      <svg class="anello" viewBox="0 0 120 120" aria-hidden="true">
        <circle class="anello-traccia" cx="60" cy="60" r="52" pathLength="1"/>
        <circle class="anello-valore" cx="60" cy="60" r="52" pathLength="1" data-valore="${v.toFixed(4)}" style="stroke-dashoffset:${(1 - v).toFixed(4)}"/>
      </svg>
      <div class="focus-testo">
        <span class="focus-numero numeri">${Math.round(v * 100)}%</span>
        <span class="focus-sotto numeri">${formatoDurata(fatto)} di ${formatoDurata(totale)} di studio</span>
        <span class="focus-prossimo">${v >= 1 ? 'Tutto fatto per oggi' : prossimo ? `Prossimo: ${prossimo.esame} alle ${orario(prossimo.daMin)}` : ''}</span>
      </div>
    </section>`;
}

const TIPI_EVENTO = [['pausa', 'Pausa'], ['pasto', 'Pasto'], ['uscita', 'Esco']];
const hhmm = (min) => orario(Math.min(min, 23 * 60 + 59));

// Modifiche rapide della giornata di oggi: ora d'inizio, pause, pasti, uscite. Ogni modifica ricalcola lo studio.
function ritocchi({ oggiDati, oraMin, inizioBase, fineMin, aperto }) {
  const eventi = oggiDati?.eventi ?? [];
  const inizio = oggiDati?.inizioMin;
  const da = Math.ceil(Math.max(oraMin, inizioBase) / 15) * 15;
  return html`
    <details class="ritocchi" ${aperto ? grezzo('open') : ''}>
      <summary>Oggi cambia qualcosa?<span class="ritocchi-sotto">Ora d’inizio, pause, pasti, uscite</span></summary>
      <div class="ritocchi-corpo">
        <div class="riga-inizio">
          <label for="inizio-oggi">Oggi inizio a studiare alle</label>
          <div class="riga-aggiungi">
            <input id="inizio-oggi" name="inizio-oggi" type="time" step="300" value="${hhmm(inizio ?? inizioBase)}">
            <button type="button" class="tasto-testo" data-inizio-adesso>Adesso</button>
          </div>
          ${Number.isFinite(inizio) ? html`<button type="button" class="link" data-inizio-reset>Come al solito (${hhmm(inizioBase)})</button>` : ''}
        </div>
        ${eventi.length ? html`
          <ul class="elenco elenco-eventi">
            ${eventi.map((e) => html`
              <li>
                <span class="numeri">${TIPI_EVENTO.find(([t]) => t === e.tipo)?.[1] ?? 'Pausa'} · ${orario(e.daMin)}–${e.aMin >= 1440 ? '24:00' : orario(e.aMin)}</span>
                <button type="button" class="tasto-testo" data-togli-evento="${e.id}" aria-label="Togli ${e.tipo} delle ${orario(e.daMin)}">Togli</button>
              </li>`)}
          </ul>` : ''}
        <form class="modulo modulo-evento" data-modulo="evento" novalidate>
          ${segmentato({ id: 'etichetta-evento', etichetta: 'Aggiungi a oggi', nome: 'tipo-evento', scelto: 'pausa',
            opzioni: TIPI_EVENTO.map(([t, nome]) => ({ valore: t, testo: nome, id: `evento-${t}` })) })}
          <div class="campi-due">
            <div class="campo"><label for="evento-da">Dalle</label><input id="evento-da" name="da" type="time" step="300" value="${hhmm(da)}"></div>
            <div class="campo"><label for="evento-a">Alle</label><input id="evento-a" name="a" type="time" step="300" value="${hhmm(Math.min(da + 30, fineMin))}"></div>
          </div>
          <p id="evento-esito" class="esito" role="status"></p>
          <button type="submit" class="tasto-principale">Aggiungi</button>
        </form>
      </div>
    </details>`;
}

export function vistaOggi({ g, oraMin, corso, nota, suggerimento, sessione = false, oggiDati = null, inizioBase = INIZIO_MIN, fineMin = FINE_MIN, ritocchiAperto = false, cambio = null }) {
  const ilGiornoHaLezioni = g.lezioni.some((l) => l.tipo === 'lezione');
  return html`
    <header>
      <div class="testata">
        ${MARCHIO}
        <span class="corso">${corso}</span>
      </div>
      <div class="giorno">${g.giorno}${sessione ? ' · giorno di sessione' : ''}</div>
      <h1>${g.titolo}</h1>
      <p class="frase">${g.frase}</p>
    </header>
    ${suggerimento ? html`<a class="invito" href="#esami"><span>${suggerimento}</span><span class="invito-azione">Vai a Esami</span></a>` : ''}
    ${anello(g.daFare, oraMin)}
    ${barra(g, oraMin)}
    ${ritocchi({ oggiDati, oraMin, inizioBase, fineMin, aperto: ritocchiAperto })}
    <div class="colonne">
      <section aria-labelledby="titolo-da-fare">
        <h2 id="titolo-da-fare">${g.titoloDaFare}</h2>
        ${g.daFare.length ? html`<ul class="attivita">${g.daFare.map((x) => scheda(x, cambio))}</ul>` : html`<p class="vuoto">Niente studio in programma oggi</p>`}
        ${g.avvisi.map((a) => html`<div class="avviso" role="note"><strong>${a.titolo}</strong><span>${a.testo}</span></div>`)}
      </section>
      <section aria-labelledby="titolo-lezioni">
        <h2 id="titolo-lezioni">${!g.lezioni.length || g.lezioni.every((l) => l.tipo === 'lezione') ? 'Lezioni' : ilGiornoHaLezioni ? 'Lezioni e impegni' : 'Impegni'}</h2>
        ${g.lezioni.length ? html`<ul class="lezioni">${g.lezioni.map(lezione)}</ul>` : html`<p class="vuoto">Nessuna lezione oggi</p>`}
      </section>
    </div>
    ${nota ? html`<p class="nota">${nota}</p>` : ''}`;
}
