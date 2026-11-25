import { costruisciPiano } from './piano.js';

// Se prenoto `esameId` all'appello `dataAppello`: ce la faccio? E quali altri esami metto a rischio?
export function fattibilitaAppello({ esami, esameId, dataAppello, oggi, liberi, fattiMin = {} }) {
  const esame = esami.find((e) => e.id === esameId);
  if (!esame) throw new Error('esame non trovato');
  const altri = esami.filter((e) => e.id !== esameId);
  const base = costruisciPiano({ esami: altri, oggi, liberi, fattiMin });
  const con = costruisciPiano({ esami: [...altri, { ...esame, data: dataAppello }], oggi, liberi, fattiMin });
  const giaARischio = new Set(base.rischi.map((r) => r.esameId));
  const blocca = con.rischi.map((r) => r.esameId).filter((id) => id !== esameId && !giaARischio.has(id));
  const suoi = con.rischi.filter((r) => r.esameId === esameId);
  return { ok: suoi.length === 0 && !con.scaduti.includes(esameId), rischi: suoi, blocca };
}

// Modifiche agli appelli dello studente: { [id esame o modulo]: { appelli: ['AAAA-MM-GG', …], scelto } }.
// Funzioni pure, usate dalla schermata Esami. Il primo appello aggiunto viene anche scelto.
const vuoto = { appelli: [], scelto: null };

export function aggiungiAppello(tutti, esameId, data, oggi) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data ?? '')) return { appelli: tutti, esito: { errore: 'Scegli una data' } };
  if (data <= oggi) return { appelli: tutti, esito: { errore: 'Scegli una data dopo oggi' } };
  const e = tutti[esameId] ?? vuoto;
  if (e.appelli.includes(data)) return { appelli: tutti, esito: { ok: 'Questo appello c’è già' } };
  const primo = !e.scelto;
  return {
    appelli: { ...tutti, [esameId]: { appelli: [...e.appelli, data].sort(), scelto: e.scelto ?? data } },
    esito: { ok: primo ? 'Appello aggiunto e scelto: l’esame entra nel piano' : 'Appello aggiunto' },
  };
}

export function scegliAppello(tutti, esameId, data) {
  const e = tutti[esameId] ?? vuoto;
  return { ...tutti, [esameId]: { ...e, scelto: e.scelto === data ? null : data } };
}

export function togliAppello(tutti, esameId, data) {
  const e = tutti[esameId] ?? vuoto;
  return { ...tutti, [esameId]: { appelli: e.appelli.filter((d) => d !== data), scelto: e.scelto === data ? null : e.scelto } };
}

// Righe dell'editor dei moduli → moduli da validare con validaModuli (src/core/stato.js).
export function leggiModuli(righe) {
  return righe
    .map((r) => ({ nome: String(r.nome ?? '').trim(), cfuTesto: String(r.cfu ?? '').trim().replace(',', '.') }))
    .filter((r) => r.nome || r.cfuTesto !== '')
    .map((r) => ({ nome: r.nome, cfu: r.cfuTesto === '' ? NaN : Number(r.cfuTesto) }));
}

// Righe dell'editor dei moduli: quelle scritte, nell'ordine, più una sola vuota in fondo (almeno due righe).
export function righeModuli(righe = []) {
  const scritte = righe.filter((r) => String(r.nome ?? '').trim() || String(r.cfu ?? '').trim());
  const out = [...scritte, { nome: '', cfu: '' }];
  while (out.length < 2) out.push({ nome: '', cfu: '' });
  return out;
}
