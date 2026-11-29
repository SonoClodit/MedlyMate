// Validazione del Maximum Preparation Engine sul questionario (leave-one-out) e analisi di sensibilità.
// Uso: node taratura/valida-mpe.mjs   (legge src/data/mpe.json; stampa tabelle in Markdown)
import MPE from '../src/data/mpe.json' with { type: 'json' };
import { stimaEsame, stimaPrior, valide, PARAMETRI } from '../src/core/mpe/modello.js';
import { stimaMpe } from '../src/core/mpe/index.js';
import { medianaPesata } from '../src/core/mpe/statistica.js';
import { delSemestreFiltro } from '../src/core/mpe/osservazioni.js';

const lingua = (k) => /INGLESE/.test(k);
const ossPer = (k) => { const nome = k.split('|')[2]; const t = MPE.osservazioni[k]; return delSemestreFiltro(nome) ? t.filter((o) => o.regime === 'semestre-filtro') : t; };
const esami = Object.keys(MPE.osservazioni).filter((k) => !lingua(k) && valide(ossPer(k)).length >= 3);
const cfu = (k) => MPE.schede[k].cfu;
const fmt = (x, d = 1) => (Number.isFinite(x) ? x.toFixed(d).replace('.', ',') : '–');
const pct = (x) => `${Math.round(x * 100)}%`;

// --- 1. leave-one-out per osservazione: si toglie una risposta dall'esame e dal gruppo, si prevede quella risposta
const righe = [];
for (const k of esami) {
  const oss = valide(ossPer(k));
  oss.forEach((o, i) => {
    const senza = oss.filter((_, j) => j !== i);
    const prior = stimaPrior(esami.map((e) => ({ oss: e === k ? senza : valide(ossPer(e)), cfu: cfu(e) })));
    const s = stimaEsame({ oss: senza, cfu: cfu(k), prior });
    const piatto = 15 * cfu(k);
    const mediana = medianaPesata(senza.map((x) => x.ore));
    righe.push({ k, cfu: cfu(k), filtro: delSemestreFiltro(k.split('|')[2]), vero: o.ore, p50: s.centro * cfu(k), p75: s.consigliate * cfu(k), basso: s.basso * cfu(k), alto: s.alto * cfu(k), piatto, mediana });
  });
}
const metriche = (r) => ({
  n: r.length,
  maeMpe: r.reduce((t, x) => t + Math.abs(x.vero - x.p50), 0) / r.length,
  maeMediana: r.reduce((t, x) => t + Math.abs(x.vero - x.mediana), 0) / r.length,
  maePiatto: r.reduce((t, x) => t + Math.abs(x.vero - x.piatto), 0) / r.length,
  sopraConsigliate: r.filter((x) => x.vero > x.p75).length / r.length,
  sopraPiatto: r.filter((x) => x.vero > x.piatto).length / r.length,
  copertura: r.filter((x) => x.vero >= x.basso && x.vero <= x.alto).length / r.length,
});
const tab = (titolo, gruppi) => {
  console.log(`\n### ${titolo}\n\n| Gruppo | Risposte | Errore medio MPE (tipiche) | Errore medio mediana dell'esame | Errore medio 15 h/CFU | Sopra le consigliate MPE | Sopra 15 h/CFU | Copertura intervallo P25–P90 |\n|---|---|---|---|---|---|---|---|`);
  for (const [nome, r] of gruppi) { const m = metriche(r); console.log(`| ${nome} | ${m.n} | ${fmt(m.maeMpe, 0)} h | ${fmt(m.maeMediana, 0)} h | ${fmt(m.maePiatto, 0)} h | ${pct(m.sopraConsigliate)} | ${pct(m.sopraPiatto)} | ${pct(m.copertura)} |`); }
};
tab('Leave-one-out per risposta (9 esami del 1° anno, lingue escluse)', [
  ['Tutti', righe],
  ['1–3 CFU', righe.filter((x) => x.cfu <= 3)],
  ['6–8 CFU', righe.filter((x) => x.cfu >= 6)],
  ['Semestre filtro (Biologia, Chimica, Fisica)', righe.filter((x) => x.filtro)],
  ['Altri esami', righe.filter((x) => !x.filtro)],
]);
console.log('\nAtteso se il modello è ben calibrato: circa 25% di risposte sopra le consigliate (75° percentile) e circa 65% dentro P25–P90.');

