// Pittogrammi dei reparti (24 × 24, linee da disegnare con tratto ~1,8). Usati nell'elenco del negozio
// e, disegnati su una texture, nel badge sopra ogni padiglione 3D: lo stesso segno in tutti e due i posti.
const DENTE = 'M8 3C5.5 3 4 4.8 4 7.5c0 3 1.5 4.5 2 7.5.4 2.6 1 6 2.5 6s1.8-3.2 2.4-5.4c.3-1 .6-1.4 1.1-1.4s.8.4 1.1 1.4c.6 2.2.9 5.4 2.4 5.4s2.1-3.4 2.5-6c.5-3 2-4.5 2-7.5C20 4.8 18.5 3 16 3c-1.6 0-2.4.8-4 .8S9.6 3 8 3z';
const CERVELLO = 'M12 5a3 3 0 0 0-6 1 3 3 0 0 0-2 5 3 3 0 0 0 2 5 3 3 0 0 0 6 1zM12 5a3 3 0 0 1 6 1 3 3 0 0 1 2 5 3 3 0 0 1-2 5 3 3 0 0 1-6 1z';

export const PITTOGRAMMI = {
  laboratorio: 'M9 3h6M10 3v13a2 2 0 0 0 4 0V3M10 11h4',
  giardino: 'M12 21v-6M12 15c-4 0-6-2.5-6-5.5S8.5 4 12 4s6 3 6 6-2 5-6 5z',
  'medicina-generale': 'M6 3v5a4 4 0 0 0 8 0V3M10 12v3a4 4 0 0 0 8 0v-2M18 13a2 2 0 1 0 0-4 2 2 0 0 0 0 4z',
  dermatologia: 'M4.5 15.5l11-11a3 3 0 0 1 4 4l-11 11a3 3 0 0 1-4-4zM9.5 9.5l5 5M11 12h.01M13 10h.01M12 14h.01',
  oculistica: 'M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  'igiene-orale': 'M4 20L14 10M14 10l2-2h4v3h-4M16 8V5M18 8V5M20 8V5',
  radiologia: 'M5 3h14v18H5zM12 6v12M12 9c-2 0-4 1-5 2M12 9c2 0 4 1 5 2M12 13c-2 0-4 1-5 2M12 13c2 0 4 1 5 2',
  odontoiatria: DENTE,
  biblioteca: 'M2 5c3-1 6-1 10 1 4-2 7-2 10-1v14c-3-1-6-1-10 1-4-2-7-2-10-1zM12 6v14',
  'laboratorio-microbiologia': 'M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10zM12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2',
  'farmacia-ospedaliera': 'M10.5 3.5a5 5 0 0 1 7 7l-7 7a5 5 0 0 1-7-7zM7 10l7 7',
  ortodonzia: `${DENTE}M3 11h18M8 9.5v3M16 9.5v3`,
  endodonzia: `${DENTE}M12 8v9`,
  otorinolaringoiatria: 'M7 9a5 5 0 0 1 10 0c0 4-3 4.5-3.5 7.5-.4 2.5-2 3.5-3.5 3.5M10 9a2 2 0 1 1 4 0c0 1.5-2 2-2 4',
  'sala-operatoria': 'M3 21l8-8M11 13l8-10 2 2-8 10z',
  pediatria: 'M12 20a6 6 0 1 0 0-12 6 6 0 0 0 0 12zM7.5 9.2A2 2 0 1 1 5 6.6M16.5 9.2A2 2 0 1 0 19 6.6M10 13h.01M14 13h.01M10.5 16.5c1 .7 2 .7 3 0',
  'anatomia-patologica': 'M6 21h12M9 21a6 6 0 0 0 9-5M9 3l4 1-2 7-4-1zM9 10l-1 4h4M14 14h2',
  ginecologia: 'M12 13a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM12 13v8M9 18h6',
  pneumologia: 'M12 3v9M12 9l-3 3M12 9l3 3M9 8C6 8 4 12 4 16c0 2.5 1 4 3 4s2-1.5 2-4zM15 8c3 0 5 4 5 8 0 2.5-1 4-3 4s-2-1.5-2-4z',
  'chirurgia-maxillo-facciale': 'M4 6c0 7 3 13 8 13s8-6 8-13M4 6h3v4M20 6h-3v4M9 15h6',
  'protesi-dentaria': 'M4 9l3 3 2.5-5L12 12l2.5-5L17 12l3-3-1.5 9h-13zM6 20h12',
  nefrologia: 'M15 4c-3 0-5 2-5 5 0 1.5 1.5 2 1.5 3S10 14 10 15.5C10 18 12 20 15 20s5-3.5 5-8-2-8-5-8zM10 12H4',
  'pronto-soccorso': 'M9 3h6v6h6v6h-6v6H9v-6H3V9h6z',
  cardiologia: 'M12 20s-8-4.5-8-10.5A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 8 2.5C20 15.5 12 20 12 20z',
  neurologia: `${CERVELLO}M12 5v14`,
  gastroenterologia: 'M9 3v4c0 2-3 3-3 7a6 6 0 0 0 12 1c0-3-3-4-4.5-2.5S12 14 11 12V3',
  urologia: 'M12 21a6 6 0 1 0 0-12 6 6 0 0 0 0 12zM9 9.5L7 3M15 9.5L17 3',
  'medicina-nucleare': 'M12 13.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM12 3c-2.5 0-4 4-4 9s1.5 9 4 9 4-4 4-9-1.5-9-4-9zM3 12c0-2.5 4-4 9-4s9 1.5 9 4-4 4-9 4-9-1.5-9-4z',
  ematologia: 'M12 3s-6 7-6 11a6 6 0 0 0 12 0c0-4-6-11-6-11z',
  'mensa-ospedaliera': 'M7 3v18M5 3v5a2 2 0 0 0 4 0V3M17 21V3c-2 2-3 5-3 8h3',
  'terapia-intensiva': 'M3 5h18v12H3zM8 21h8M6 11h3l2-3 2 6 2-3h3',
  'chirurgia-vascolare': 'M12 21v-8M12 13L6 4M12 13l6-9',
  oncologia: 'M12 3c2 0 3.5 1.5 3.5 3.5 0 3-5 6-7 10L6 20M12 3c-2 0-3.5 1.5-3.5 3.5 0 3 5 6 7 10L18 20',
  radioterapia: 'M12 3L7 14M12 3l5 11M12 21a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  'medicina-trasfusionale': 'M6 4h12v11a6 6 0 0 1-12 0zM9 4V2h6v2M12 8s-2 2.5-2 3.5a2 2 0 0 0 4 0C14 10.5 12 8 12 8z',
  'rianimazione-anestesia': 'M13 2L5 13h6l-1 9 8-11h-6z',
  eliporto: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM9 8v8M15 8v8M9 12h6',
  neurochirurgia: `${CERVELLO}M15 15l6 6`,
  trapianti: 'M3 15h4l4 3h6a2 2 0 0 0 0-4h-4M7 15v5M12 11s-4-2.3-4-5a2 2 0 0 1 4-1 2 2 0 0 1 4 1c0 2.7-4 5-4 5z',
  'centro-simulazione': 'M12 10a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM5 21c0-5 3-8 7-8s7 3 7 8zM9 17h6',
  'aule-universitarie': 'M2 9l10-5 10 5-10 5zM6 11v5c3 2 9 2 12 0v-5M22 9v6',
};

// Colore del pittogramma sul fondo del reparto: bianco o scuro, quello che si legge meglio.
const lum = (h) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
export const inchiostro = (fondo) => ((1.05 / (lum(fondo) + 0.05)) >= ((lum(fondo) + 0.05) / (lum('#0B2223') + 0.05)) ? '#FFFFFF' : '#0B2223');
