// Schermata Profilo: aspetto, corso, ore di studio, insegnamenti seguiti, link orari, tirocini.
import { formatoDurata, nomeLeggibile, orario, dataLunga, GIORNI } from '../core/testi.js';
import { html, grezzo } from './html.js';

const ICONE = {
  light: grezzo('<svg class="icona" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4L7 17M17 7l1.4-1.4"/></svg>'),
  dark: grezzo('<svg class="icona" viewBox="0 0 24 24" aria-hidden="true"><path d="M19 14.5A7.5 7.5 0 0 1 9.5 5a7.5 7.5 0 1 0 9.5 9.5z"/></svg>'),
  auto: grezzo('<svg class="icona" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8"/><path d="M12 4v16"/><path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor" stroke="none"/></svg>'),
};
const NOMI_TEMA = { light: 'Chiaro', dark: 'Scuro', auto: 'Automatico' };
export const CORSI = { medicina: 'Medicina e Chirurgia', odontoiatria: 'Odontoiatria e Protesi Dentaria' };
const ORDINE_GIORNI = [1, 2, 3, 4, 5, 6, 0];
const BREVI = ['Dom', 'Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab'];
const SCELTE_ORE = Array.from({ length: 21 }, (_, i) => i / 2); // 0 … 10 h, ogni mezz'ora

const sel = (cond) => (cond ? grezzo('selected') : '');
const chk = (cond) => (cond ? grezzo('checked') : '');
const etichettaOre = (h) => (h === 0 ? 'Niente' : formatoDurata(h * 60));

function sezioneAspetto(tema) {
  return html`
    <section class="sezione" aria-labelledby="titolo-aspetto">
      <h2 id="titolo-aspetto">Aspetto</h2>
      <p>Automatico segue l’impostazione chiaro o scuro dell’iPhone o dell’iPad</p>
      <fieldset class="selettore">
        <legend>Tema</legend>
        ${['light', 'dark', 'auto'].map((t) => html`
          <label>${ICONE[t]}${NOMI_TEMA[t]}<input id="tema-${t}" type="radio" name="tema" value="${t}" ${chk(tema === t)}></label>`)}
      </fieldset>
    </section>`;
}

function sezioneCorso(imp) {
  return html`
    <section class="sezione" aria-labelledby="titolo-corso">
      <h2 id="titolo-corso">Corso e anno</h2>
      <div class="campi-corso">
        <div class="campo">
          <label for="corso">Corso di laurea</label>
          <select id="corso" name="corso">
            ${Object.entries(CORSI).map(([k, v]) => html`<option value="${k}" ${sel(imp.corso === k)}>${v}</option>`)}
          </select>
        </div>
        <div class="campo">
          <label for="anno">Anno</label>
          <select id="anno" name="anno">
            ${[1, 2, 3, 4, 5, 6].map((a) => html`<option value="${a}" ${sel(imp.anno === a)}>${a}° anno</option>`)}
          </select>
        </div>
      </div>
      <p class="aiuto">Gli esami arrivano dal piano di studi 2025/26 di UniTS</p>
    </section>`;
}

function sezioneOre(imp) {
  const totale = ORDINE_GIORNI.reduce((t, g) => t + (imp.oreStudio[g] ?? 0), 0);
  return html`
    <section class="sezione" aria-labelledby="titolo-ore">
      <h2 id="titolo-ore">Ore di studio</h2>
      <p>Il massimo che vuoi studiare ogni giorno. In tutto ${formatoDurata(totale * 60)} a settimana</p>
      <ul class="elenco elenco-ore">
        ${ORDINE_GIORNI.map((g) => html`
          <li>
            <label for="ore-${g}">${GIORNI[g]}</label>
            <select id="ore-${g}" name="ore" data-giorno="${g}">
              ${SCELTE_ORE.map((h) => html`<option value="${h}" ${sel((imp.oreStudio[g] ?? 0) === h)}>${etichettaOre(h)}</option>`)}
            </select>
          </li>`)}
      </ul>
    </section>`;
}

function sezioneSeguiti(imp, insegnamenti, veri) {
  const seguiti = imp.seguiti ?? insegnamenti;
  return html`
    <section class="sezione" aria-labelledby="titolo-seguiti">
      <h2 id="titolo-seguiti">Insegnamenti seguiti</h2>
      <p>${veri ? 'Togli la spunta a quelli che non segui: le loro lezioni non occuperanno la giornata' : 'Le lezioni degli insegnamenti non spuntati non occupano la giornata'}</p>
      ${insegnamenti.length
        ? html`<ul class="elenco elenco-spunte">${insegnamenti.map((n, i) => html`
            <li><label for="seg-${i}"><input id="seg-${i}" type="checkbox" name="seguito" value="${n}" ${chk(seguiti.includes(n))}><span>${nomeLeggibile(n)}</span></label></li>`)}</ul>`
        : html`<p class="vuoto">Nessuna lezione trovata</p>`}
    </section>`;
}

