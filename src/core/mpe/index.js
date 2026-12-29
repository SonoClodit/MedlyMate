// Interfaccia del Maximum Preparation Engine per il resto dell'app: per un esame del piano restituisce le ore
// consigliate realistiche, le ore tipiche, l'intervallo, l'affidabilità, la fonte e il perché.
// Dati: src/data/mpe.json (questionario e schede ufficiali UniTS, da taratura/prepara-mpe.mjs).
import MPE from '../../data/mpe.json' with { type: 'json' };
import { stimaPrior, stimaEsame, abbassa, BASE, PARAMETRI, VERSIONE_MPE } from './modello.js';
import { PESO_IMPEGNO, UNITS_PER_CFU, impegnoDi } from './criterio.js';
import { delSemestreFiltro } from './osservazioni.js';
import { attivitaPer, NOMI_MODALITA } from './modalita.js';
import { ORE_PER_CFU_PRATICO, PAGINE_PER_CFU } from '../carico.js';

export { VERSIONE_MPE } from './modello.js';
export const oreRimanenti = (consigliate, fatte) => Math.max(0, consigliate - fatte);

// le lingue dipendono dal livello di partenza: fanno gruppo a sé, non si mescolano agli altri esami
const famiglia = (nome) => (/INGLESE/i.test(nome) ? 'lingua' : 'generale');
const REGIME_ATTUALE = 'semestre-filtro'; // chi è al 1° anno dal 2025/26 segue il semestre filtro

function osservazioniPer(dati, chiave, nome, regime) {
  const tutte = dati.osservazioni[chiave] ?? [];
  if (!delSemestreFiltro(nome)) return { oss: tutte, misto: false };
  const stesse = tutte.filter((o) => o.regime === regime);
  // regimi diversi non si mescolano; solo se il regime giusto ha meno di 3 risposte si usano anche le altre, dichiarandolo
  return stesse.filter((o) => o.esito === 'superato' && o.ore !== null).length >= 3 || !tutte.length ? { oss: stesse, misto: false } : { oss: tutte, misto: true };
}

const cachePrior = new WeakMap();
function priorPer(dati, fam, par) {
  if (fam === 'generale') return BASE; // fissa: vedi modello.js
  let m = cachePrior.get(dati);
  if (!m) cachePrior.set(dati, (m = new Map()));
  const k = `${fam}|${JSON.stringify(par.pesi)}`;
  if (!m.has(k)) {
    const esami = Object.entries(dati.osservazioni)
      .filter(([chiave]) => famiglia(chiave.split('|')[2]) === fam)
      .map(([chiave, oss]) => ({ oss: osservazioniPer(dati, chiave, chiave.split('|')[2], REGIME_ATTUALE).oss, cfu: dati.schede[chiave]?.cfu }))
      .filter((e) => e.cfu);
    m.set(k, stimaPrior(esami, par));
  }
  return m.get(k);
}

const h = (x) => Math.round(x);

/**
 * @param {{corso:string, anno:number, nome:string, cfu:number, cfuPratici?:number, regime?:string}} esame
 * @param {{dati?:object, fattore?:number, par?:typeof PARAMETRI}} [opzioni]
 */
