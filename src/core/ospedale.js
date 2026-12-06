// L'ospedale dello studente (PRD nota 9): cresce da ambulatorio a policlinico comprando stadi e reparti con i
// MedlyPoints. Lo stato si ricava dalla lista degli acquisti (ogni voce si compra una volta sola), così due
// dispositivi si uniscono per id senza perdere né raddoppiare nulla. Saldo = MedlyPoints guadagnati (src/core/
// traguardi.js, punti) meno quelli spesi; il livello dello studente dipende solo dai guadagnati.
// Prezzi dei reparti e soglie degli stadi tarati con src/core/taratura.js (test/taratura.test.js): uno studente regolare
// (circa 340 punti a settimana) compra qualcosa almeno ogni 4 settimane, arriva al policlinico nel secondo semestre e finisce in circa
// due anni; nessuna voce costa più di 8 settimane di studio leggero. Da rivedere con i dati veri d'uso.

import { moderaNome } from './moderazione.js';

export const STADI = [
  { id: 'ambulatorio', nome: 'Ambulatorio', conArticolo: 'l’ambulatorio', livello: 1, reparti: 0, descrizione: 'Un piano, una sala d’attesa' },
  { id: 'poliambulatorio', nome: 'Poliambulatorio', conArticolo: 'il poliambulatorio', livello: 3, reparti: 3, descrizione: 'Una seconda ala' },
  { id: 'clinica', nome: 'Clinica', conArticolo: 'la clinica', livello: 8, reparti: 7, descrizione: 'Sale e degenze' },
  { id: 'zona', nome: 'Ospedale di zona', conArticolo: 'l’ospedale di zona', livello: 15, reparti: 12, descrizione: 'Il pronto soccorso' },
  { id: 'regionale', nome: 'Ospedale regionale', conArticolo: 'l’ospedale regionale', livello: 25, reparti: 18, descrizione: 'Una torre di reparti' },
  { id: 'policlinico', nome: 'Policlinico universitario', conArticolo: 'il policlinico universitario', livello: 40, reparti: 22, descrizione: 'Eliporto e aule' },
];