// --- 2. leave-one-exam-out: l'esame non esiste nei dati (come gli esami degli altri anni)
console.log(`\n### Leave-one-exam-out (esame trattato come senza risposte)\n\n| Esame | CFU | Mediana vera | Tipiche previste | Consigliate previste | Risposte dentro P25–P90 |\n|---|---|---|---|---|---|`);
const tuttiEsami = [];
for (const k of esami) {
  const prior = stimaPrior(esami.filter((e) => e !== k).map((e) => ({ oss: valide(ossPer(e)), cfu: cfu(e) })));
  const s = stimaEsame({ oss: [], cfu: cfu(k), prior });
  const ore = valide(ossPer(k)).map((o) => o.ore);
  const dentro = ore.filter((h) => h >= s.basso * cfu(k) && h <= s.alto * cfu(k)).length / ore.length;
  tuttiEsami.push(dentro);
  console.log(`| ${k.split('|')[2].toLowerCase()} | ${cfu(k)} | ${fmt(medianaPesata(ore), 0)} h | ${fmt(s.centro * cfu(k), 0)} h | ${fmt(s.consigliate * cfu(k), 0)} h | ${pct(dentro)} |`);
}
console.log(`\nCopertura media: ${pct(tuttiEsami.reduce((t, x) => t + x, 0) / tuttiEsami.length)}.`);

// --- 3. sensibilità ai pesi per affidabilità delle ore (nessun coefficiente validato: si guarda quanto cambia)
const varianti = { 'contate 1, precise 0,7, a occhio 0,4': { contate: 1, precisa: 0.7, occhio: 0.4 }, 'contate 1, precise 0,5, a occhio 0,25': { contate: 1, precisa: 0.5, occhio: 0.25 } };
console.log(`\n### Sensibilità ai pesi (ore consigliate, scarto rispetto a pesi uguali)\n\n| Esame | Pesi uguali | ${Object.keys(varianti).join(' | ')} |\n|---|---|${Object.keys(varianti).map(() => '---').join('|')}|`);
for (const k of Object.keys(MPE.osservazioni)) {
  const [corso, anno, nome] = k.split('|');
  const base = stimaMpe({ corso, anno: Number(anno), nome, cfu: cfu(k) }).ore.consigliate;
  const alt = Object.values(varianti).map((pesi) => stimaMpe({ corso, anno: Number(anno), nome, cfu: cfu(k) }, { par: { ...PARAMETRI, pesi } }).ore.consigliate);
  console.log(`| ${nome.toLowerCase()} | ${fmt(base, 0)} h | ${alt.map((a) => `${fmt(a, 0)} h (${a >= base ? '+' : ''}${Math.round((a / base - 1) * 100)}%)`).join(' | ')} |`);
}

// --- 4. stabilità: quanto cambiano le consigliate togliendo una risposta alla volta
console.log(`\n### Stabilità (togliendo una risposta alla volta)\n\n| Esame | Consigliate | Minimo | Massimo | Scarto massimo |\n|---|---|---|---|---|`);
for (const k of esami) {
  const oss = valide(ossPer(k));
  const prior = stimaPrior(esami.map((e) => ({ oss: valide(ossPer(e)), cfu: cfu(e) })));
  const base = stimaEsame({ oss, cfu: cfu(k), prior }).consigliate * cfu(k);
  const v = oss.map((_, i) => stimaEsame({ oss: oss.filter((__, j) => j !== i), cfu: cfu(k), prior }).consigliate * cfu(k));
  const scarto = Math.max(...v.map((x) => Math.abs(x / base - 1)));
  console.log(`| ${k.split('|')[2].toLowerCase()} | ${fmt(base, 0)} h | ${fmt(Math.min(...v), 0)} h | ${fmt(Math.max(...v), 0)} h | ${pct(scarto)} |`);
}

// --- 5. ore e voto (solo descrittivo, nessuna causalità)
const { spearman } = await import('../src/core/mpe/statistica.js');
console.log(`\n### Ore e voto (correlazione di Spearman, solo descrittiva)\n\n| Esame | Risposte con voto | ρ ore–voto | Voti da 30 o 30 e lode |\n|---|---|---|---|`);
for (const k of esami) {
  const conVoto = valide(ossPer(k)).filter((o) => o.voto !== null);
  console.log(`| ${k.split('|')[2].toLowerCase()} | ${conVoto.length} | ${fmt(spearman(conVoto.map((o) => o.ore), conVoto.map((o) => o.voto + (o.lode ? 0.5 : 0))), 2)} | ${conVoto.filter((o) => o.voto === 30).length} |`);
}