export function stimaMpe({ corso, anno, nome, cfu, cfuPratici = 0 }, { dati = MPE, fattore = 1, par = PARAMETRI, regime = REGIME_ATTUALE } = {}) {
  const chiave = `${corso}|${anno}|${nome}`;
  const scheda = dati.schede[chiave] ?? null;
  // Odontoiatria non ha ancora un questionario. Eccezione motivata: Biologia, Chimica e Fisica del semestre filtro
  // sono la stessa prova nazionale per i due corsi, quindi valgono le risposte degli studenti di Medicina.
  let sorgente = chiave, fonteMedicina = false;
  if (!dati.osservazioni[chiave] && corso === 'odontoiatria' && anno === 1 && delSemestreFiltro(nome) && dati.osservazioni[`medicina|1|${nome}`]) {
    sorgente = `medicina|1|${nome}`; fonteMedicina = true;
  }
  const filtro = delSemestreFiltro(nome) && anno === 1;
  const { oss, misto } = osservazioniPer(dati, sorgente, nome, regime);
  const cfuOss = dati.schede[sorgente]?.cfu ?? cfu;
  const fam = famiglia(nome), impegno = fam === 'generale' ? impegnoDi(nome) : null;
  const gruppo = priorPer(dati, fam, par);
  // il criterio vale solo senza risposte: chi ha le sue risposte resta su quelle
  const prior = impegno && !oss.length ? { ...gruppo, mu: gruppo.mu + Math.log(PESO_IMPEGNO[impegno]) } : gruppo;
  // con i tirocini la media della scheda scende, ma la teoria resta a 13 h/CFU; le lingue tengono il valore della scheda
  const studioUfficiale = impegno && (cfuPratici > 0 || !scheda?.studioUfficialePerCfu) ? UNITS_PER_CFU : scheda?.studioUfficialePerCfu ?? null;
  const s = stimaEsame({ oss, cfu: cfuOss, prior, studioUfficiale, par });
  // a un decimale di ora per CFU (6 minuti): unire o separare i moduli dà sempre lo stesso totale in minuti
  const d1 = (x) => Math.round(x * 10) / 10;
  for (const k of ['basso', 'centro', 'consigliate', 'alto']) s[k] = d1(s[k]);
  let affidabilita = s.affidabilita;
  if (misto) affidabilita = abbassa(affidabilita);
  if (fonteMedicina) affidabilita = abbassa(affidabilita);
  const teorici = Math.max(0, cfu - cfuPratici);
  const totale = (x) => (x * teorici + ORE_PER_CFU_PRATICO * Math.min(cfu, cfuPratici)) * fattore;
  const fonte = s.n ? (fonteMedicina ? 'questionario-medicina' : 'questionario') : 'piano';
  return {
    versione: VERSIONE_MPE, chiave, fonte, impegno, regime: filtro ? regime : 'unico', n: s.n, nTop: s.nTop, nonSuperati: s.nonSuperati,
    estremi: s.estremi, fasce: s.fasce, quotaMisurate: s.quotaMisurate, affidabilita,
    orePerCfu: s.consigliate, paginePreviste: teorici * PAGINE_PER_CFU, fattore,
    ore: { basso: totale(s.basso), tipiche: totale(s.centro), consigliate: totale(s.consigliate), alto: totale(s.alto) },
    modalita: scheda?.modalita ?? null, attivita: attivitaPer(scheda?.modalita ?? null),
    studioUfficialePerCfu: scheda?.studioUfficialePerCfu ?? null,
    motivazione: motivazione({ s, fonte, filtro, misto, teorici, impegno, scheda, totale }),
    parametri: { quantile: par.quantileConsigliato, intervallo: par.intervallo, pesi: par.pesi },
  };
}

function motivazione({ s, fonte, filtro, misto, teorici, impegno, scheda, totale }) {
  const parti = [];
  if (fonte === 'piano') {
    const come = { leggero: 'come gli esami più leggeri del questionario (Statistica, Scienze umane)', impegnativo: 'come l’Anatomia del 1° anno, la più pesante del questionario', pieno: 'come la maggior parte degli esami del questionario' }[impegno];
    parti.push(`Per questo esame non c’è ancora nessuna risposta al questionario: le ore vengono dal piano di studi, ${teorici} CFU di teoria con ${PAGINE_PER_CFU} pagine per CFU (circa ${teorici * PAGINE_PER_CFU} pagine)${come ? ` e circa ${Math.round((s.consigliate * 60) / PAGINE_PER_CFU)} minuti per pagina, ${come}` : ''}. Se il tuo materiale è più lungo, scrivi le pagine e le ore aumentano.`);
  } else {
    const chi = fonte === 'questionario-medicina'
      ? `${s.n} studenti di Medicina (la prova del semestre filtro è la stessa per Odontoiatria; nessuna risposta di Odontoiatria per ora)`
      : `${s.n} studenti che l’hanno superato${filtro ? (misto ? ' (regimi diversi insieme: poche risposte del semestre filtro)' : ' nel semestre filtro') : ''}`;
    parti.push(`Dalle risposte di ${chi}: metà ha studiato almeno ${h(totale(s.centro))} h.`);
    parti.push(`Un quarto ne ha fatte almeno ${h(totale(s.quarto))}.`);
    if (s.quotaMisurate < 0.5) parti.push('Quasi tutte le ore sono stimate a memoria, non contate.');
    if (s.nonSuperati) parti.push(`${s.nonSuperati} ${s.nonSuperati === 1 ? 'studente che l’ha sostenuto non l’ha' : 'studenti che l’hanno sostenuto non l’hanno'} ancora superato: le loro ore non entrano nella stima.`);
  }
  if (s.minimoRegolamento) parti.push('Le ore consigliate sono quelle dello studio individuale UniTS: gli studenti di solito ne fanno meno.');
  else if (impegno) parti.push('Le ore consigliate sono la media tra lo studio individuale UniTS, lo studente medio e il quarto che studia di più.');
  if (scheda?.modalita) parti.push(`Esame: ${NOMI_MODALITA[scheda.modalita]} (scheda UniTS).`);
  if (scheda?.studioUfficialePerCfu) parti.push(`Il regolamento prevede circa ${String(scheda.studioUfficialePerCfu).replace('.', ',')} h di studio individuale per CFU, oltre alle lezioni.`);
  return parti.join(' ');
}