// colore = colore di reparto (segnaletica), usato sull'edificio 3D e nel negozio. Colori controllati in
// test/ospedale.test.js: tutti distinguibili tra loro e dall'oro dei MedlyPoints (ΔE ≥ 14).
// I 30 reparti dopo i primi 11 sono stati progettati con ChatGPT (docs/prompt-reparti.md), colori ricalcolati.
const R = (id, nome, stadio, costo, colore, descrizione) => ({ id, nome, stadio, costo, colore, descrizione });
export const REPARTI = [
  // ambulatorio
  R('laboratorio', 'Laboratorio analisi', 'ambulatorio', 250, '#9B6CF0', 'Esami del sangue e delle urine.'),
  R('giardino', 'Giardino', 'ambulatorio', 200, '#6FCF7F', 'Alberi, aiuole e una fontana attorno all’ospedale.'),
  R('medicina-generale', 'Medicina generale', 'ambulatorio', 250, '#B9E25A', 'Diagnosi e cura delle malattie più comuni.'),
  R('dermatologia', 'Dermatologia', 'ambulatorio', 240, '#85C841', 'Diagnosi e cura delle malattie della pelle.'),
  R('oculistica', 'Oculistica', 'ambulatorio', 270, '#9ED369', 'Diagnosi e cura delle malattie degli occhi.'),
  R('igiene-orale', 'Igiene orale', 'ambulatorio', 200, '#D6EA86', 'Prevenzione e cura delle malattie della bocca.'),
  // poliambulatorio
  R('radiologia', 'Radiologia', 'poliambulatorio', 400, '#4C8DF6', 'Radiografie, TAC e risonanze.'),
  R('odontoiatria', 'Odontoiatria', 'poliambulatorio', 400, '#36D995', 'Cure dentali e chirurgia orale.'),
  R('biblioteca', 'Biblioteca', 'poliambulatorio', 350, '#C9A27A', 'Libri e postazioni per studiare.'),
  R('laboratorio-microbiologia', 'Microbiologia', 'poliambulatorio', 450, '#C790DF', 'Identifica batteri, virus e altri microrganismi.'),
  R('farmacia-ospedaliera', 'Farmacia ospedaliera', 'poliambulatorio', 500, '#A486EA', 'Gestisce farmaci, dispositivi e terapie.'),
  R('ortodonzia', 'Ortodonzia', 'poliambulatorio', 400, '#E086EA', 'Corregge l’allineamento dei denti e le malocclusioni.'),
  R('endodonzia', 'Endodonzia', 'poliambulatorio', 420, '#A969D3', 'Cura la polpa del dente e i canali radicolari.'),
  R('otorinolaringoiatria', 'Otorinolaringoiatria', 'poliambulatorio', 450, '#DF90C7', 'Orecchio, naso e gola.'),
  // clinica
  R('sala-operatoria', 'Sala operatoria', 'clinica', 630, '#2BA392', 'Interventi chirurgici sotto la scialitica.'),
  R('pediatria', 'Pediatria', 'clinica', 580, '#F08E4C', 'La salute di bambini e ragazzi.'),
  R('anatomia-patologica', 'Anatomia patologica', 'clinica', 630, '#7369D3', 'Analizza tessuti e cellule per riconoscere le malattie.'),
  R('ginecologia', 'Ginecologia', 'clinica', 580, '#D369A9', 'La salute dell’apparato riproduttivo femminile.'),
  R('pneumologia', 'Pneumologia', 'clinica', 630, '#B95AE2', 'Diagnosi e cura delle malattie respiratorie.'),
  R('chirurgia-maxillo-facciale', 'Chirurgia maxillo-facciale', 'clinica', 680, '#F47BD0', 'Chirurgia del volto e delle mascelle.'),
  R('protesi-dentaria', 'Protesi dentaria', 'clinica', 580, '#C841BA', 'Protesi che ridanno funzione ed estetica ai denti.'),
  R('nefrologia', 'Nefrologia', 'clinica', 630, '#C841A0', 'Malattie dei reni e dialisi.'),
  // ospedale di zona
  R('pronto-soccorso', 'Pronto soccorso', 'zona', 740, '#E5484D', 'Le urgenze, a ogni ora.'),
  R('cardiologia', 'Cardiologia', 'zona', 710, '#F25F8C', 'Cuore e circolazione.'),
  R('neurologia', 'Neurologia', 'zona', 740, '#DF90A8', 'Diagnosi e cura delle malattie del sistema nervoso.'),
  R('gastroenterologia', 'Gastroenterologia', 'zona', 710, '#E0F04C', 'Malattie dell’apparato digerente.'),
  R('urologia', 'Urologia', 'zona', 710, '#9FF47B', 'Apparato urinario e genitale maschile.'),
  R('medicina-nucleare', 'Medicina nucleare', 'zona', 790, '#AFF04C', 'Radiofarmaci per diagnosi e terapie mirate.'),
  R('ematologia', 'Ematologia', 'zona', 740, '#F04CE0', 'Diagnosi e cura delle malattie del sangue.'),
  R('mensa-ospedaliera', 'Mensa ospedaliera', 'zona', 660, '#C8C841', 'Pasti per pazienti e personale.'),
  // ospedale regionale
  R('terapia-intensiva', 'Terapia intensiva', 'regionale', 860, '#5AC8D8', 'Cure per i pazienti più gravi, giorno e notte.'),
  R('chirurgia-vascolare', 'Chirurgia vascolare', 'regionale', 870, '#AF4CF0', 'Chirurgia dei vasi sanguigni.'),
  R('oncologia', 'Oncologia', 'regionale', 870, '#C3ED1D', 'Diagnosi e cura dei tumori, insieme a più specialisti.'),
  R('radioterapia', 'Radioterapia', 'regionale', 870, '#9090DF', 'Radiazioni mirate per curare i tumori.'),
  R('medicina-trasfusionale', 'Medicina trasfusionale', 'regionale', 860, '#F04CBF', 'Donazioni, sangue ed emocomponenti.'),
  R('rianimazione-anestesia', 'Anestesia e rianimazione', 'regionale', 870, '#4FC841', 'Anestesia, monitoraggio e supporto vitale.'),
  // policlinico universitario
  R('eliporto', 'Eliporto', 'policlinico', 870, '#AEBFBC', 'Una piattaforma per l’elisoccorso sul tetto.'),
  R('neurochirurgia', 'Neurochirurgia', 'policlinico', 870, '#C84185', 'Chirurgia del cervello e del midollo.'),
  R('trapianti', 'Centro trapianti', 'policlinico', 870, '#F4E87B', 'Trapianti e cure prima e dopo l’intervento.'),
  R('centro-simulazione', 'Centro di simulazione medica', 'policlinico', 870, '#4C6DF0', 'Scenari clinici simulati per studenti e medici.'),
  R('aule-universitarie', 'Aule universitarie', 'policlinico', 870, '#D3BE69', 'Lezioni, seminari ed esami.'),
];

