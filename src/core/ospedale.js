// L'ospedale dello studente (PRD nota 9): cresce da ambulatorio a policlinico comprando stadi e reparti con i
// MedlyPoints. Lo stato si ricava dalla lista degli acquisti (ogni voce si compra una volta sola), così due
// dispositivi si uniscono per id senza perdere né raddoppiare nulla. Saldo = MedlyPoints guadagnati (src/core/
// traguardi.js, punti) meno quelli spesi; il livello dello studente dipende solo dai guadagnati.
// Prezzi di partenza, da tarare: una settimana di studio regolare (circa 300 punti) deve bastare per un reparto.

import { moderaNome } from './moderazione.js';

export const STADI = [
  { id: 'ambulatorio', nome: 'Ambulatorio', conArticolo: 'l’ambulatorio', livello: 1, costo: 0, descrizione: 'Un piano, una sala d’attesa' },
  { id: 'poliambulatorio', nome: 'Poliambulatorio', conArticolo: 'il poliambulatorio', livello: 3, costo: 400, descrizione: 'Una seconda ala' },
  { id: 'clinica', nome: 'Clinica', conArticolo: 'la clinica', livello: 6, costo: 900, descrizione: 'Sale e degenze' },
  { id: 'zona', nome: 'Ospedale di zona', conArticolo: 'l’ospedale di zona', livello: 10, costo: 1600, descrizione: 'Il pronto soccorso' },
  { id: 'regionale', nome: 'Ospedale regionale', conArticolo: 'l’ospedale regionale', livello: 15, costo: 2600, descrizione: 'Una torre di reparti' },
  { id: 'policlinico', nome: 'Policlinico universitario', conArticolo: 'il policlinico universitario', livello: 20, costo: 4000, descrizione: 'Eliporto e aule' },
];

