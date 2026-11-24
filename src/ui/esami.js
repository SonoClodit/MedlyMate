// Schermata Esami: a che punto sei e quale appello conviene. Calcoli in src/core/esami.js.
import { formatoDurata, dataLunga } from '../core/testi.js';
import { html, SPUNTA } from './html.js';

const quando = (n) => (n === 0 ? 'oggi' : n === 1 ? 'domani' : n > 0 ? `tra ${n} giorni` : 'passato');
const ore = (min) => formatoDurata(Math.round(min / 15) * 15);
const pctDi = (parte, tot) => `${Math.min(100, (parte / Math.max(1, tot)) * 100).toFixed(1)}%`;

function scheda(e) {
  const stato = e.stato === 'passato' ? 'Esame passato'
    : e.stato === 'a-rischio' ? `A rischio: mancano ${ore(e.mancantiMin)} anche usando tutto il tempo libero`
    : 'In linea: il piano copre tutto lo studio che serve';
  return html`
    <article class="esame" aria-labelledby="esame-${e.id}">
      <div class="esame-meta numeri">${dataLunga(e.data)} · ${quando(e.giorniMancanti)}${e.cfu ? ` · ${e.cfu} CFU` : ''}</div>
      <h2 id="esame-${e.id}" class="esame-nome">${e.nome}</h2>
      <div class="avanzamento" role="img" aria-label="${ore(e.fattiMin)} fatte, ${ore(e.pianificatiMin)} nel piano${e.mancantiMin ? `, ${ore(e.mancantiMin)} senza spazio` : ''}, su ${ore(e.fabbisognoMin)}">
        <i class="av-fatto" style="width:${pctDi(e.fattiMin, e.fabbisognoMin)}"></i>
        <i class="av-piano" style="width:${pctDi(e.pianificatiMin, e.fabbisognoMin)}"></i>
        <i class="av-manca" style="width:${pctDi(e.mancantiMin, e.fabbisognoMin)}"></i>
      </div>
      <div class="esame-ore numeri">${ore(e.fattiMin)} fatte su ${ore(e.fabbisognoMin)}${e.pianificatiMin ? ` · ${ore(e.pianificatiMin)} nel piano` : ''}</div>
      <p class="esame-stato${e.stato === 'a-rischio' ? ' rischio' : ''}">${stato}</p>
      ${e.appelli.length ? html`
        <h3 class="appelli-titolo">Appelli</h3>
        <ul class="appelli">
          ${e.appelli.map((a) => html`
            <li class="appello${a.scelto ? ' scelto' : ''}">
              <div class="appello-testo">
                <span class="appello-data numeri">${dataLunga(a.data)}</span>
                <span class="appello-verdetto${a.ok ? (a.blocca.length ? ' attenzione' : '') : ' no'}">${a.testo}</span>
              </div>
              <button type="button" class="tasto-scegli" data-appello="${e.id}|${a.data}" aria-pressed="${a.scelto ? 'true' : 'false'}"
                aria-label="${a.scelto ? 'Appello scelto' : 'Scegli l’appello'} del ${dataLunga(a.data)} per ${e.nome}">${a.scelto ? html`${SPUNTA}Scelto` : 'Scegli'}</button>
            </li>`)}
        </ul>` : ''}
    </article>`;
}

export function vistaEsami({ esami, corso, esempio }) {
  const aRischio = esami.filter((e) => e.stato === 'a-rischio').length;
  const attivi = esami.filter((e) => e.stato !== 'passato').length;
  return html`
    <header>
      <div class="testata">
        <span class="marchio">MedlyMate</span>
        <span class="corso">${corso}</span>
      </div>
      <h1 style="margin-top:20px">Esami</h1>
      <p class="frase">${attivi === 0 ? 'Nessun esame in programma.' : aRischio ? `${aRischio} ${aRischio === 1 ? 'esame è' : 'esami sono'} a rischio su ${attivi}.` : `${attivi} ${attivi === 1 ? 'esame' : 'esami'} in programma, tutti in linea.`}</p>
    </header>
    <ul class="legenda legenda-esami" aria-hidden="true">
      <li><i style="background:var(--accento)"></i>Fatto</li>
      <li><i class="piano"></i>Nel piano</li>
      <li><i style="background:var(--recupero)"></i>Senza spazio</li>
    </ul>
    <div class="esami">${esami.map(scheda)}</div>
    <p class="nota">Scegliendo un appello il piano si ricalcola su quella data.${esempio ? ' Stai vedendo dati d’esempio.' : ''}</p>`;
}
