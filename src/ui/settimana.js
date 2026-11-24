// Schermata Settimana. Calcoli in src/core/settimana.js.
import { formatoDurata } from '../core/testi.js';
import { html, grezzo } from './html.js';
import { segmentiGiorno, descriviSegmenti, disegnaSegmenti, legenda, scalaOre } from './oggi.js';

const FRECCIA_SX = grezzo('<svg class="icona" viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 6l-6 6 6 6"/></svg>');
const FRECCIA_DX = grezzo('<svg class="icona" viewBox="0 0 24 24" aria-hidden="true"><path d="M9.5 6l6 6-6 6"/></svg>');

function riga(g) {
  const segmenti = segmentiGiorno(g.impegni, g.daFare);
  const parti = [];
  if (g.tirocinio) parti.push('Tirocinio');
  if (g.lezioni) parti.push(`${g.lezioni} ${g.lezioni === 1 ? 'lezione' : 'lezioni'}`);
  if (g.passato) parti.push('passato');
  else if (g.studioMin) parti.push(`${formatoDurata(g.studioMin)} di studio${g.recuperoMin ? `, di cui ${formatoDurata(g.recuperoMin)} di recupero` : ''}`);
  else parti.push('niente studio');
  return html`
    <li class="giorno-riga${g.oggi ? ' oggi' : ''}${g.passato ? ' passato' : ''}">
      <div class="giorno-data">
        <span class="giorno-breve">${g.breve}</span>
        <span class="giorno-numero numeri">${g.numero}</span>
      </div>
      <div class="giorno-corpo">
        <div class="barra barra-mini" role="img" aria-label="${g.giorno} ${g.numero}: ${descriviSegmenti(segmenti)}">
          <div class="barra-segmenti">${disegnaSegmenti(segmenti)}</div>
        </div>
        <div class="giorno-testo">${g.oggi ? html`<strong>Oggi</strong> · ` : ''}${parti.join(' · ')}</div>
      </div>
    </li>`;
}

export function vistaSettimana({ s, corso, scarto, esempio }) {
  const massimo = Math.max(1, ...s.perEsame.map((e) => e.minuti));
  const tutti = s.giorni.flatMap((g) => segmentiGiorno(g.impegni, g.daFare));
  return html`
    <header>
      <div class="testata">
        <span class="marchio">MedlyMate</span>
        <span class="corso">${corso}</span>
      </div>
      <div class="giorno">Settimana</div>
      <h1>${s.titolo}</h1>
      <p class="frase">${s.studioMin ? `${formatoDurata(s.studioMin)} di studio in programma.` : 'Nessuno studio in programma.'}</p>
    </header>
    <nav class="sfoglia" aria-label="Cambia settimana">
      <button type="button" class="tasto-icona" data-settimana="-1" aria-label="Settimana precedente">${FRECCIA_SX}</button>
      <button type="button" class="tasto-testo" data-settimana="0" ${scarto === 0 ? grezzo('disabled') : ''}>Questa settimana</button>
      <button type="button" class="tasto-icona" data-settimana="1" aria-label="Settimana successiva">${FRECCIA_DX}</button>
    </nav>
    <div class="colonne colonne-settimana">
      <section aria-labelledby="titolo-giorni">
        <h2 id="titolo-giorni">Giorno per giorno</h2>
        <div class="giorni-scala">${scalaOre()}</div>
        <ul class="giorni">${s.giorni.map(riga)}</ul>
        ${legenda(tutti)}
      </section>
      <section aria-labelledby="titolo-per-esame">
        <h2 id="titolo-per-esame">Per esame</h2>
        ${s.perEsame.length
          ? html`<ul class="classifica">${s.perEsame.map((e) => html`
              <li>
                <div class="classifica-testo"><span>${e.esame}</span><span class="numeri">${formatoDurata(e.minuti)}</span></div>
                <div class="classifica-barra" aria-hidden="true"><i style="width:${((e.minuti / massimo) * 100).toFixed(1)}%"></i></div>
              </li>`)}</ul>`
          : html`<p class="vuoto">Niente studio in questa settimana</p>`}
      </section>
    </div>
    ${esempio ? html`<p class="nota">Stai vedendo dati d’esempio.</p>` : ''}`;
}