// colore = colore di reparto (segnaletica), usato sull'edificio 3D e nel negozio. Colori controllati in
// test/ospedale.test.js: tutti distinguibili tra loro e dall'oro dei MedlyPoints (ΔE ≥ 14).
// I 30 reparti dopo i primi 11 sono stati progettati con ChatGPT (docs/prompt-reparti.md), colori ricalcolati.
const R = (id, nome, stadio, costo, colore, descrizione) => ({ id, nome, stadio, costo, colore, descrizione });
export const REPARTI = [
  // ambulatorio
  R('laboratorio', 'Laboratorio analisi', 'ambulatorio', 200, '#9B6CF0', 'Esami del sangue e delle urine.'),
  R('giardino', 'Giardino', 'ambulatorio', 150, '#6FCF7F', 'Alberi, aiuole e una fontana attorno all’ospedale.'),
  R('medicina-generale', 'Medicina generale', 'ambulatorio', 200, '#B9E25A', 'Diagnosi e cura delle malattie più comuni.'),
  R('dermatologia', 'Dermatologia', 'ambulatorio', 180, '#85C841', 'Diagnosi e cura delle malattie della pelle.'),
  R('oculistica', 'Oculistica', 'ambulatorio', 220, '#9ED369', 'Diagnosi e cura delle malattie degli occhi.'),
  R('igiene-orale', 'Igiene orale', 'ambulatorio', 150, '#D6EA86', 'Prevenzione e cura delle malattie della bocca.'),
  // poliambulatorio
  R('radiologia', 'Radiologia', 'poliambulatorio', 300, '#4C8DF6', 'Radiografie, TAC e risonanze.'),
  R('odontoiatria', 'Odontoiatria', 'poliambulatorio', 300, '#36D995', 'Cure dentali e chirurgia orale.'),
  R('biblioteca', 'Biblioteca', 'poliambulatorio', 250, '#C9A27A', 'Libri e postazioni per studiare.'),
  R('laboratorio-microbiologia', 'Microbiologia', 'poliambulatorio', 350, '#C790DF', 'Identifica batteri, virus e altri microrganismi.'),
  R('farmacia-ospedaliera', 'Farmacia ospedaliera', 'poliambulatorio', 400, '#A486EA', 'Gestisce farmaci, dispositivi e terapie.'),
  R('ortodonzia', 'Ortodonzia', 'poliambulatorio', 300, '#E086EA', 'Corregge l’allineamento dei denti e le malocclusioni.'),
  R('endodonzia', 'Endodonzia', 'poliambulatorio', 320, '#A969D3', 'Cura la polpa del dente e i canali radicolari.'),
  R('otorinolaringoiatria', 'Otorinolaringoiatria', 'poliambulatorio', 350, '#DF90C7', 'Orecchio, naso e gola.'),
  // clinica
  R('sala-operatoria', 'Sala operatoria', 'clinica', 450, '#2BA392', 'Interventi chirurgici sotto la scialitica.'),
  R('pediatria', 'Pediatria', 'clinica', 400, '#F08E4C', 'La salute di bambini e ragazzi.'),
  R('anatomia-patologica', 'Anatomia patologica', 'clinica', 450, '#7369D3', 'Analizza tessuti e cellule per riconoscere le malattie.'),
  R('ginecologia', 'Ginecologia', 'clinica', 400, '#D369A9', 'La salute dell’apparato riproduttivo femminile.'),
  R('pneumologia', 'Pneumologia', 'clinica', 450, '#B95AE2', 'Diagnosi e cura delle malattie respiratorie.'),
  R('chirurgia-maxillo-facciale', 'Chirurgia maxillo-facciale', 'clinica', 500, '#F47BD0', 'Chirurgia del volto e delle mascelle.'),
  R('protesi-dentaria', 'Protesi dentaria', 'clinica', 400, '#C841BA', 'Protesi che ridanno funzione ed estetica ai denti.'),
  R('nefrologia', 'Nefrologia', 'clinica', 450, '#C841A0', 'Malattie dei reni e dialisi.'),
  // ospedale di zona
  R('pronto-soccorso', 'Pronto soccorso', 'zona', 550, '#E5484D', 'Le urgenze, a ogni ora.'),
  R('cardiologia', 'Cardiologia', 'zona', 500, '#F25F8C', 'Cuore e circolazione.'),
  R('neurologia', 'Neurologia', 'zona', 550, '#DF90A8', 'Diagnosi e cura delle malattie del sistema nervoso.'),
  R('gastroenterologia', 'Gastroenterologia', 'zona', 500, '#E0F04C', 'Malattie dell’apparato digerente.'),
  R('urologia', 'Urologia', 'zona', 500, '#9FF47B', 'Apparato urinario e genitale maschile.'),
  R('medicina-nucleare', 'Medicina nucleare', 'zona', 600, '#AFF04C', 'Radiofarmaci per diagnosi e terapie mirate.'),
  R('ematologia', 'Ematologia', 'zona', 550, '#F04CE0', 'Diagnosi e cura delle malattie del sangue.'),
  R('mensa-ospedaliera', 'Mensa ospedaliera', 'zona', 450, '#C8C841', 'Pasti per pazienti e personale.'),
  // ospedale regionale
  R('terapia-intensiva', 'Terapia intensiva', 'regionale', 650, '#5AC8D8', 'Cure per i pazienti più gravi, giorno e notte.'),
  R('chirurgia-vascolare', 'Chirurgia vascolare', 'regionale', 750, '#AF4CF0', 'Chirurgia dei vasi sanguigni.'),
  R('oncologia', 'Oncologia', 'regionale', 800, '#C3ED1D', 'Diagnosi e cura dei tumori, insieme a più specialisti.'),
  R('radioterapia', 'Radioterapia', 'regionale', 700, '#9090DF', 'Radiazioni mirate per curare i tumori.'),
  R('medicina-trasfusionale', 'Medicina trasfusionale', 'regionale', 650, '#F04CBF', 'Donazioni, sangue ed emocomponenti.'),
  R('rianimazione-anestesia', 'Anestesia e rianimazione', 'regionale', 800, '#4FC841', 'Anestesia, monitoraggio e supporto vitale.'),
  // policlinico universitario
  R('eliporto', 'Eliporto', 'policlinico', 800, '#AEBFBC', 'Una piattaforma per l’elisoccorso sul tetto.'),
  R('neurochirurgia', 'Neurochirurgia', 'policlinico', 900, '#C84185', 'Chirurgia del cervello e del midollo.'),
  R('trapianti', 'Centro trapianti', 'policlinico', 1000, '#F4E87B', 'Trapianti e cure prima e dopo l’intervento.'),
  R('centro-simulazione', 'Centro di simulazione medica', 'policlinico', 850, '#4C6DF0', 'Scenari clinici simulati per studenti e medici.'),
  R('aule-universitarie', 'Aule universitarie', 'policlinico', 700, '#D3BE69', 'Lezioni, seminari ed esami.'),
];

export const FACCIATE = ['acciaio', 'mattone', 'pietra', 'vetro'];
export const OSPEDALE_INIZIALE = { acquisti: [], nome: 'Il mio ospedale', facciata: 'acciaio' };

const indice = (id) => STADI.findIndex((s) => s.id === id);