// Reparti speciali: non si comprano, si costruiscono solo studiando insieme agli amici (sessioni Focus di almeno
// 25 minuti sovrapposte per 25 minuti a quella di un amico, contate dal database: mie_sessioni_insieme).
// Non contano per gli stadi né per il saldo; gli amici li vedono nel tuo ospedale.
export const SPECIALI = [
  { id: 'aula-studio-gruppo', nome: 'Aula studio di gruppo', insieme: 3, colore: '#5EC2F0', descrizione: 'Un tavolo grande per ripassare insieme.' },
  { id: 'caffetteria', nome: 'Caffetteria degli specializzandi', insieme: 10, colore: '#E8A06A', descrizione: 'La pausa giusta tra una sessione e l’altra.' },
  { id: 'sala-congressi', nome: 'Sala congressi', insieme: 25, colore: '#8FB3C4', descrizione: 'Un anfiteatro per i grandi casi clinici.' },
];

export const FACCIATE = ['acciaio', 'mattone', 'pietra', 'vetro'];
export const OSPEDALE_INIZIALE = { acquisti: [], nome: 'Il mio ospedale', facciata: 'acciaio' };

const indice = (id) => STADI.findIndex((s) => s.id === id);

// Lo stadio non si compra: è il più alto per cui lo studente ha sia il livello sia i reparti costruiti (sale uno
// alla volta, non torna mai indietro). Chi aveva comprato uno stadio con la regola di prima lo tiene, e i
// MedlyPoints spesi per gli stadi tornano nel saldo (spesi conta solo i reparti).
export function statoOspedale(o = OSPEDALE_INIZIALE, livello = 1) {
  const acquisti = o?.acquisti ?? [];
  const reparti = acquisti.filter((a) => a.tipo === 'reparto').map((a) => a.voce);
  const speciali = acquisti.filter((a) => a.tipo === 'speciale').map((a) => a.voce);
  const comprati = acquisti.filter((a) => a.tipo === 'stadio').map((a) => indice(a.voce)).filter((i) => i >= 0);
  let i = 0;
  while (i + 1 < STADI.length && livello >= STADI[i + 1].livello && reparti.length >= STADI[i + 1].reparti) i += 1;
  i = Math.max(i, ...comprati);
  const p = STADI[i + 1];
  return {
    stadio: STADI[i].id, indiceStadio: i, reparti, speciali,
    spesi: acquisti.filter((a) => a.tipo === 'reparto').reduce((t, a) => t + (a.costo ?? 0), 0),
    nome: o?.nome ?? OSPEDALE_INIZIALE.nome, facciata: o?.facciata ?? OSPEDALE_INIZIALE.facciata,
    prossimo: p ? { ...p, mancaLivello: Math.max(0, p.livello - livello), mancanoReparti: Math.max(0, p.reparti - reparti.length) } : null,
  };
}

export const saldo = (guadagnati, o) => Math.max(0, guadagnati - statoOspedale(o).spesi);

// Perché una voce si può o non si può comprare: 'pronto' | 'monete' | 'livello' | 'stadio' | 'ordine' | 'fatto'
function verifica(o, { tipo, id }, conto) {
  const { guadagnati, livello } = conto;
  const s = statoOspedale(o, livello);
  const soldi = Number.isFinite(conto.saldo) ? conto.saldo : saldo(guadagnati, o); // con i punti da Focus il saldo arriva già calcolato
  if (tipo === 'stadio') return { stato: 'sconosciuto', errore: 'Gli stadi non si comprano: arrivano con il livello e i reparti' };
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
  const acquisto = { id: `${cosa.tipo}:${cosa.id}`, tipo: cosa.tipo, voce: cosa.id, costo: v.voce.costo, quando, ...(Number.isFinite(conto.saldo) ? { focus: true } : {}) }; // focus = pagato con punti da Focus
  return { ospedale: { ...base, acquisti: [...(base.acquisti ?? []), acquisto] }, errore: null };
}