function sezioneLink(imp, esitoLink, orari) {
  const ultimo = orari?.ultima ? new Date(orari.ultima) : null;
  const quando = ultimo ? `${ultimo.toLocaleDateString('it-IT', { day: 'numeric', month: 'long' })} alle ${ultimo.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })}` : '';
  return html`
    <section class="sezione" aria-labelledby="titolo-link">
      <h2 id="titolo-link">Orari delle lezioni</h2>
      <p>Apri orari.units.it, scegli corso e anno, poi copia qui l’indirizzo della pagina. Le lezioni si aggiornano da sole ogni 6 ore</p>
      <form class="modulo" data-modulo="link" novalidate>
        <div class="campo">
          <label for="link-orari">Indirizzo della pagina orari</label>
          <input id="link-orari" name="link" type="url" inputmode="url" autocomplete="off" autocapitalize="off" spellcheck="false"
            placeholder="https://orari.units.it/…" value="${imp.linkOrari ?? ''}" aria-describedby="link-esito" ${esitoLink?.errore ? grezzo('aria-invalid="true"') : ''}>
          <p id="link-esito" class="esito${esitoLink?.errore ? ' errore' : ''}" role="status" aria-live="polite">${esitoLink?.errore ?? esitoLink?.ok ?? ''}</p>
        </div>
        <div class="azioni">
          <button type="submit" class="tasto-principale" ${esitoLink?.inCorso ? grezzo('disabled') : ''}>${esitoLink?.inCorso ? 'Scarico le lezioni…' : imp.linkOrari ? 'Salva e aggiorna' : 'Importa le lezioni'}</button>
        </div>
      </form>
      ${orari?.lezioni?.length ? html`<p class="aiuto stato-import">${orari.messaggio}. Ultimo aggiornamento ${quando}</p>` : ''}
    </section>`;
}

function sezioneTirocini(imp, esitoTirocinio) {
  const tirocini = imp.tirocini ?? [];
  return html`
    <section class="sezione" aria-labelledby="titolo-tirocini">
      <h2 id="titolo-tirocini">Tirocini</h2>
      <p>Le ore in reparto occupano la giornata come le lezioni</p>
      ${tirocini.length ? html`
        <ul class="elenco elenco-tirocini">
          ${tirocini.map((t) => html`
            <li>
              <div>
                <div class="tirocinio-nome">${t.reparto}</div>
                <div class="tirocinio-dettaglio numeri">Dal ${dataLunga(t.dal)} al ${dataLunga(t.al)} · ${ORDINE_GIORNI.filter((g) => t.giorni.includes(g)).map((g) => BREVI[g]).join(', ')} · ${orario(t.daMin)}–${orario(t.aMin)}</div>
              </div>
              <button type="button" class="tasto-testo" data-rimuovi-tirocinio="${t.id}" aria-label="Rimuovi il tirocinio in ${t.reparto}">Rimuovi</button>
            </li>`)}
        </ul>` : ''}
      <form class="modulo" data-modulo="tirocinio" novalidate>
        <div class="campo">
          <label for="tir-reparto">Reparto</label>
          <input id="tir-reparto" name="reparto" type="text" autocomplete="off" placeholder="Per esempio Cardiologia">
        </div>
        <div class="campi-due">
          <div class="campo"><label for="tir-dal">Dal</label><input id="tir-dal" name="dal" type="date"></div>
          <div class="campo"><label for="tir-al">Al</label><input id="tir-al" name="al" type="date"></div>
        </div>
        <fieldset class="campo giorni-scelta">
          <legend>Giorni</legend>
          ${ORDINE_GIORNI.slice(0, 6).map((g) => html`<label class="chip"><input type="checkbox" name="giorni" value="${g}"><span>${BREVI[g]}</span></label>`)}
        </fieldset>
        <div class="campi-due">
          <div class="campo"><label for="tir-da">Dalle</label><input id="tir-da" name="da" type="time" value="08:00" step="900"></div>
          <div class="campo"><label for="tir-a">Alle</label><input id="tir-a" name="a" type="time" value="13:00" step="900"></div>
        </div>
        <p id="tirocinio-esito" class="esito${esitoTirocinio?.errore ? ' errore' : ''}" role="status">${esitoTirocinio?.errore ?? esitoTirocinio?.ok ?? ''}</p>
        <button type="submit" class="tasto-principale">Aggiungi tirocinio</button>
      </form>
    </section>`;
}

export function vistaProfilo({ tema, corso, imp, insegnamenti, esitoLink, esitoTirocinio, orari }) {
  return html`
    <header>
      <div class="testata">
        <span class="marchio">MedlyMate</span>
        <span class="corso">${corso}</span>
      </div>
      <h1 style="margin-top:20px">Profilo</h1>
    </header>
    ${sezioneAspetto(tema)}
    ${sezioneCorso(imp)}
    ${sezioneOre(imp)}
    ${sezioneLink(imp, esitoLink, orari)}
    ${sezioneSeguiti(imp, insegnamenti, Boolean(orari?.lezioni?.length))}
    ${sezioneTirocini(imp, esitoTirocinio)}
    <p class="nota">Per ora le impostazioni restano su questo dispositivo. Con l’accesso verranno salvate nel tuo account.</p>`;
}