export function statoOspedale(o = OSPEDALE_INIZIALE) {
  const acquisti = o?.acquisti ?? [];
  const stadi = acquisti.filter((a) => a.tipo === 'stadio').map((a) => indice(a.voce)).filter((i) => i >= 0);
  const i = Math.max(0, ...stadi);
  return {
    stadio: STADI[i].id, indiceStadio: i,
    reparti: acquisti.filter((a) => a.tipo === 'reparto').map((a) => a.voce),
    spesi: acquisti.reduce((t, a) => t + (a.costo ?? 0), 0),
    nome: o?.nome ?? OSPEDALE_INIZIALE.nome, facciata: o?.facciata ?? OSPEDALE_INIZIALE.facciata,
  };
}

export const saldo = (guadagnati, o) => Math.max(0, guadagnati - statoOspedale(o).spesi);

// Perché una voce si può o non si può comprare: 'pronto' | 'monete' | 'livello' | 'stadio' | 'ordine' | 'fatto'
function verifica(o, { tipo, id }, { guadagnati, livello }) {
  const s = statoOspedale(o);
  const soldi = saldo(guadagnati, o);
  if (tipo === 'stadio') {
    const x = STADI[indice(id)];
    if (!x) return { stato: 'sconosciuto', errore: 'Stadio sconosciuto' };
    const i = indice(id);
    if (i <= s.indiceStadio) return { stato: 'fatto', errore: 'Questo stadio c’è già', voce: x };
    if (i > s.indiceStadio + 1) return { stato: 'ordine', errore: `Prima viene ${STADI[s.indiceStadio + 1].conArticolo}`, voce: x };
    if (livello < x.livello) return { stato: 'livello', errore: `Si sblocca al livello ${x.livello}`, voce: x };
    if (soldi < x.costo) return { stato: 'monete', errore: `Ti mancano ${x.costo - soldi} MedlyPoints`, voce: x };
    return { stato: 'pronto', errore: null, voce: x };
  }
  const r = REPARTI.find((x) => x.id === id);
  if (!r) return { stato: 'sconosciuto', errore: 'Reparto sconosciuto' };
  if (s.reparti.includes(id)) return { stato: 'fatto', errore: 'Questo reparto c’è già', voce: r };
  if (indice(r.stadio) > s.indiceStadio) return { stato: 'stadio', errore: `Serve prima ${STADI[indice(r.stadio)].conArticolo}`, voce: r };
  if (soldi < r.costo) return { stato: 'monete', errore: `Ti mancano ${r.costo - soldi} MedlyPoints`, voce: r };
  return { stato: 'pronto', errore: null, voce: r };
}

export function acquista(o, cosa, conto, quando) {
  const v = verifica(o, cosa, conto);
  if (v.errore) return { ospedale: o, errore: v.errore };
  const base = o ?? OSPEDALE_INIZIALE;
  const acquisto = { id: `${cosa.tipo}:${cosa.id}`, tipo: cosa.tipo, voce: cosa.id, costo: v.voce.costo, quando };
  return { ospedale: { ...base, acquisti: [...(base.acquisti ?? []), acquisto] }, errore: null };
}

// Il negozio: ogni stadio e reparto con il suo stato, nell'ordine del catalogo.
export function disponibili(o, conto) {
  return [
    ...STADI.slice(1).map((x) => ({ tipo: 'stadio', ...x, stato: verifica(o, { tipo: 'stadio', id: x.id }, conto).stato, motivo: verifica(o, { tipo: 'stadio', id: x.id }, conto).errore })),
    ...REPARTI.map((x) => ({ tipo: 'reparto', ...x, stato: verifica(o, { tipo: 'reparto', id: x.id }, conto).stato, motivo: verifica(o, { tipo: 'reparto', id: x.id }, conto).errore })),
  ];
}

export function personalizza(o, { nome, facciata }) {
  const base = o ?? OSPEDALE_INIZIALE;
  const out = { ...base };
  if (nome !== undefined) {
    if (!String(nome).trim()) return { ospedale: o, errore: 'Scrivi un nome' };
    const m = moderaNome(nome, 'ospedale'); // gli amici lo vedono: stesso filtro del database
    if (!m.ok) return { ospedale: o, errore: m.errore };
    out.nome = m.nome;
  }
  if (facciata !== undefined) {
    if (!FACCIATE.includes(facciata)) return { ospedale: o, errore: 'Facciata sconosciuta' };
    out.facciata = facciata;
  }
  return { ospedale: out, errore: null };
}

// Due copie dello stesso ospedale: gli acquisti si uniscono per id; per nome e facciata decide chi chiama
// (unisciStati fa l'unione a tre vie dei campi).
export function unisciOspedale(a, b) {
  const visti = new Map();
  for (const x of [...(a?.acquisti ?? []), ...(b?.acquisti ?? [])]) if (!visti.has(x.id)) visti.set(x.id, x);
  return { ...(b ?? {}), ...(a ?? {}), acquisti: [...visti.values()].sort((x, y) => String(x.quando).localeCompare(String(y.quando))) };
}