// Reparti speciali: pronti quando le sessioni insieme bastano
export function verificaSpeciale(o, id, insieme = 0) {
  const r = SPECIALI.find((x) => x.id === id);
  if (!r) return { stato: 'sconosciuto', errore: 'Reparto sconosciuto' };
  if (statoOspedale(o).speciali.includes(id)) return { stato: 'fatto', errore: 'Questo reparto c’è già', voce: r };
  const manca = r.insieme - Math.max(0, insieme);
  if (manca > 0) return { stato: 'insieme', errore: `Studia insieme a un amico ancora ${manca} ${manca === 1 ? 'sessione' : 'sessioni'}`, voce: r };
  return { stato: 'pronto', errore: null, voce: r };
}

export function costruisciSpeciale(o, id, insieme, quando) {
  const v = verificaSpeciale(o, id, insieme);
  if (v.errore) return { ospedale: o, errore: v.errore };
  const base = o ?? OSPEDALE_INIZIALE;
  return { ospedale: { ...base, acquisti: [...(base.acquisti ?? []), { id: `speciale:${id}`, tipo: 'speciale', voce: id, costo: 0, quando }] }, errore: null };
}

// Il negozio: i reparti con il loro stato, nell'ordine del catalogo (gli stadi arrivano da soli).
export function disponibili(o, conto) {
  return [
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
  const out = { ...(b ?? {}), ...(a ?? {}), acquisti: [...visti.values()].sort((x, y) => String(x.quando).localeCompare(String(y.quando))) };
  // progetti a tempo (Fase C): uniti per id e senza doppioni dello stesso lavoro fatto su due dispositivi (stesso reparto,
  // o stesso potenziamento): resta il più vecchio, a parità l'id minore, così tutti i dispositivi scelgono lo stesso.
  const chiave = (x) => (x.tipo === 'reparto' ? `reparto:${x.reparto}` : x.tipo === 'potenziamento' ? `potenziamento:${x.reparto}:${x.livello}` : `id:${x.id}`);
  const prog = new Map();
  for (const x of [...(b?.progetti ?? []), ...(a?.progetti ?? [])]) {
    const k = chiave(x); const e = prog.get(k);
    if (!e || x.inizio < e.inizio || (x.inizio === e.inizio && String(x.id) < String(e.id))) prog.set(k, { ...e, ...x });
  }
  // spostamenti dello stesso reparto che si sovrappongono nel tempo (due dispositivi): vale l'ultimo e il lavoro superato non occupa un costruttore
  const perReparto = {};
  for (const [k, x] of prog) if (x.tipo === 'spostamento') (perReparto[x.reparto] ??= []).push([k, x]);
  for (const lista of Object.values(perReparto)) {
    lista.sort(([, x], [, y]) => x.inizio - y.inizio || String(x.id).localeCompare(String(y.id)));
    let tenuto = null;
    for (const e of lista) {
      if (tenuto && e[1].inizio < tenuto[1].fine) { prog.delete(tenuto[0]); tenuto = e; } else tenuto = e;
    }
  }
  if (prog.size) out.progetti = [...prog.values()].sort((x, y) => x.inizio - y.inizio || String(x.id).localeCompare(String(y.id)));
  // posizioni: per ogni reparto vale la scelta più recente (a parità, il posto in ordine alfabetico), uguale su ogni dispositivo
  if (a?.mappa || b?.mappa) {
    const m = {};
    for (const [id, q] of [...Object.entries(b?.mappa ?? {}), ...Object.entries(a?.mappa ?? {})]) {
      const e = m[id];
      if (!e || (q.quando ?? 0) > (e.quando ?? 0) || ((q.quando ?? 0) === (e.quando ?? 0) && JSON.stringify([q.c, q.r, q.rot ?? 0, q.fino ?? 0, q.da ?? null]) < JSON.stringify([e.c, e.r, e.rot ?? 0, e.fino ?? 0, e.da ?? null]))) m[id] = q;
    }
    out.mappa = m;
  }
  // avvisi di conflitto: uniti per id, "visto" su un dispositivo vale su tutti
  if (a?.avvisi || b?.avvisi) {
    const av = new Map();
    for (const x of [...(b?.avvisi ?? []), ...(a?.avvisi ?? [])]) { const e = av.get(x.id); av.set(x.id, e ? { ...e, ...x, visto: Boolean(e.visto || x.visto) } : x); }
    out.avvisi = [...av.values()].sort((x, y) => (x.id < y.id ? -1 : x.id > y.id ? 1 : 0));
  }
  return out;
}
