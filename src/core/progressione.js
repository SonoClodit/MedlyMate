// Progressione dell'ospedale (Fase 3, 03/12/2026): quali reparti sono "principali" (servono per arrivare al Policlinico) e quali
// "secondari" (extra, mai bloccanti), prerequisiti, zone e sinergie. Dati puri: non cambiano ancora gli acquisti di ospedale.js.
//
// Regole:
// - Per entrare in uno stadio servono il livello dello studente e TUTTI i principali degli stadi precedenti (non un numero
//   qualunque di reparti): comprare secondari non fa salire di stadio e non serve per salire.
// - Un principale ha come prerequisito solo un altro principale. I secondari possono dipendere da qualsiasi reparto.
// - Il Policlinico è "completato" con tutti e 22 i principali costruiti. Il resto del catalogo è un obiettivo in più.
// - Chi studia Odontoiatria ha un set di principali diverso (stesso numero, stessi stadi di sblocco): vedi PRINCIPALI_ODONTOIATRIA.
import { REPARTI, STADI } from './ospedale.js';

export const ZONE = {
  servizi: { nome: 'Accoglienza e servizi', reparti: ['giardino', 'mensa-ospedaliera', 'farmacia-ospedaliera'] },
  diagnostica: { nome: 'Diagnostica', reparti: ['laboratorio', 'radiologia', 'laboratorio-microbiologia', 'anatomia-patologica', 'medicina-nucleare', 'medicina-trasfusionale'] },
  medica: { nome: 'Area medica', reparti: ['medicina-generale', 'dermatologia', 'pneumologia', 'cardiologia', 'nefrologia', 'gastroenterologia', 'neurologia', 'ematologia'] },
  chirurgia: { nome: 'Chirurgia', reparti: ['sala-operatoria', 'chirurgia-vascolare', 'chirurgia-maxillo-facciale', 'urologia', 'neurochirurgia', 'trapianti'] },
  emergenza: { nome: 'Emergenza e critica', reparti: ['pronto-soccorso', 'terapia-intensiva', 'rianimazione-anestesia', 'eliporto'] },
  materno: { nome: 'Materno-infantile e organi di senso', reparti: ['pediatria', 'ginecologia', 'oculistica', 'otorinolaringoiatria'] },
  odontoiatria: { nome: 'Odontoiatria', reparti: ['odontoiatria', 'igiene-orale', 'ortodonzia', 'endodonzia', 'protesi-dentaria'] },
  oncologia: { nome: 'Oncologia e terapie', reparti: ['oncologia', 'radioterapia'] },
  didattica: { nome: 'Didattica', reparti: ['biblioteca', 'centro-simulazione', 'aule-universitarie'] },
};
export const zonaDi = (id) => Object.entries(ZONE).find(([, z]) => z.reparti.includes(id))?.[0] ?? null;

export const PRINCIPALI_MEDICINA = [
  'laboratorio', 'medicina-generale',
  'radiologia', 'odontoiatria', 'laboratorio-microbiologia',
  'sala-operatoria', 'pediatria', 'anatomia-patologica', 'ginecologia', 'pneumologia',
  'pronto-soccorso', 'cardiologia', 'neurologia', 'gastroenterologia', 'ematologia',
  'terapia-intensiva', 'oncologia', 'radioterapia', 'rianimazione-anestesia',
  'neurochirurgia', 'trapianti', 'centro-simulazione',
];
// Odontoiatria: quattro principali "medici" senza reparti che dipendono da loro lasciano il posto a quattro dell'area odontoiatrica.
const TOLTI_ODONTOIATRIA = ['laboratorio-microbiologia', 'pediatria', 'ginecologia', 'gastroenterologia'];
const AGGIUNTI_ODONTOIATRIA = ['ortodonzia', 'endodonzia', 'protesi-dentaria', 'chirurgia-maxillo-facciale'];
export const PRINCIPALI_ODONTOIATRIA = [...PRINCIPALI_MEDICINA.filter((x) => !TOLTI_ODONTOIATRIA.includes(x)), ...AGGIUNTI_ODONTOIATRIA];

export const principali = (corso) => (corso === 'odontoiatria' ? PRINCIPALI_ODONTOIATRIA : PRINCIPALI_MEDICINA);
export const ePrincipale = (id, corso) => principali(corso).includes(id);

