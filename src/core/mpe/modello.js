// Maximum Preparation Engine (MPE), il modello statistico. Tutto in ore per CFU sulla scala logaritmica (le ore
// di studio hanno code lunghe verso l'alto). Formula e provenienza dei coefficienti in taratura/MPE.md.
//
// Per un esame con n risposte valide (superato, ore dichiarate):
//   y_i = ln(ore_i / CFU)                       m = mediana pesata di y, s = MAD di y (robuste ai valori estremi)
//   s² regolarizzata = (n·s² + k·σ²) / (n + k)  σ = dispersione tipica degli esami misurati, k = PARAMETRI.kScala
//   posizione = (n/s²·m + μ/τ²) / (n/s² + 1/τ²) media precisione-pesata tra esame e gruppo (stima gerarchica)
//   varianza della posizione v = 1 / (n/s² + 1/τ²)
//   ore per CFU al quantile p = exp(posizione + z_p · √(s² + v))
// Senza risposte: posizione = μ e v = τ² (intervallo più largo). "Consigliate" = media tra studio individuale UniTS, ore
// dello studente medio (50° percentile) e ore del quarto che ha investito di più (75°, senza UniTS solo questo); con almeno 8 risposte mai sotto il loro quarto più
// alto (la MAD guarda solo il centro e non vede chi ha studiato molto); con almeno 5 voti da 30 mai sotto la loro
// mediana; mai sotto lo studio individuale previsto dal regolamento.
// Il gruppo degli esami generali è una base fissa per CFU (BASE): le risposte correggono solo l'esame a cui si riferiscono.
import { medianaPesata, madPesata, quantilePesato, Z } from './statistica.js';
import { fasciaVoto } from './osservazioni.js';

export const VERSIONE_MPE = 'mpe-3.0 (29/12/2026)';
export const PARAMETRI = Object.freeze({
  quantileConsigliato: 0.75, // obiettivo: massima preparazione, non il minimo per passare
  intervallo: [0.25, 0.9], // intervallo di previsione mostrato
  kScala: 3, // quante "risposte" vale la dispersione del gruppo nel regolarizzare quella dell'esame
  sMin: 0.15, // dispersione minima su scala log (evita intervalli finti stretti con risposte tutte uguali)
  tau2Min: 0.02, // varianza minima tra esami
  nQuarto: 8, // risposte necessarie per usare il loro 75° percentile come minimo
  nTop: 5, // voti da 30 necessari per usare la loro distribuzione
  oreMin: 0.5, // ore minime per il logaritmo (risposte da 0 ore)
  estremiZ: 3, // oltre 3 MAD dalla mediana: valore segnalato come estremo (resta nei dati)
  pesi: null, // null = tutte le risposte uguali; per l'analisi di sensibilità { contate, precisa, occhio }
});
// Base per CFU degli esami generali: 25 pagine per CFU (carico.js), 11,7 ore lo studente medio e 21,5 il quarto più preparato. Valori fissati dalle prime 13
// risposte e non più ricalcolati: tre risposte in più sul 1° anno di Medicina non devono togliere ore ad Anatomia o a
// Odontoiatria. Sta tra lo studio individuale (circa 13 h/CFU) e l'impegno totale previsto (25 h/CFU).
export const BASE = Object.freeze({ mu: 2.4567, tau2: 0.341, sigma: 0.6968, nEsami: 9 });
// gruppo di ripiego quando non ci sono almeno due esami misurati: il valore di prima (15 h/CFU) con incertezza ampia
const PRIOR_RIPIEGO = { mu: Math.log(15), tau2: 0.25, sigma: 0.6, nEsami: 0 };

export const valide = (oss) => (oss ?? []).filter((o) => o.esito === 'superato' && o.ore !== null && o.ore !== undefined);
const logOre = (o, cfu, par) => Math.log(Math.max(o.ore, par.oreMin) / cfu);
const pesoDi = (o, par) => (par.pesi ? par.pesi[o.qualita] ?? Math.min(...Object.values(par.pesi)) : 1);

function posizioneEsame(oss, cfu, par) {
  const u = valide(oss);
  if (!u.length) return null;
  const y = u.map((o) => logOre(o, cfu, par)), w = u.map((o) => pesoDi(o, par));
  return { u, y, w, m: medianaPesata(y, w), s: u.length >= 3 ? Math.max(par.sMin, madPesata(y, w)) : null };
}

