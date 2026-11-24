// Schermata Profilo: aspetto, corso, ore di studio, insegnamenti seguiti, link orari, tirocini.
import { formatoDurata, nomeLeggibile, orario, dataLunga, GIORNI } from '../core/testi.js';
import { MARCHIO, html, grezzo, segmentato } from './html.js';

const ICONE = {
  light: grezzo('<svg class="icona" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4L7 17M17 7l1.4-1.4"/></svg>'),
  dark: grezzo('<svg class="icona" viewBox="0 0 24 24" aria-hidden="true"><path d="M19 14.5A7.5 7.5 0 0 1 9.5 5a7.5 7.5 0 1 0 9.5 9.5z"/></svg>'),
  auto: grezzo('<svg class="icona" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8"/><path d="M12 4v16"/><path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor" stroke="none"/></svg>'),
};
const PIU = grezzo('<svg class="icona" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>');
const NOMI_TEMA = { light: 'Chiaro', dark: 'Scuro', auto: 'Automatico' };
export const CORSI = { medicina: 'Medicina e Chirurgia', odontoiatria: 'Odontoiatria e Protesi Dentaria' };
const ORDINE_GIORNI = [1, 2, 3, 4, 5, 6, 0];
const BREVI = ['Dom', 'Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab'];
const TUTTO = 24; // come TUTTO_IL_GIORNO in core/occupazioni.js
const SCELTE_ORE = [...Array.from({ length: 25 }, (_, i) => i / 2), TUTTO]; // 0 … 12 h ogni mezz'ora, poi tutto il giorno

const sel = (cond) => (cond ? grezzo('selected') : '');
const chk = (cond) => (cond ? grezzo('checked') : '');
const etichettaOre = (h) => (h === 0 ? 'Niente' : h === TUTTO ? 'Tutto il giorno' : formatoDurata(h * 60));

function sezioneAspetto(tema) {
  return html`
    <section class="sezione" aria-labelledby="titolo-aspetto">
      <h2 id="titolo-aspetto">Aspetto</h2>
      <p>Automatico segue l’impostazione chiaro o scuro dell’iPhone o dell’iPad</p>
      ${segmentato({ id: 'etichetta-tema', etichetta: 'Tema', nome: 'tema', scelto: tema, nascondiEtichetta: true, verticale: true,
        opzioni: ['light', 'dark', 'auto'].map((t) => ({ valore: t, testo: NOMI_TEMA[t], id: `tema-${t}`, icona: ICONE[t] })) })}
    </section>`;
}

