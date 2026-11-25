// Segni sul tetto dei reparti progettati con ChatGPT (docs/prompt-reparti.md). Ogni forma:
// [forma, misure, posizione [x, y, z] con y = 0 sul tetto, rotazione in gradi, colore, luminosa].
// Colore: 'C' = colore del reparto, 'T' = versione chiara, 'S' = versione scura, oppure un hex fisso.
// Misure: r raggio, s spessore (toro), rt/rb raggio sopra/sotto e h altezza (cilindro), l/a/p (box).
// Il costruttore (reparti.js) rimpicciolisce un segno che esce dall'ingombro 1,2 × 1,2 × 1,0.
export const SEGNI = {
  'medicina-generale': [
    ['toro', { r: 0.3, s: 0.065 }, [0, 0.45, 0], [90, 0, 0], 'C', true],
    ['cilindro', { rt: 0.07, rb: 0.07, h: 0.45 }, [0, 0.15, 0], [0, 0, 0], 'T', false],
    ['sfera', { r: 0.13 }, [0, 0.78, 0], [0, 0, 0], 'C', true],
  ],
  dermatologia: [ // un cerotto: striscia con il tampone al centro
    ['box', { l: 1.0, a: 0.08, p: 0.34 }, [0, 0.3, 0], [0, 0, 18], 'C', true],
    ['box', { l: 0.34, a: 0.1, p: 0.3 }, [0, 0.31, 0], [0, 0, 18], 'T', false],
    ['sfera', { r: 0.03 }, [-0.32, 0.43, 0.08], [0, 0, 0], 'S', false],
    ['sfera', { r: 0.03 }, [0.32, 0.2, 0.08], [0, 0, 0], 'S', false],
  ],
  oculistica: [
    ['sfera', { r: 0.38 }, [0, 0.48, 0], [0, 0, 0], '#F4FBF8', false],
    ['sfera', { r: 0.2 }, [0, 0.48, 0.3], [0, 0, 0], 'C', true],
    ['sfera', { r: 0.09 }, [0, 0.48, 0.47], [0, 0, 0], '#102624', false],
  ],
  'igiene-orale': [
    ['box', { l: 0.17, a: 0.78, p: 0.15 }, [0, 0.4, 0], [0, 0, -25], 'C', true],
    ['box', { l: 0.3, a: 0.18, p: 0.2 }, [0.17, 0.82, 0], [0, 0, -25], 'T', false],
  ],
  'laboratorio-microbiologia': [
    ['sfera', { r: 0.32 }, [0, 0.48, 0], [0, 0, 0], 'C', true],
    ['cilindro', { rt: 0.045, rb: 0.045, h: 0.3 }, [0.35, 0.48, 0], [0, 0, 90], 'T', false],
    ['sfera', { r: 0.1 }, [0.51, 0.48, 0], [0, 0, 0], 'C', true],
  ],
  'farmacia-ospedaliera': [
    ['cilindro', { rt: 0.22, rb: 0.22, h: 0.72 }, [0, 0.5, 0], [0, 0, 90], 'C', true],
    ['box', { l: 0.36, a: 0.06, p: 0.45 }, [0, 0.5, 0], [0, 0, 0], 'T', false],
  ],
  ortodonzia: [
    ['toro', { r: 0.35, s: 0.055 }, [0, 0.4, 0], [90, 0, 0], 'C', true],
    ['box', { l: 0.14, a: 0.15, p: 0.12 }, [-0.25, 0.4, 0.25], [0, 0, 0], 'T', true],
    ['box', { l: 0.14, a: 0.15, p: 0.12 }, [0.25, 0.4, 0.25], [0, 0, 0], 'T', true],
  ],
  endodonzia: [
    ['sfera', { r: 0.32 }, [0, 0.65, 0], [0, 0, 0], '#F4FBF8', false],
    ['cono', { r: 0.24, h: 0.55 }, [0, 0.27, 0], [180, 0, 0], 'C', true],
    ['cilindro', { rt: 0.045, rb: 0.045, h: 0.5 }, [0, 0.5, 0.2], [0, 0, 0], 'T', true],
  ],
  otorinolaringoiatria: [
    ['toro', { r: 0.32, s: 0.11 }, [0, 0.5, 0], [0, 0, 0], 'C', true],
    ['sfera', { r: 0.12 }, [0, 0.5, 0.24], [0, 0, 0], 'T', false],
  ],
  'anatomia-patologica': [
    ['cilindro', { rt: 0.09, rb: 0.09, h: 0.52 }, [0, 0.55, 0], [0, 0, -35], 'C', true],
    ['box', { l: 0.55, a: 0.1, p: 0.16 }, [0, 0.12, 0], [0, 0, 0], 'T', false],
    ['cilindro', { rt: 0.07, rb: 0.07, h: 0.42 }, [0.2, 0.3, 0], [0, 0, 0], 'C', false],
  ],
  ginecologia: [ // il simbolo ♀ in piedi
    ['toro', { r: 0.26, s: 0.07 }, [0, 0.72, 0], [0, 0, 0], 'C', true],
    ['box', { l: 0.12, a: 0.42, p: 0.12 }, [0, 0.25, 0], [0, 0, 0], 'C', true],
    ['box', { l: 0.4, a: 0.1, p: 0.12 }, [0, 0.24, 0], [0, 0, 0], 'T', true],
  ],
  pneumologia: [
    ['sfera', { r: 0.24 }, [-0.22, 0.42, 0], [0, 0, 0], 'T', true],
    ['sfera', { r: 0.24 }, [0.22, 0.42, 0], [0, 0, 0], 'T', true],
    ['cilindro', { rt: 0.075, rb: 0.075, h: 0.55 }, [0, 0.68, 0], [0, 0, 0], 'C', true],
  ],
  'chirurgia-maxillo-facciale': [
    ['toro', { r: 0.34, s: 0.085 }, [0, 0.45, 0], [90, 0, 0], 'C', true],
    ['box', { l: 0.4, a: 0.09, p: 0.09 }, [0, 0.65, 0.3], [0, 0, 0], 'T', true],
    ['sfera', { r: 0.065 }, [-0.15, 0.65, 0.36], [0, 0, 0], 'S', false],
    ['sfera', { r: 0.065 }, [0.15, 0.65, 0.36], [0, 0, 0], 'S', false],
  ],
  'protesi-dentaria': [
    ['cilindro', { rt: 0.27, rb: 0.34, h: 0.22 }, [0, 0.7, 0], [0, 0, 0], 'T', true],
    ['cilindro', { rt: 0.2, rb: 0.29, h: 0.3 }, [0, 0.42, 0], [0, 0, 0], 'C', true],
  ],
  nefrologia: [
    ['sfera', { r: 0.34 }, [0, 0.48, 0], [0, 0, 0], 'C', true],
    ['sfera', { r: 0.18 }, [0.17, 0.48, 0.25], [0, 0, 0], 'T', false],
    ['cilindro', { rt: 0.07, rb: 0.07, h: 0.45 }, [0, 0.48, 0.3], [0, 0, 90], 'C', true],
  ],
  neurologia: [
    ['sfera', { r: 0.34 }, [-0.18, 0.48, 0], [0, 0, 0], 'C', true],
    ['sfera', { r: 0.34 }, [0.18, 0.48, 0], [0, 0, 0], 'T', true],
    ['box', { l: 0.07, a: 0.55, p: 0.07 }, [0, 0.48, 0.25], [0, 0, 0], 'S', false],
  ],
  gastroenterologia: [
    ['sfera', { r: 0.33 }, [0, 0.5, 0], [0, 0, 0], 'C', true],
    ['cilindro', { rt: 0.11, rb: 0.11, h: 0.35 }, [0.2, 0.8, 0], [0, 0, -40], 'T', false],
  ],
  urologia: [
    ['sfera', { r: 0.29 }, [0, 0.53, 0], [0, 0, 0], 'C', true],
    ['cilindro', { rt: 0.065, rb: 0.065, h: 0.4 }, [-0.25, 0.78, 0], [0, 0, 30], 'T', false],
    ['cilindro', { rt: 0.065, rb: 0.065, h: 0.4 }, [0.25, 0.78, 0], [0, 0, -30], 'T', false],
  ],
  'medicina-nucleare': [
    ['sfera', { r: 0.16 }, [0, 0.48, 0], [0, 0, 0], 'T', true],
    ['toro', { r: 0.43, s: 0.045 }, [0, 0.48, 0], [0, 0, 0], 'C', true],
    ['toro', { r: 0.43, s: 0.045 }, [0, 0.48, 0], [65, 0, 55], 'T', true],
  ],
  ematologia: [
    ['sfera', { r: 0.32 }, [0, 0.3, 0], [0, 0, 0], 'C', true],
    ['cono', { r: 0.3, h: 0.48 }, [0, 0.75, 0], [0, 0, 0], 'C', true],
  ],
  'mensa-ospedaliera': [
    ['cilindro', { rt: 0.38, rb: 0.38, h: 0.09 }, [0, 0.38, 0], [0, 0, 0], 'C', true],
    ['toro', { r: 0.25, s: 0.035 }, [0, 0.43, 0], [90, 0, 0], 'T', true],
    ['box', { l: 0.07, a: 0.75, p: 0.08 }, [-0.53, 0.38, 0], [0, 0, 0], 'T', false],
    ['cilindro', { rt: 0.035, rb: 0.035, h: 0.75 }, [0.53, 0.38, 0], [0, 0, 0], 'T', false],
  ],
  'chirurgia-vascolare': [
    ['cilindro', { rt: 0.11, rb: 0.11, h: 0.75 }, [0, 0.38, 0], [0, 0, 0], 'C', true],
    ['cilindro', { rt: 0.09, rb: 0.09, h: 0.42 }, [-0.24, 0.73, 0], [0, 0, 45], 'T', true],
    ['cilindro', { rt: 0.09, rb: 0.09, h: 0.42 }, [0.24, 0.73, 0], [0, 0, -45], 'T', true],
  ],
  oncologia: [
    ['box', { l: 0.19, a: 0.9, p: 0.12 }, [-0.13, 0.45, 0], [0, 0, 30], 'C', true],
    ['box', { l: 0.19, a: 0.9, p: 0.12 }, [0.13, 0.45, 0], [0, 0, -30], 'T', true],
  ],
  radioterapia: [
    ['cono', { r: 0.35, h: 0.75 }, [0, 0.4, 0], [180, 0, 0], 'C', true],
    ['sfera', { r: 0.19 }, [0, 0.12, 0.3], [0, 0, 0], 'T', true],
  ],
  'medicina-trasfusionale': [
    ['box', { l: 0.55, a: 0.65, p: 0.17 }, [0, 0.4, 0], [0, 0, 0], 'C', true],
    ['cilindro', { rt: 0.04, rb: 0.04, h: 0.3 }, [0, 0.86, 0], [0, 0, 0], 'T', false],
    ['sfera', { r: 0.14 }, [0, 0.38, 0.12], [0, 0, 0], '#F4FBF8', false],
  ],
  'rianimazione-anestesia': [
    ['box', { l: 0.85, a: 0.65, p: 0.14 }, [0, 0.48, 0], [0, 0, 0], 'C', true],
    ['box', { l: 0.68, a: 0.045, p: 0.04 }, [0, 0.5, 0.09], [0, 0, 0], 'T', true],
    ['box', { l: 0.18, a: 0.2, p: 0.05 }, [0.2, 0.65, 0.1], [0, 0, 45], 'T', true],
  ],
  neurochirurgia: [
    ['sfera', { r: 0.32 }, [0, 0.5, 0], [0, 0, 0], 'C', true],
    ['cilindro', { rt: 0.055, rb: 0.055, h: 0.95 }, [0.35, 0.48, 0], [0, 0, 35], 'T', true],
  ],
  trapianti: [
    ['sfera', { r: 0.25 }, [0, 0.7, 0], [0, 0, 0], 'C', true],
    ['box', { l: 0.55, a: 0.13, p: 0.2 }, [-0.2, 0.35, 0], [0, 0, -20], 'T', false],
    ['box', { l: 0.55, a: 0.13, p: 0.2 }, [0.2, 0.35, 0], [0, 0, 20], 'T', false],
  ],
  'centro-simulazione': [
    ['sfera', { r: 0.21 }, [0, 0.78, 0], [0, 0, 0], 'T', true],
    ['cilindro', { rt: 0.22, rb: 0.32, h: 0.5 }, [0, 0.3, 0], [0, 0, 0], 'C', true],
  ],
  'aule-universitarie': [
    ['box', { l: 0.85, a: 0.55, p: 0.09 }, [0, 0.42, 0], [0, 0, 0], 'C', true],
    ['box', { l: 0.35, a: 0.07, p: 0.42 }, [-0.2, 0.78, 0.1], [0, 0, -10], 'T', false],
    ['box', { l: 0.35, a: 0.07, p: 0.42 }, [0.2, 0.78, 0.1], [0, 0, 10], 'T', false],
  ],
};