// Un solo prerequisito per reparto (assente = nessuno): deve essere di uno stadio uguale o precedente.
export const PREREQUISITI = {
  dermatologia: 'medicina-generale',
  radiologia: 'laboratorio', 'laboratorio-microbiologia': 'laboratorio', ortodonzia: 'odontoiatria', endodonzia: 'odontoiatria',
  'sala-operatoria': 'radiologia', pediatria: 'medicina-generale', 'anatomia-patologica': 'laboratorio', pneumologia: 'radiologia',
  'chirurgia-maxillo-facciale': 'sala-operatoria', 'protesi-dentaria': 'endodonzia', nefrologia: 'laboratorio',
  'pronto-soccorso': 'sala-operatoria', cardiologia: 'radiologia', neurologia: 'radiologia', gastroenterologia: 'laboratorio',
  urologia: 'nefrologia', 'medicina-nucleare': 'radiologia', ematologia: 'laboratorio',
  'terapia-intensiva': 'pneumologia', 'chirurgia-vascolare': 'cardiologia', oncologia: 'anatomia-patologica', radioterapia: 'oncologia',
  'medicina-trasfusionale': 'ematologia', 'rianimazione-anestesia': 'sala-operatoria',
  eliporto: 'pronto-soccorso', neurochirurgia: 'neurologia',
  trapianti: 'ematologia',            // era Medicina trasfusionale (secondario): un principale non può dipendere da un secondario
  'centro-simulazione': 'sala-operatoria', // era Biblioteca (secondario), stesso motivo
  'aule-universitarie': 'biblioteca',
};

// Sinergie: coppie di reparti che si "aiutano" se costruiti vicini (stessa zona o slot adiacenti). Effetto (Fase 3, blocco costruzione):
// riducono la durata dei progetti a tempo, mai punti né velocità a pagamento.
export const SINERGIE = [
  ['laboratorio', 'medicina-generale'], ['laboratorio', 'laboratorio-microbiologia'], ['radiologia', 'medicina-nucleare'], ['radiologia', 'sala-operatoria'],
  ['odontoiatria', 'igiene-orale'], ['odontoiatria', 'ortodonzia'], ['ortodonzia', 'endodonzia'], ['endodonzia', 'protesi-dentaria'],
  ['biblioteca', 'aule-universitarie'], ['biblioteca', 'centro-simulazione'], ['laboratorio-microbiologia', 'farmacia-ospedaliera'],
  ['sala-operatoria', 'rianimazione-anestesia'], ['sala-operatoria', 'terapia-intensiva'], ['pediatria', 'ginecologia'],
  ['anatomia-patologica', 'oncologia'], ['pneumologia', 'terapia-intensiva'], ['pronto-soccorso', 'eliporto'], ['cardiologia', 'terapia-intensiva'],
  ['neurologia', 'neurochirurgia'], ['gastroenterologia', 'anatomia-patologica'], ['urologia', 'nefrologia'], ['ematologia', 'medicina-trasfusionale'],
  ['oncologia', 'radioterapia'], ['radioterapia', 'medicina-nucleare'], ['medicina-trasfusionale', 'trapianti'], ['eliporto', 'trapianti'],
  ['dermatologia', 'oncologia'], ['oculistica', 'neurologia'], ['otorinolaringoiatria', 'pediatria'], ['mensa-ospedaliera', 'giardino'],
  ['chirurgia-maxillo-facciale', 'odontoiatria'], ['chirurgia-vascolare', 'sala-operatoria'], ['urologia', 'sala-operatoria'],
];

const indiceStadio = (id) => STADI.findIndex((s) => s.id === id);

// Principali che servono per entrare nello stadio i (quelli degli stadi precedenti).
export function principaliRichiesti(i, corso) {
  return REPARTI.filter((r) => ePrincipale(r.id, corso) && indiceStadio(r.stadio) < i).map((r) => r.id);
}

// Stadio raggiunto: livello sufficiente e tutti i principali degli stadi precedenti costruiti. Sale uno alla volta.
export function stadioRaggiunto(costruiti, livello, corso) {
  let i = 0;
  while (i + 1 < STADI.length && livello >= STADI[i + 1].livello && principaliRichiesti(i + 1, corso).every((x) => costruiti.includes(x))) i += 1;
  return i;
}

export const completato = (costruiti, corso) => principali(corso).every((x) => costruiti.includes(x));
export const prerequisitoSoddisfatto = (id, costruiti) => !PREREQUISITI[id] || costruiti.includes(PREREQUISITI[id]);