export function sezioneCorso(imp) {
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

export function sezioneOre(imp) {
  const liberi = ORDINE_GIORNI.filter((g) => imp.oreStudio[g] === TUTTO).length;
  const totale = ORDINE_GIORNI.reduce((t, g) => t + (imp.oreStudio[g] === TUTTO ? 0 : imp.oreStudio[g] ?? 0), 0);
  const riepilogo = liberi === 7 ? 'Tutti i giorni senza limite' : `In tutto ${formatoDurata(totale * 60)} a settimana${liberi ? `, più ${liberi} ${liberi === 1 ? 'giorno' : 'giorni'} senza limite` : ''}`;
  return html`
    <section class="sezione" aria-labelledby="titolo-ore">
      <h2 id="titolo-ore">Ore di studio</h2>
      <p>Il massimo che vuoi studiare ogni giorno. ${riepilogo}</p>
      <div class="campo riga-tutti">
        <label for="ore-tutti">Stesse ore tutti i giorni</label>
        <select id="ore-tutti" name="ore-tutti">
          <option value="" selected>Scegli…</option>
          ${SCELTE_ORE.map((h) => html`<option value="${h}">${etichettaOre(h)}</option>`)}
        </select>
      </div>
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

// Sessione d'esami: in questi periodi il limite giornaliero sparisce (o diventa quello scelto).
export function sezioneSessione(imp, esito) {
  const sessioni = imp.sessioni ?? [];
  const massimo = imp.oreSessione ?? null;
  return html`
    <section class="sezione" aria-labelledby="titolo-sessione">
      <h2 id="titolo-sessione">Sessione d’esami</h2>
      <p>In sessione puoi studiare più del solito, anche tutto il tempo libero</p>
      <ul class="elenco elenco-ore">
        <li>
          <label for="ore-sessione">In sessione studio al massimo</label>
          <select id="ore-sessione" name="ore-sessione">
            <option value="" ${sel(massimo === null)}>Tutto il giorno</option>
            ${[6, 7, 8, 9, 10, 11, 12].map((h) => html`<option value="${h}" ${sel(massimo === h)}>${h} h</option>`)}
          </select>
        </li>
      </ul>
      ${sessioni.length ? html`
        <ul class="elenco elenco-tirocini">
          ${sessioni.map((x) => html`
            <li>
              <div class="tirocinio-nome numeri">Dal ${dataLunga(x.dal)} al ${dataLunga(x.al)}</div>
              <button type="button" class="tasto-testo" data-rimuovi-sessione="${x.id}" aria-label="Togli la sessione dal ${dataLunga(x.dal)} al ${dataLunga(x.al)}">Togli</button>
            </li>`)}
        </ul>` : ''}
      <details class="aggiungi" ${esito ? grezzo('open') : ''}>
        <summary>${PIU}Aggiungi un periodo di sessione</summary>
      <form class="modulo" data-modulo="sessione" novalidate>
        <div class="campi-due">
          <div class="campo"><label for="ses-dal">Dal</label><input id="ses-dal" name="dal" type="date"></div>
          <div class="campo"><label for="ses-al">Al</label><input id="ses-al" name="al" type="date"></div>
        </div>
        <p id="sessione-esito" class="esito${esito?.errore ? ' errore' : ''}" role="status">${esito?.errore ?? esito?.ok ?? ''}</p>
        <button type="submit" class="tasto-principale">Aggiungi periodo di sessione</button>
      </form>
      </details>
    </section>`;
}

const orarioOpz = (min) => `${String(Math.floor(min / 60) % 24).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;
const tra = (da, a, passo) => Array.from({ length: Math.floor((a - da) / passo) + 1 }, (_, i) => da + i * passo);

// La giornata di ognuno: quando studiare, da che ora a che ora, quanto serve per prepararsi prima delle lezioni.
export function sezioneGiornata(imp) {
  const g = { inizioMin: 480, fineMin: 1320, preparazioneMin: 60, preferenza: 'sera', ...(imp.giornata ?? {}) };
  return html`
    <section class="sezione" aria-labelledby="titolo-giornata">
      <h2 id="titolo-giornata">La tua giornata</h2>
      <p>Lo studio va solo in questi orari, attorno a lezioni e impegni</p>
      ${segmentato({ id: 'etichetta-preferenza', etichetta: 'Nei giorni di lezione studi', nome: 'preferenza', scelto: g.preferenza === 'mattina' ? 'mattina' : 'sera',
        opzioni: [{ valore: 'mattina', testo: 'Prima delle lezioni', id: 'pref-mattina' }, { valore: 'sera', testo: 'Dopo le lezioni', id: 'pref-sera' }] })}
      <p class="aiuto aiuto-sotto">Nei giorni liberi e in sessione si parte dall’inizio della giornata</p>
      <ul class="elenco elenco-ore">
        <li>
          <label for="giornata-inizio">La giornata inizia alle</label>
          <select id="giornata-inizio" name="giornata-inizio">${tra(240, 660, 30).map((m) => html`<option value="${m}" ${sel(g.inizioMin === m)}>${orarioOpz(m)}</option>`)}</select>
        </li>
        <li>
          <label for="giornata-fine">e finisce alle</label>
          <select id="giornata-fine" name="giornata-fine">${tra(1080, 1440, 30).map((m) => html`<option value="${m}" ${sel(g.fineMin === m)}>${m === 1440 ? '24:00' : orarioOpz(m)}</option>`)}</select>
        </li>
        <li>
          <label for="preparazione">Tempo per prepararti prima della prima lezione</label>
          <select id="preparazione" name="preparazione">${[0, 30, 45, 60, 90, 120].map((m) => html`<option value="${m}" ${sel(g.preparazioneMin === m)}>${m ? formatoDurata(m) : 'Niente'}</option>`)}</select>
        </li>
      </ul>
    </section>`;
}

const GIORNI_BREVI = ['Dom', 'Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab'];

// Impegni personali: sport, uscite, feste… Occupano la giornata come le lezioni.
export function sezioneImpegni(imp, esito) {
  const impegni = imp.impegni ?? [];
  const quando = (x) => (x.ricorrente
    ? ORDINE_GIORNI.filter((d) => x.giorni.includes(d)).map((d) => GIORNI_BREVI[d]).join(', ')
    : `${GIORNI[new Date(`${x.data}T12:00:00`).getDay()].toLowerCase()} ${dataLunga(x.data)}`);
  return html`
    <section class="sezione" aria-labelledby="titolo-impegni">
      <h2 id="titolo-impegni">Impegni personali</h2>
      <p>Sport, uscite, feste, lavoro: in quelle ore non si studia</p>
      ${impegni.length ? html`
        <ul class="elenco elenco-tirocini">
          ${impegni.map((x) => html`
            <li>
              <div>
                <div class="tirocinio-nome">${x.nome}</div>
                <div class="tirocinio-dettaglio numeri">${x.ricorrente ? 'Ogni ' : ''}${quando(x)} · ${orario(x.daMin)}–${x.aMin === 1440 ? '24:00' : orario(x.aMin)}</div>
              </div>
              <button type="button" class="tasto-testo" data-rimuovi-impegno="${x.id}" aria-label="Togli ${x.nome}">Togli</button>
            </li>`)}
        </ul>` : ''}
      <details class="aggiungi" ${esito ? grezzo('open') : ''}>
        <summary>${PIU}Aggiungi un impegno</summary>
      <form class="modulo modulo-impegno" data-modulo="impegno" novalidate>
        <div class="campo">
          <label for="imp-nome">Che impegno è</label>
          <input id="imp-nome" name="nome" type="text" autocomplete="off" placeholder="Per esempio Palestra">
        </div>
        ${segmentato({ id: 'etichetta-quando', etichetta: 'Quando', nome: 'ricorrente', scelto: 'si',
          opzioni: [{ valore: 'si', testo: 'Ogni settimana', id: 'imp-ricorrente' }, { valore: 'no', testo: 'Una volta sola', id: 'imp-una' }] })}
        <fieldset class="campo giorni-scelta solo-settimana">
          <legend>Giorni</legend>
          ${ORDINE_GIORNI.map((g) => html`<label class="chip"><input type="checkbox" name="giorni" value="${g}"><span>${GIORNI_BREVI[g]}</span></label>`)}
        </fieldset>
        <div class="campo solo-una-volta">
          <label for="imp-data">Giorno</label>
          <input id="imp-data" name="data" type="date">
        </div>
        <div class="campi-due">
          <div class="campo"><label for="imp-da">Dalle</label><input id="imp-da" name="da" type="time" value="18:00" step="900"></div>
          <div class="campo"><label for="imp-a">Alle</label><input id="imp-a" name="a" type="time" value="20:00" step="900"></div>
        </div>
        <p id="impegno-esito" class="esito${esito?.errore ? ' errore' : ''}" role="status">${esito?.errore ?? esito?.ok ?? ''}</p>
        <button type="submit" class="tasto-principale">Aggiungi impegno</button>
      </form>
      </details>
    </section>`;
}

export function sezioneSeguiti(imp, insegnamenti, veri) {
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

function sezioneOrari(orari, esito, inCorso) {
  const ultimo = orari?.ultima ? new Date(orari.ultima) : null;
  const quando = ultimo ? `${ultimo.toLocaleDateString('it-IT', { day: 'numeric', month: 'long' })} alle ${ultimo.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })}` : '';
  return html`
    <section class="sezione" aria-labelledby="titolo-orari">
      <h2 id="titolo-orari">Orari delle lezioni</h2>
      <p>Arrivano da soli da orari.units.it per il corso e l’anno scelti, e si aggiornano ogni 6 ore</p>
      ${orari?.lezioni?.length
        ? html`<p class="stato-import">${orari.etichetta}${orari.aa ? `, anno accademico ${orari.aa}/${String(orari.aa + 1).slice(2)}` : ''}: ${orari.messaggio}. Ultimo aggiornamento ${quando}</p>`
        : html`<p class="stato-import">${inCorso ? '' : 'Lezioni non ancora scaricate'}</p>`}
      <p id="orari-esito" class="esito${esito?.errore ? ' errore' : ''}" role="status" aria-live="polite">${esito?.errore ?? esito?.ok ?? ''}</p>
      <form class="modulo" data-modulo="orari">
        <button id="aggiorna-orari" type="submit" class="tasto-testo" ${inCorso ? grezzo('disabled') : ''}>${inCorso ? 'Scarico le lezioni…' : 'Aggiorna ora'}</button>
      </form>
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
      <details class="aggiungi" ${esitoTirocinio ? grezzo('open') : ''}>
        <summary>${PIU}Aggiungi un tirocinio</summary>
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
      </details>
    </section>`;
}

function sezioneAccount(email) {
  return html`
    <section class="sezione" aria-labelledby="titolo-account">
      <h2 id="titolo-account">Account</h2>
      <p>I tuoi dati sono salvati nel tuo account e li ritrovi su iPhone e iPad</p>
      <div class="riga-account">
        <span class="account-email">${email}</span>
        <button type="button" class="tasto-testo" data-esci>Esci</button>
      </div>
    </section>`;
}

// Prima le cose che si cambiano spesso, poi quelle impostate una volta sola.
const SEZIONI = [['titolo-giornata', 'Giornata'], ['titolo-ore', 'Ore di studio'], ['titolo-impegni', 'Impegni'], ['titolo-sessione', 'Sessione'],
  ['titolo-tirocini', 'Tirocini'], ['titolo-aspetto', 'Aspetto'], ['titolo-corso', 'Corso'], ['titolo-orari', 'Lezioni']];

export function vistaProfilo({ tema, corso, imp, insegnamenti, esitoOrari, esitoTirocinio, esitoImpegno, esitoSessione, orari, inCorso, email }) {
  return html`
    <header>
      <div class="testata">
        ${MARCHIO}
        <span class="corso">${corso}</span>
      </div>
      <h1 style="margin-top:20px">Profilo</h1>
    </header>
    <nav class="salta-a" aria-label="Sezioni del profilo">
      ${SEZIONI.map(([id, nome]) => html`<button type="button" class="pillola" data-vai="${id}">${nome}</button>`)}
    </nav>
    ${sezioneGiornata(imp)}
    ${sezioneOre(imp)}
    ${sezioneImpegni(imp, esitoImpegno)}
    ${sezioneSessione(imp, esitoSessione)}
    ${sezioneTirocini(imp, esitoTirocinio)}
    ${sezioneAspetto(tema)}
    ${sezioneCorso(imp)}
    ${sezioneOrari(orari, esitoOrari, inCorso)}
    ${sezioneSeguiti(imp, insegnamenti, Boolean(orari?.lezioni?.length))}
    ${email ? sezioneAccount(email) : ''}`;
}
