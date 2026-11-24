// Schermata Profilo. Per ora: aspetto (tema). Il resto arriva nel passo successivo.
import { html, grezzo } from './html.js';

const ICONE = {
  light: grezzo('<svg class="icona" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4L7 17M17 7l1.4-1.4"/></svg>'),
  dark: grezzo('<svg class="icona" viewBox="0 0 24 24" aria-hidden="true"><path d="M19 14.5A7.5 7.5 0 0 1 9.5 5a7.5 7.5 0 1 0 9.5 9.5z"/></svg>'),
  auto: grezzo('<svg class="icona" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8"/><path d="M12 4v16"/><path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor" stroke="none"/></svg>'),
};
const NOMI = { light: 'Chiaro', dark: 'Scuro', auto: 'Automatico' };

export function vistaProfilo({ tema, corso }) {
  return html`
    <header>
      <div class="testata">
        <span class="marchio">MedlyMate</span>
        <span class="corso">${corso}</span>
      </div>
      <h1 style="margin-top:20px">Profilo</h1>
    </header>
    <section class="sezione" aria-labelledby="titolo-aspetto">
      <h2 id="titolo-aspetto">Aspetto</h2>
      <p>Automatico segue l’impostazione chiaro o scuro dell’iPhone o dell’iPad</p>
      <fieldset class="selettore">
        <legend>Tema</legend>
        ${['light', 'dark', 'auto'].map((t) => html`
          <label>${ICONE[t]}${NOMI[t]}<input type="radio" name="tema" value="${t}" ${tema === t ? grezzo('checked') : ''}></label>`)}
      </fieldset>
    </section>
    <section class="sezione" aria-labelledby="titolo-studio">
      <h2 id="titolo-studio">Studio e orari</h2>
      <ul class="elenco">
        <li><span>Corso e anno</span><span>Prossimo passo</span></li>
        <li><span>Insegnamenti seguiti</span><span>Prossimo passo</span></li>
        <li><span>Ore di studio per giorno</span><span>Prossimo passo</span></li>
        <li><span>Link degli orari UniTS</span><span>Prossimo passo</span></li>
        <li><span>Tirocini</span><span>Prossimo passo</span></li>
      </ul>
    </section>`;
}

export function vistaInArrivo(titolo, testo) {
  return html`
    <header>
      <div class="testata"><span class="marchio">MedlyMate</span></div>
      <h1 style="margin-top:20px">${titolo}</h1>
      <p class="frase">${testo}</p>
    </header>`;
}
