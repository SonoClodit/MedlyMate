// Schermata Esami: gli esami del proprio anno, le date degli appelli e quale dare. Calcoli in src/core/esami.js.
import { formatoDurata, dataLunga, nomeLeggibile } from '../core/testi.js';
import { html, grezzo, SPUNTA } from './html.js';

const quando = (n) => (n === 0 ? 'oggi' : n === 1 ? 'domani' : n > 0 ? `tra ${n} giorni` : 'passato');
const ore = (min) => (min < 8 ? '0 h' : formatoDurata(Math.round(min / 15) * 15));
const pctDi = (parte, tot) => `${Math.min(100, (parte / Math.max(1, tot)) * 100).toFixed(1)}%`;
// identificativo stabile per i campi di un esame (non dipende dalla posizione nell'elenco)
const chiave = (id) => id.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const X = grezzo('<svg class="icona" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17"/></svg>');

function appelli(e) {
  const k = chiave(e.id);
  return html`
    ${e.appelli.length ? html`
      <ul class="appelli">
        ${e.appelli.map((a) => html`
          <li class="appello${a.scelto ? ' scelto' : ''}">
            <div class="appello-testo">
              <span class="appello-data numeri">${dataLunga(a.data)}</span>
              <span class="appello-verdetto${a.ok ? (a.blocca.length ? ' attenzione' : '') : ' no'}">${a.testo}</span>
            </div>
            <button type="button" class="tasto-scegli" data-appello="${e.id}|${a.data}" aria-pressed="${a.scelto ? 'true' : 'false'}"
              aria-label="${a.scelto ? 'Appello scelto, tocca per toglierlo' : 'Scegli l’appello'} del ${dataLunga(a.data)} per ${e.nome}">${a.scelto ? html`${SPUNTA}Scelto` : 'Scegli'}</button>
            <button type="button" class="tasto-x" data-rimuovi-appello="${e.id}|${a.data}" aria-label="Togli l’appello del ${dataLunga(a.data)} di ${e.nome}">${X}</button>
          </li>`)}
      </ul>` : ''}
    <form class="aggiungi-appello" data-modulo="appello" data-esame="${e.id}" novalidate>
      <label for="appello-${k}">Aggiungi un appello</label>
      <div class="riga-aggiungi">
        <input id="appello-${k}" name="data" type="date" aria-describedby="appello-${k}-esito">
        <button type="submit" class="tasto-testo">Aggiungi</button>
      </div>
      <p id="appello-${k}-esito" class="esito" role="status"></p>
    </form>`;
}

const cfu = (n) => String(n).replace('.', ',');

// Editor dei moduli: dividere un esame in parti con esami in date diverse, ognuna con i suoi CFU.
function editorModuli(gruppo, info) {
  const k = chiave(gruppo);
  const righe = info.attuali?.length ? [...info.attuali, { nome: '', cfu: '' }]
    : info.suggeriti.length ? [...info.suggeriti.map((nome) => ({ nome, cfu: '' })), { nome: '', cfu: '' }]
    : [{ nome: '', cfu: '' }, { nome: '', cfu: '' }, { nome: '', cfu: '' }];
  return html`
    <details class="moduli" ${info.aperto ? grezzo('open') : ''}>
      <summary>${info.attuali ? `Moduli di ${nomeLeggibile(gruppo)}: modifica o riunisci` : 'Esame in più parti? Dividi in moduli'}</summary>
      <form class="modulo-moduli" data-modulo="moduli" data-esame="${gruppo}" novalidate>
        <p class="aiuto">Ogni modulo avrà i suoi appelli e il suo carico di studio. I CFU devono fare in tutto ${cfu(info.cfu)}, come l’esame intero</p>
        <div class="righe-moduli">
          <span class="intestazione" aria-hidden="true">Modulo</span><span class="intestazione" aria-hidden="true">CFU</span>
          ${righe.map((m, j) => html`
            <input id="mod-${k}-nome-${j}" name="nome" type="text" value="${m.nome}" autocomplete="off" aria-label="Nome del modulo ${j + 1}" placeholder="Nome del modulo">
            <input id="mod-${k}-cfu-${j}" name="cfu" type="text" inputmode="decimal" value="${m.cfu === '' ? '' : cfu(m.cfu)}" aria-label="CFU del modulo ${j + 1}" placeholder="0">`)}
        </div>
        <p id="mod-${k}-esito" class="esito" role="status"></p>
        <div class="azioni-moduli">
          <button type="submit" class="tasto-principale">Salva i moduli</button>
          ${info.attuali ? html`<button type="button" class="tasto-testo" data-riunisci="${gruppo}">Riunisci in un solo esame</button>` : ''}
        </div>
      </form>
    </details>`;
}

