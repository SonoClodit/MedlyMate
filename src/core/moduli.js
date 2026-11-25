// Moduli degli insegnamenti: vengono dal piano di studi ufficiale (src/data/piani.json) e non si scrivono a mano.
// Lo studente può solo unire i moduli che si fanno lo stesso giorno (un gruppo = un appello). Ogni modulo sta in
// un solo gruppo, quindi la somma dei CFU, e con lei il carico di studio, resta quella dell'insegnamento.
// Scelte salvate: { [nome esame]: [[nome modulo, …], …] } nella chiave medlymate.moduli (per corso|anno).

export const SEP_MODULO = ' › ';
export const SEP_GRUPPO = ' + ';
export const idModulo = (esame, modulo) => `${esame}${SEP_MODULO}${modulo.trim()}`;

const nomiDi = (esame) => (esame.moduli ?? []).map((m) => m.nome);
const haModuli = (esame) => (esame.moduli?.length ?? 0) >= 2;

function validi(esame, gruppi) {
  if (!Array.isArray(gruppi) || !gruppi.length) return false;
  if (!gruppi.every((g) => Array.isArray(g) && g.length && g.every((n) => typeof n === 'string'))) return false;
  const tutti = gruppi.flat();
  const ufficiali = new Set(nomiDi(esame));
  return tutti.length === ufficiali.size && new Set(tutti).size === tutti.length && tutti.every((n) => ufficiali.has(n));
}

// Gruppi di un insegnamento (null se non ha moduli). Senza una scelta valida: moduli separati, tranne quando
// c'è già un appello per l'insegnamento intero (versione precedente): allora restano uniti e l'appello non si perde.
export function gruppiModuli(esame, salvati, appelli = {}) {
  if (!haModuli(esame)) return null;
  if (validi(esame, salvati)) {
    const ordine = new Map(nomiDi(esame).map((n, i) => [n, i]));
    return salvati
      .map((g) => [...g].sort((a, b) => ordine.get(a) - ordine.get(b)))
      .sort((a, b) => ordine.get(a[0]) - ordine.get(b[0]));
  }
  if (appelli[esame.nome]?.appelli?.length) return [nomiDi(esame)];
  return nomiDi(esame).map((n) => [n]);
}

// Tutti i moduli insieme = l'insegnamento intero (stesso id di sempre); altrimenti "esame › A + B".
export function idGruppo(esame, gruppo) {
  return gruppo.length === nomiDi(esame).length ? esame.nome : idModulo(esame.nome, gruppo.join(SEP_GRUPPO));
}

export function nomeGruppo(esame, gruppo) {
  return gruppo.length === nomiDi(esame).length ? esame.nome : gruppo.join(SEP_GRUPPO);
}

export const cfuPraticiGruppo = (esame, gruppo) => (esame.moduli ?? []).filter((m) => m.taf === 'F' && (!gruppo || gruppo.includes(m.nome))).reduce((t, m) => t + m.cfu, 0);
export const cfuGruppo = (esame, gruppo) => esame.moduli.filter((m) => gruppo.includes(m.nome)).reduce((t, m) => t + m.cfu, 0);

// Unisce i gruppi agli indici dati; il risultato resta nell'ordine del piano di studi.
export function unisciModuli(gruppi, indici) {
  const scelti = [...new Set(indici)].filter((i) => gruppi[i]);
  if (scelti.length < 2) return gruppi;
  const primo = Math.min(...scelti);
  const unito = scelti.sort((a, b) => a - b).flatMap((i) => gruppi[i]);
  return gruppi.flatMap((g, i) => (i === primo ? [unito] : scelti.includes(i) ? [] : [g]));
}

export function separaGruppo(gruppi, indice) {
  return gruppi.flatMap((g, i) => (i === indice ? g.map((n) => [n]) : [g]));
}

// Unendo, il gruppo nuovo prende gli appelli del primo gruppo che ne aveva; quelli vecchi restano salvati.
export function appelliDopoUnione(appelli, idsVecchi, idNuovo) {
  if (appelli[idNuovo]?.appelli?.length) return appelli;
  const da = idsVecchi.find((id) => appelli[id]?.appelli?.length);
  return da ? { ...appelli, [idNuovo]: { ...appelli[da] } } : appelli;
}

// Nomi dei moduli dentro un id ("esame › A + B" → ['A', 'B']); null se l'id è dell'insegnamento intero.
export function moduliDaId(id) {
  const i = id.indexOf(SEP_MODULO);
  return i < 0 ? null : id.slice(i + SEP_MODULO.length).split(SEP_GRUPPO);
}
