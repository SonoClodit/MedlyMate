// "Cosa studi?" in Focus: gli esami dell'anno impostato dallo studente. In cima quelli con un appello scelto
// ("Con appello", dal più vicino), poi gli altri per periodo, sempre nello stesso ordine: 1° semestre, 2° semestre,
// annuali (dentro il periodo per nome). Quelli già superati spariscono. Il semestre viene dal piano ufficiale.
import { semestreDi } from './semestri.js';

const NOMI = { 1: '1° semestre', 2: '2° semestre', annuale: 'Annuali' };
export const CON_APPELLO = 'Con appello';
export const PERIODI = [CON_APPELLO, NOMI[1], NOMI[2], NOMI.annuale];

// Da agosto a febbraio si è nel 1° semestre (lezioni e poi sessione invernale), da marzo a luglio nel 2°.
export const semestreCorrente = (oggi) => { const m = Number(String(oggi).slice(5, 7)); return m >= 3 && m <= 7 ? 2 : 1; };

// esami: quelli del calcolo (id, nome, gruppo, data); superati: nomi degli insegnamenti superati
export function esamiPerFocus({ esami = [], piani = [], corso, anno, oggi, superati = [] }) {
  const delPiano = new Map(piani.filter((e) => e.corso === corso && e.anno === anno).map((e) => [e.nome, e]));
  const via = new Set(superati);
  return esami
    .map((e) => ({ e, ins: delPiano.get(e.gruppo ?? e.id) ?? delPiano.get(e.nome) }))
    .filter(({ e, ins }) => ins && !via.has(ins.nome) && !via.has(e.id))
    .map(({ e, ins }) => { const s = semestreDi(ins); return { ...e, semestre: s, periodo: e.data ? CON_APPELLO : NOMI[s] }; })
    .sort((a, b) => PERIODI.indexOf(a.periodo) - PERIODI.indexOf(b.periodo)
      || (a.data ?? '').localeCompare(b.data ?? '') || a.nome.localeCompare(b.nome, 'it'));
}
