// Schermate prima dell'app: accesso, nuova password, configurazione iniziale in tre passi.
import { html, grezzo } from './html.js';
import { sezioneCorso, sezioneOre, sezioneSeguiti, sezioneGiornata } from './profilo.js';
import { PASSI } from '../core/sincronia.js';

// La barra del giorno come segno dell'app: lezioni, recupero, studio.
const BARRA = grezzo(`
  <div class="barra barra-marchio" aria-hidden="true"><div class="barra-segmenti">
    <div class="seg seg-lezione" style="left:7%;width:29%"></div>
    <div class="seg seg-lezione attaccata" style="left:43%;width:21%"></div>
    <div class="seg seg-recupero" style="left:71%;width:7%"></div>
    <div class="seg seg-studio" style="left:78%;width:18%"></div>
  </div></div>`);

const TESTI = {
  accedi: { titolo: 'Accedi', invio: 'Accedi', password: 'current-password' },
  registrati: { titolo: 'Crea il tuo account', invio: 'Crea l’account', password: 'new-password' },
  recupera: { titolo: 'Password dimenticata', invio: 'Mandami il link', password: null },
};

export function vistaAccesso({ modo = 'accedi', esito, email = '' }) {
  const t = TESTI[modo];
  return html`
    <div class="accesso">
      <header>
        <span class="marchio">MedlyMate</span>
        <h1 class="accesso-titolo">Dal calendario delle lezioni alla data dell’esame</h1>
        <p class="frase">Il piano di studio per Medicina e Odontoiatria a Trieste: quanto studiare ogni giorno, e cosa recuperare.</p>
        ${BARRA}
      </header>
      <section class="sezione" aria-labelledby="titolo-accesso">
        <h2 id="titolo-accesso">${t.titolo}</h2>
        ${modo === 'recupera' ? html`<p>Ti mandiamo un’email con il link per sceglierne una nuova</p>` : ''}
        ${modo === 'registrati' ? html`<p>Almeno 8 caratteri. Dopo ti arriva un’email per confermare l’indirizzo</p>` : ''}
        <form class="modulo" data-modulo="accesso" data-modo="${modo}" novalidate>
          <div class="campo">
            <label for="acc-email">Email</label>
            <input id="acc-email" name="email" type="email" inputmode="email" autocomplete="email" autocapitalize="off" spellcheck="false" value="${email}" required>
          </div>
          ${t.password ? html`
            <div class="campo">
              <label for="acc-password">Password</label>
              <input id="acc-password" name="password" type="password" autocomplete="${t.password}" ${modo === 'registrati' ? grezzo('minlength="8"') : ''} required>
            </div>` : ''}
          <p id="accesso-esito" class="esito${esito?.errore ? ' errore' : ''}" role="status" aria-live="polite">${esito?.errore ?? esito?.ok ?? ''}</p>
          <button type="submit" class="tasto-principale tasto-largo" ${esito?.inCorso ? grezzo('disabled') : ''}>${esito?.inCorso ? 'Un momento…' : t.invio}</button>
        </form>
        <div class="altri-modi">
          ${modo !== 'accedi' ? html`<button type="button" class="link" data-modo-accesso="accedi">Hai già un account? Accedi</button>` : ''}
          ${modo !== 'registrati' ? html`<button type="button" class="link" data-modo-accesso="registrati">Non hai un account? Crealo</button>` : ''}
          ${modo === 'accedi' ? html`<button type="button" class="link" data-modo-accesso="recupera">Password dimenticata</button>` : ''}
        </div>
      </section>
    </div>`;
}

export function vistaNuovaPassword({ esito }) {
  return html`
    <div class="accesso">
      <header><span class="marchio">MedlyMate</span></header>
      <section class="sezione" aria-labelledby="titolo-nuova">
        <h1 id="titolo-nuova" class="accesso-titolo">Scegli una nuova password</h1>
        <form class="modulo" data-modulo="nuova-password" novalidate>
          <div class="campo">
            <label for="nuova-password">Nuova password</label>
            <input id="nuova-password" name="password" type="password" autocomplete="new-password" minlength="8" required>
          </div>
          <p id="nuova-esito" class="esito${esito?.errore ? ' errore' : ''}" role="status" aria-live="polite">${esito?.errore ?? esito?.ok ?? ''}</p>
          <button type="submit" class="tasto-principale tasto-largo">Salva la password</button>
        </form>
      </section>
    </div>`;
}

const TITOLI_PASSI = { corso: 'Il tuo corso', lezioni: 'Le tue lezioni', ore: 'Quando e quanto studiare' };

export function vistaConfigurazione({ passo, imp, insegnamenti, orari, esitoOrari, inCorso }) {
  const n = PASSI.indexOf(passo) + 1;
  let corpo;
  if (passo === 'corso') {
    corpo = html`${sezioneCorso(imp)}`;
  } else if (passo === 'lezioni') {
    const stato = inCorso ? 'Scarico le lezioni da orari.units.it…'
      : orari?.lezioni?.length ? `${orari.etichetta}: ${orari.messaggio}`
      : esitoOrari?.errore ?? 'Lezioni non ancora scaricate';
    corpo = html`
      <section class="sezione" aria-labelledby="titolo-lezioni-conf">
        <h2 id="titolo-lezioni-conf">Lezioni da orari.units.it</h2>
        <p class="stato-import${esitoOrari?.errore && !orari?.lezioni?.length ? ' errore' : ''}" role="status" aria-live="polite">${stato}</p>
        ${!inCorso && !orari?.lezioni?.length ? html`<form class="modulo" data-modulo="orari"><button id="aggiorna-orari" type="submit" class="tasto-testo">Riprova</button></form>` : ''}
      </section>
      ${orari?.lezioni?.length ? sezioneSeguiti(imp, insegnamenti, true) : html`<p class="aiuto">Puoi andare avanti lo stesso: le lezioni arrivano appena il sito risponde</p>`}`;
  } else {
    corpo = html`${sezioneGiornata(imp)}${sezioneOre(imp)}<p class="aiuto">Impegni personali (sport, uscite…) e tirocini li aggiungi poi in Profilo</p>`;
  }
  return html`
    <div class="configurazione">
      <header>
        <div class="testata"><span class="marchio">MedlyMate</span><span class="corso numeri">Passo ${n} di ${PASSI.length}</span></div>
        <h1 style="margin-top:20px">${TITOLI_PASSI[passo]}</h1>
        <div class="passi" aria-hidden="true">${PASSI.map((p, i) => html`<i class="${i < n ? 'fatto' : ''}"></i>`)}</div>
      </header>
      ${corpo}
      <div class="azioni-configurazione">
        ${n > 1 ? html`<button type="button" class="tasto-testo" data-passo="indietro">Indietro</button>` : html`<span></span>`}
        <button type="button" class="tasto-principale" data-passo="avanti" ${passo === 'lezioni' && inCorso ? grezzo('disabled') : ''}>${n === PASSI.length ? 'Entra in MedlyMate' : 'Avanti'}</button>
      </div>
    </div>`;
}
