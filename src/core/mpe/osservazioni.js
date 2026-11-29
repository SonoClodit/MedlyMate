// Le risposte del questionario "Quanto si studia al 1° anno di Medicina? (UniTS)" diventano osservazioni pulite,
// una per studente ed esame. Si tengono distinti: non sostenuto, non superato, superato; voto, lode, idoneità.
// Le ore sono il totale dedicato all'esame (semestre + preparazione finale): non si sommano altre ore.

const SEMESTRE_FILTRO = new Set(['BIOLOGIA', 'FISICA', 'CHIMICA E PROPEDEUTICA BIOCHIMICA']);

// Biologia, Chimica e Fisica dalla coorte 2025/26 sono gli esami del semestre filtro (DM 418/2025): regime diverso
// da quello precedente, i dati dei due regimi non si mescolano. Gli altri esami hanno un regime solo.
export function regimeDi(esame, immatricolazione) {
  if (!SEMESTRE_FILTRO.has(esame)) return 'unico';
  const anno = Number(String(immatricolazione ?? '').slice(0, 4));
  return anno >= 2025 ? 'semestre-filtro' : 'pre-filtro';
}
export const delSemestreFiltro = (esame) => SEMESTRE_FILTRO.has(esame);

const QUALITA = [[/^contat/i, 'contate'], [/precisa/i, 'precisa'], [/occhio/i, 'occhio']];
const numero = (x) => { const n = Number(String(x ?? '').trim().replace(',', '.')); return Number.isFinite(n) && String(x ?? '').trim() !== '' ? n : null; };

/**
 * @typedef {{ esame: string, cfu: number, immatricolazione: string, regime: string,
 *   esito: 'superato'|'non-superato'|'non-sostenuto', ore: number|null, qualita: 'contate'|'precisa'|'occhio'|null,
 *   settimane: number|null, tentativi: number|null, voto: number|null, lode: boolean, idoneita: boolean,
 *   percezione: number|null, metodo: string|null }} Osservazione
 * @returns {Osservazione}
 */
export function normalizzaRisposta({ esame, cfu, immatricolazione, dato, ore, qualita, settimane, tentativi, voto, percezione, metodo }) {
  const t = (x) => String(x ?? '').trim();
  const nonSuperato = /non ancora superato/i.test(t(voto)) || /non ancora superato/i.test(t(tentativi)) || /non superato/i.test(t(dato));
  const esito = nonSuperato ? 'non-superato' : /^s[iì]/i.test(t(dato)) ? 'superato' : 'non-sostenuto';
  const q = QUALITA.find(([re]) => re.test(t(qualita)))?.[1] ?? null;
  const v = t(voto);
  const lode = /lode/i.test(v);
  const votoNum = /^\d+/.test(v) ? Number(v.match(/^\d+/)[0]) : null;
  const o = numero(ore);
  return {
    esame, cfu, immatricolazione: t(immatricolazione), regime: regimeDi(esame, immatricolazione), esito,
    ore: esito === 'non-sostenuto' || q === null || o === null || o < 0 ? null : o,
    qualita: esito === 'non-sostenuto' ? null : q,
    settimane: esito === 'non-sostenuto' ? null : numero(settimane),
    tentativi: numero(tentativi),
    voto: votoNum !== null && votoNum >= 18 && votoNum <= 30 ? votoNum : null,
    lode, idoneita: /idone/i.test(v),
    percezione: numero(percezione), metodo: /pertinente/i.test(t(metodo)) || !t(metodo) ? null : t(metodo),
  };
}

// fasce di voto per descrivere le ore (le idoneità restano a parte)
export function fasciaVoto(o) {
  if (o.idoneita) return 'idoneita';
  if (o.voto === null) return null;
  if (o.voto === 30 && o.lode) return '30L';
  if (o.voto === 30) return '30';
  if (o.voto >= 27) return '27-29';
  if (o.voto >= 24) return '24-26';
  return '18-23';
}
