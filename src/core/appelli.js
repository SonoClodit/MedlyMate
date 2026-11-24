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
