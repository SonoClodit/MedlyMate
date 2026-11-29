// Esito degli appelli: dal giorno dell'appello scelto lo studente segna com'è andata (superato, con il voto se vuole;
// non superato; non presentato). Il voto resta privato: sta nelle impostazioni dello studente (stato_utente, RLS),
// mai nel profilo di gioco. Struttura: impostazioni.esiti['corso|anno|id'] = [{ data, esito, voto, lode }], dove
// id è il nome dell'insegnamento o di un gruppo di moduli ('ESAME › A + B'). "Superato" usa anche superati.js.
import { segnaSuperato, togliSuperato, superatiDi } from './superati.js';

export const VOTI = Array.from({ length: 13 }, (_, i) => 18 + i);
export const ESITI = ['superato', 'non-superato', 'non-presentato'];
const chiaveDi = (chiave, id) => `${chiave}|${id}`;
const storia = (imp, chiave, id) => imp?.esiti?.[chiaveDi(chiave, id)] ?? [];

// l'esito di un appello preciso, o l'ultimo segnato se la data manca
export function esitoDi(imp, chiave, id, data) {
  const s = storia(imp, chiave, id);
  if (data) return s.find((x) => x.data === data) ?? null;
  return s.at(-1) ?? null;
}

// stima: le ore consigliate dal MPE al momento dell'esito (versione, ore del modello senza profilo, fattore, ore fatte),
// per tracciare la previsione e aggiornare il profilo personale (src/core/mpe/personale.js)
export function registraEsito(imp, chiave, id, { data, esito, voto = null, lode = false, stima = null }) {
  if (!ESITI.includes(esito)) return { errore: 'Scegli com’è andato l’appello' };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data ?? '')) return { errore: 'Manca la data dell’appello' };
  const conVoto = esito === 'superato' && voto != null && voto !== '';
  const v = conVoto ? Number(voto) : null;
  if (conVoto && !(Number.isInteger(v) && v >= 18 && v <= 30)) return { errore: 'Il voto va da 18 a 30' };
  if (lode && v !== 30) return { errore: 'La lode si può dare solo con 30' };
  const voce = { data, esito, voto: v, lode: Boolean(lode && v === 30), ...(stima ? { stima } : {}) };
  const altre = storia(imp, chiave, id).filter((x) => x.data !== data);
  const elenco = [...altre, voce].sort((a, b) => a.data.localeCompare(b.data));
  let nuovo = { ...imp, esiti: { ...(imp?.esiti ?? {}), [chiaveDi(chiave, id)]: elenco } };
  if (esito === 'superato') {
    nuovo = segnaSuperato(nuovo, chiave, id, data);
    nuovo = { ...nuovo, superatiQuando: { ...nuovo.superatiQuando, [chiaveDi(chiave, id)]: data } };
  } else if (superatiDi(nuovo, chiave).includes(id) && !elenco.some((x) => x.esito === 'superato')) {
    nuovo = togliSuperato(nuovo, chiave, id);
  }
  return { imp: nuovo };
}

// "Rimetti nel piano": l'esame torna da preparare; gli appelli non superati restano nello storico
export function annullaEsito(imp, chiave, id) {
  const resto = storia(imp, chiave, id).filter((x) => x.esito !== 'superato');
  return { ...togliSuperato(imp, chiave, id), esiti: { ...(imp?.esiti ?? {}), [chiaveDi(chiave, id)]: resto } };
}

// dopo un appello non superato o saltato quell'appello non è più lo scelto: l'esame chiede il prossimo
export function dopoEsito(appelli, id, data, esito) {
  if (esito === 'superato' || appelli?.[id]?.scelto !== data) return appelli;
  return { ...appelli, [id]: { ...appelli[id], scelto: null } };
}

// insegnamenti del corso superati, in tutti gli anni: interi, o con tutti i moduli superati (in qualunque gruppo)
function superatiCorso(imp, piani, corso) {
  const out = [];
  for (const e of piani.filter((x) => x.corso === corso)) {
    const chiave = `${corso}|${e.anno}`;
    const lista = superatiDi(imp, chiave);
    const quando = (id) => imp?.superatiQuando?.[chiaveDi(chiave, id)] ?? null;
    if (lista.includes(e.nome)) { out.push({ nome: e.nome, anno: e.anno, data: quando(e.nome), parti: [{ id: e.nome, cfu: e.cfu }] }); continue; }
    if (!e.moduli?.length) continue;
    const prefisso = `${e.nome} › `;
    const gruppi = lista.filter((id) => id.startsWith(prefisso));
    const fatti = new Set(gruppi.flatMap((id) => id.slice(prefisso.length).split(' + ')));
    if (e.moduli.every((m) => fatti.has(m.nome))) {
      const parti = gruppi.map((id) => ({ id, cfu: id.slice(prefisso.length).split(' + ').reduce((a, n) => a + (e.moduli.find((m) => m.nome === n)?.cfu ?? 0), 0) }));
      out.push({ nome: e.nome, anno: e.anno, data: gruppi.map(quando).filter(Boolean).sort().at(-1) ?? null, parti });
    }
  }
  return out;
}

export function corona(imp, piani, corso) {
  const totale = piani.filter((x) => x.corso === corso).length;
  const superati = superatiCorso(imp, piani, corso).sort((a, b) => (a.data ?? '').localeCompare(b.data ?? '') || a.anno - b.anno);
  return { totale, superati };
}

// media dei voti (privata): ponderata sui CFU come all'università, 30 e lode conta 30; base di laurea = media × 110 / 30
export function media(imp, piani, corso) {
  const voti = [];
  for (const e of piani.filter((x) => x.corso === corso)) {
    const chiave = `${corso}|${e.anno}`;
    const ids = superatiDi(imp, chiave).filter((id) => id === e.nome || id.startsWith(`${e.nome} › `));
    for (const id of ids) {
      const v = [...storia(imp, chiave, id)].reverse().find((x) => x.esito === 'superato');
      if (v?.voto == null) continue;
      const cfu = id === e.nome ? e.cfu : id.slice(e.nome.length + 3).split(' + ').reduce((a, n) => a + (e.moduli?.find((m) => m.nome === n)?.cfu ?? 0), 0);
      voti.push({ voto: v.voto, cfu: cfu || e.cfu });
    }
  }
  if (!voti.length) return null;
  const cfu = voti.reduce((a, x) => a + x.cfu, 0);
  const tondo = (n) => Math.round(n * 10) / 10;
  const ponderata = tondo(voti.reduce((a, x) => a + x.voto * x.cfu, 0) / cfu);
  return { conVoto: voti.length, ponderata, aritmetica: tondo(voti.reduce((a, x) => a + x.voto, 0) / voti.length), base110: tondo((ponderata * 110) / 30) };
}