/** gruppo (livello superiore): esami misurati con almeno 3 risposte. @param {{oss: object[], cfu: number}[]} esami */
export function stimaPrior(esami, par = PARAMETRI) {
  const misurati = esami.map((e) => posizioneEsame(e.oss, e.cfu, par)).filter((p) => p && p.u.length >= 3);
  if (misurati.length < 2) return { ...PRIOR_RIPIEGO };
  const m = misurati.map((p) => p.m);
  const media = m.reduce((t, x) => t + x, 0) / m.length;
  const varTra = m.reduce((t, x) => t + (x - media) ** 2, 0) / (m.length - 1);
  const rumore = misurati.reduce((t, p) => t + p.s ** 2 / p.u.length, 0) / misurati.length;
  return { mu: medianaPesata(m), tau2: Math.max(par.tau2Min, varTra - rumore), sigma: medianaPesata(misurati.map((p) => p.s)), nEsami: misurati.length };
}

const LIVELLI = ['bassa', 'limitata', 'discreta', 'buona'];
export const abbassa = (livello, di = 1) => LIVELLI[Math.max(0, LIVELLI.indexOf(livello) - di)];

/**
 * Stima per un esame, in ore per CFU teorico.
 * @param {{ oss: object[], cfu: number, prior: {mu:number,tau2:number,sigma:number}, studioUfficiale?: number|null, par?: typeof PARAMETRI }} a
 */
export function stimaEsame({ oss, cfu, prior, studioUfficiale = null, par = PARAMETRI }) {
  const p = posizioneEsame(oss, cfu, par);
  const n = p?.u.length ?? 0;
  let posizione, v, s2;
  if (n) {
    const s = p.s ?? prior.sigma;
    s2 = (n * s ** 2 + par.kScala * prior.sigma ** 2) / (n + par.kScala);
    const prec = n / s2 + 1 / prior.tau2;
    posizione = (n / s2 * p.m + prior.mu / prior.tau2) / prec;
    v = 1 / prec;
  } else {
    posizione = prior.mu; v = prior.tau2; s2 = prior.sigma ** 2;
  }
  const sd = Math.sqrt(s2 + v);
  const q = (x) => Math.exp(posizione + Z[x] * sd);
  let consigliate = q(par.quantileConsigliato);
  if (n >= par.nQuarto) consigliate = Math.max(consigliate, Math.exp(quantilePesato(p.y, p.w, par.quantileConsigliato)));
  // massima preparazione: con abbastanza voti da 30 (lode compresa) la soglia non scende sotto la loro mediana
  const top = n ? p.u.map((o, i) => [o, i]).filter(([o]) => o.voto === 30) : [];
  if (top.length >= par.nTop) consigliate = Math.max(consigliate, Math.exp(medianaPesata(top.map(([, i]) => p.y[i]), top.map(([, i]) => p.w[i]))));
  const quarto = consigliate;
  // valore realistico: media tra studio individuale UniTS, studente medio e quarto più preparato. Mai sotto UniTS: pesa
  // sugli esami leggeri e su quelli dove ha risposto soprattutto chi partiva avvantaggiato
  if (studioUfficiale) consigliate = (studioUfficiale + q(0.5) + quarto) / 3;
  const minimoRegolamento = Boolean(studioUfficiale) && consigliate < studioUfficiale;
  if (minimoRegolamento) consigliate = studioUfficiale;
  const alto = Math.max(q(par.intervallo[1]), quarto, consigliate);
  const estremi = n >= 3 ? p.y.filter((y) => Math.abs(y - p.m) / p.s > par.estremiZ).length : 0;
  const fasce = {};
  for (const o of (n ? p.u : [])) {
    const f = fasciaVoto(o);
    if (f) (fasce[f] ??= { n: 0, ore: [] }).ore.push(o.ore);
  }
  for (const f of Object.values(fasce)) { f.n = f.ore.length; f.mediana = medianaPesata(f.ore); delete f.ore; }
  const misurate = n ? p.u.filter((o) => o.qualita === 'contate' || o.qualita === 'precisa').length / n : 0;
  const affidabilita = n >= 10 && misurate >= 0.5 ? 'buona' : n >= 8 ? 'discreta' : n >= 3 ? 'limitata' : 'bassa';
  return {
    n, nTop: top.length, nonSuperati: (oss ?? []).filter((o) => o.esito === 'non-superato').length, estremi, fasce,
    quotaMisurate: Math.round(misurate * 100) / 100,
    basso: q(par.intervallo[0]), centro: q(0.5), quarto, consigliate, alto,
    affidabilita, fonte: n ? 'questionario' : 'piano', minimoRegolamento,
  };
}
