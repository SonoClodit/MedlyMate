// Dal profilo salvato dello studente agli input del profilo personale del MPE: per ogni esame già dato
// (impostazioni.esiti, tutti gli anni) le ore consigliate allora e le ore studiate davvero.
import { stimaMpe } from './index.js';
import { eRichiamo } from '../richiamo.js';
import { fattorePersonale } from './profilo.js';
import { SEP_MODULO } from '../moduli.js';

// minuti studiati per un esame (o per tutti i suoi moduli): sessioni del piano, Focus e ore inserite a mano.
// Ogni voce di medlymate.fatti ha un id unico, quindi la stessa sessione non si conta due volte.
export function minutiStudiati(fatti, id) {
  let tot = 0;
  for (const [chiave, f] of Object.entries(fatti ?? {})) {
    if (eRichiamo(chiave, f)) continue;
    if (!f?.esameId || !(f.minuti > 0)) continue;
    if (f.esameId === id || f.esameId.startsWith(id + SEP_MODULO)) tot += f.minuti;
  }
  return tot;
}

export function esamiPerProfilo({ imp, piani, fatti }) {
  const out = [];
  for (const [chiave, lista] of Object.entries(imp?.esiti ?? {})) {
    const [corso, annoTesto, ...resto] = chiave.split('|');
    const id = resto.join('|');
    const voce = (lista ?? []).find((x) => x.esito === 'superato') ?? (lista ?? []).filter((x) => x.esito === 'non-superato').at(-1);
    if (!voce) continue; // "non sono andato": nessuna informazione sulle ore
    let oreConsigliate = voce.stima?.oreConsigliate;
    if (!(oreConsigliate > 0)) {
      const e = piani.find((p) => p.corso === corso && p.anno === Number(annoTesto) && p.nome === id);
      if (!e) continue;
      oreConsigliate = stimaMpe({ corso, anno: e.anno, nome: e.nome, cfu: e.cfu }).ore.consigliate;
    }
    const oreFatte = voce.stima?.oreFatte ?? minutiStudiati(fatti, id) / 60;
    out.push({ oreConsigliate, oreFatte, esito: voce.esito, voto: voce.voto ?? null, lode: Boolean(voce.lode) });
  }
  return out;
}

export const profiloDaImpostazioni = (a) => fattorePersonale(esamiPerProfilo(a));