function scheda(e, i, moduliInfo, editorFatti) {
  // l'editor dei moduli sta sulla prima scheda dell'esame (o del primo suo modulo)
  const gruppo = e.gruppo ?? e.id;
  const info = moduliInfo[gruppo];
  const editor = info && !editorFatti.has(gruppo) ? (editorFatti.add(gruppo), editorModuli(gruppo, info)) : '';
  const meta = e.gruppo ? `Modulo di ${nomeLeggibile(e.gruppo)} · ` : '';
  return schedaBase(e, i, meta, editor);
}

function schedaBase(e, i, metaModulo, editor) {
  if (e.stato === 'senza-data') {
    return html`
      <article class="esame senza-data" aria-labelledby="esame-${i}">
        <div class="esame-meta numeri">${metaModulo}${cfu(e.cfu)} CFU · ${ore(e.fabbisognoMin)} di studio stimate</div>
        <h2 id="esame-${i}" class="esame-nome">${e.nome}</h2>
        <p class="esame-stato">${e.appelli.length ? 'Scegli l’appello che vuoi dare: solo allora entra nel piano' : 'Nessun appello: aggiungi le date per metterlo nel piano'}</p>
        ${appelli(e)}
        ${editor}
      </article>`;
  }
  const stato = e.stato === 'passato' ? 'La data scelta è passata'
    : e.stato === 'a-rischio' ? `A rischio: mancano ${ore(e.mancantiMin)} anche usando tutto il tempo libero`
    : 'In linea: il piano copre tutto lo studio che serve';
  return html`
    <article class="esame" aria-labelledby="esame-${i}">
      <div class="esame-meta numeri">${metaModulo}${dataLunga(e.data)} · ${quando(e.giorniMancanti)} · ${cfu(e.cfu)} CFU</div>
      <h2 id="esame-${i}" class="esame-nome">${e.nome}</h2>
      <div class="avanzamento" role="img" aria-label="${ore(e.fattiMin)} fatte, ${ore(e.pianificatiMin)} nel piano${e.mancantiMin ? `, ${ore(e.mancantiMin)} senza spazio` : ''}, su ${ore(e.fabbisognoMin)}">
        <i class="av-fatto" style="width:${pctDi(e.fattiMin, e.fabbisognoMin)}"></i>
        <i class="av-piano" style="width:${pctDi(e.pianificatiMin, e.fabbisognoMin)}"></i>
        <i class="av-manca" style="width:${pctDi(e.mancantiMin, e.fabbisognoMin)}"></i>
      </div>
      <div class="esame-ore numeri">${ore(e.fattiMin)} fatte su ${ore(e.fabbisognoMin)}${e.pianificatiMin ? ` · ${ore(e.pianificatiMin)} nel piano` : ''}</div>
      <p class="esame-stato${e.stato === 'a-rischio' ? ' rischio' : ''}">${stato}</p>
      <h3 class="appelli-titolo">Appelli</h3>
      ${appelli(e)}
      ${editor}
    </article>`;
}

export function vistaEsami({ esami, corso, moduliInfo = {} }) {
  const editorFatti = new Set();
  const inPiano = esami.filter((e) => e.stato === 'in-linea' || e.stato === 'a-rischio');
  const aRischio = inPiano.filter((e) => e.stato === 'a-rischio').length;
  const senza = esami.filter((e) => e.stato === 'senza-data').length;
  let frase = 'Nessun esame nel piano: aggiungi le date degli appelli e scegli quale dare.';
  if (inPiano.length) {
    frase = aRischio ? `${aRischio} ${aRischio === 1 ? 'esame è' : 'esami sono'} a rischio su ${inPiano.length} nel piano.` : `${inPiano.length} ${inPiano.length === 1 ? 'esame nel piano' : 'esami nel piano'}, tutti in linea.`;
    if (senza) frase += ` ${senza} ${senza === 1 ? 'è' : 'sono'} ancora senza data.`;
  }
  return html`
    <header>
      <div class="testata">
        <span class="marchio">MedlyMate</span>
        <span class="corso">${corso}</span>
      </div>
      <h1 style="margin-top:20px">Esami</h1>
      <p class="frase">${frase}</p>
    </header>
    ${inPiano.length ? html`
      <ul class="legenda legenda-esami" aria-hidden="true">
        <li><i style="background:var(--accento)"></i>Fatto</li>
        <li><i class="piano"></i>Nel piano</li>
        <li><i style="background:var(--recupero)"></i>Senza spazio</li>
      </ul>` : ''}
    <div class="esami">${esami.map((e, i) => scheda(e, i, moduliInfo, editorFatti))}</div>
    <p class="nota">Gli esami sono quelli del piano di studi 2025/26 di UniTS. Le ore di studio sono una stima di 15 ore per CFU, da tarare. Per ora le date degli appelli si inseriscono a mano.</p>`;
}
