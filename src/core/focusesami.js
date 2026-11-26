// "Cosa studi?" in Focus: gli esami dell'anno impostato dallo studente, ordinati per periodo (prima il semestre
// in corso, poi gli annuali, poi l'altro semestre) e dentro il periodo dall'appello più vicino; quelli già
// superati spariscono, così restano quelli che mancano. Il semestre di ogni esame viene dal piano ufficiale.
import { semestreDi } from './semestri.js';

const NOMI = { 1: '1° semestre', 2: '2° semestre', annuale: 'Annuali' };

// Da agosto a febbraio si è nel 1° semestre (lezioni e poi sessione invernale), da marzo a luglio nel 2°.
export const semestreCorrente = (oggi) => { const m = Number(String(oggi).slice(5, 7)); return m >= 3 && m <= 7 ? 2 : 1; };

// esami: quelli del calcolo (id, nome, gruppo, data); superati: nomi degli insegnamenti superati
export function esamiPerFocus({ esami = [], piani = [], corso, anno, oggi, superati = [] }) {
  const delPiano = new Map(piani.filter((e) => e.corso === corso && e.anno === anno).map((e) => [e.nome, e]));
  const via = new Set(superati);
  const corrente = semestreCorrente(oggi);
  const ordine = [corrente, 'annuale', corrente === 1 ? 2 : 1];
  return esami
    .map((e) => ({ e, ins: delPiano.get(e.gruppo ?? e.id) ?? delPiano.get(e.nome) }))
    .filter(({ e, ins }) => ins && !via.has(ins.nome) && !via.has(e.id))
    .map(({ e, ins }) => { const s = semestreDi(ins); return { ...e, semestre: s, periodo: NOMI[s] }; })
    .sort((a, b) => ordine.indexOf(a.semestre) - ordine.indexOf(b.semestre)
      || (a.data ?? '9999').localeCompare(b.data ?? '9999') || a.nome.localeCompare(b.nome, 'it'));
}
