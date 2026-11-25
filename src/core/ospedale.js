// L'ospedale dello studente (PRD nota 9): cresce da ambulatorio a policlinico comprando stadi e reparti con i
// MedlyPoints. Lo stato si ricava dalla lista degli acquisti (ogni voce si compra una volta sola), così due
// dispositivi si uniscono per id senza perdere né raddoppiare nulla. Saldo = MedlyPoints guadagnati (src/core/
// traguardi.js, punti) meno quelli spesi; il livello dello studente dipende solo dai guadagnati.
// Prezzi di partenza, da tarare: una settimana di studio regolare (circa 300 punti) deve bastare per un reparto.

export const STADI = [
  { id: 'ambulatorio', nome: 'Ambulatorio', conArticolo: 'l’ambulatorio', livello: 1, costo: 0, descrizione: 'Un piano, una sala d’attesa' },
  { id: 'poliambulatorio', nome: 'Poliambulatorio', conArticolo: 'il poliambulatorio', livello: 3, costo: 400, descrizione: 'Una seconda ala' },
  { id: 'clinica', nome: 'Clinica', conArticolo: 'la clinica', livello: 6, costo: 900, descrizione: 'Sale e degenze' },
  { id: 'zona', nome: 'Ospedale di zona', conArticolo: 'l’ospedale di zona', livello: 10, costo: 1600, descrizione: 'Il pronto soccorso' },
  { id: 'regionale', nome: 'Ospedale regionale', conArticolo: 'l’ospedale regionale', livello: 15, costo: 2600, descrizione: 'Una torre di reparti' },
  { id: 'policlinico', nome: 'Policlinico universitario', conArticolo: 'il policlinico universitario', livello: 20, costo: 4000, descrizione: 'Eliporto e aule' },
];

// colore = colore di reparto (segnaletica), usato sull'edificio 3D e nel negozio
export const REPARTI = [
  { id: 'laboratorio', nome: 'Laboratorio analisi', stadio: 'ambulatorio', costo: 200, colore: '#9B6CF0' },
  { id: 'giardino', nome: 'Giardino', stadio: 'ambulatorio', costo: 150, colore: '#6FCF7F' },
  { id: 'radiologia', nome: 'Radiologia', stadio: 'poliambulatorio', costo: 300, colore: '#4C8DF6' },
  { id: 'odontoiatria', nome: 'Odontoiatria', stadio: 'poliambulatorio', costo: 300, colore: '#36D995' },
  { id: 'biblioteca', nome: 'Biblioteca', stadio: 'poliambulatorio', costo: 250, colore: '#C9A27A' },
  { id: 'sala-operatoria', nome: 'Sala operatoria', stadio: 'clinica', costo: 450, colore: '#2BA392' },
  { id: 'pediatria', nome: 'Pediatria', stadio: 'clinica', costo: 400, colore: '#F2B33D' },
  { id: 'pronto-soccorso', nome: 'Pronto soccorso', stadio: 'zona', costo: 550, colore: '#E5484D' },
  { id: 'cardiologia', nome: 'Cardiologia', stadio: 'zona', costo: 500, colore: '#F25F8C' },
  { id: 'terapia-intensiva', nome: 'Terapia intensiva', stadio: 'regionale', costo: 650, colore: '#5AC8D8' },
  { id: 'eliporto', nome: 'Eliporto', stadio: 'policlinico', costo: 800, colore: '#AEBFBC' },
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
    const n = String(nome).trim();
    if (!n) return { ospedale: o, errore: 'Scrivi un nome' };
    if (n.length > 40) return { ospedale: o, errore: 'Al massimo 40 caratteri' };
    out.nome = n;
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
