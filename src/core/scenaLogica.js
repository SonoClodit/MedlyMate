// Logica pura della scena 3D dell'ospedale, testabile senza Three.js. Sola lettura: nessun effetto su costi, durate o punti.
export const LONG_PRESS_MS = 450; // pressione prolungata per sollevare un reparto e spostarlo
export const LONG_PRESS_PX = 7;   // oltre questo spostamento è un trascinamento (pan), non una pressione

// Quanto è avanti un lavoro (0..1), dai timestamp `inizio` e `fine` del progetto: nessun contatore, nessuna penalità.
export function progressoCantiere(progetto, adesso) {
  const i = progetto?.inizio, f = progetto?.fine;
  if (!Number.isFinite(i) || !Number.isFinite(f) || !Number.isFinite(adesso)) return 0;
  if (f <= i) return adesso >= f ? 1 : 0;
  return Math.max(0, Math.min(1, (adesso - i) / (f - i)));
}

// { idReparto: { progresso } } per i lavori in corso di nuovo reparto o di spostamento (i potenziamenti non cambiano l'edificio).
export function progressiCantieri(progetti = [], adesso) {
  const out = {};
  for (const p of progetti) {
    if (!p || (p.tipo !== 'reparto' && p.tipo !== 'spostamento') || !p.reparto || p.stato !== 'incorso' || !(p.fine > adesso)) continue;
    out[p.reparto] = { progresso: progressoCantiere(p, adesso) };
  }
  return out;
}

// Pressione lunga valida: abbastanza a lungo e senza che il dito si sia mosso.
export const deveSollevare = (durataMs, spostamentoPx) => durataMs >= LONG_PRESS_MS && spostamentoPx <= LONG_PRESS_PX;

// Le coppie di sinergia presenti in `dopo` e assenti in `prima` (confronto per coppia ordinata o no).
export function coppieNuove(prima, dopo) {
  const chiave = (c) => [...c].sort().join('|');
  const viste = new Set((prima ?? []).map(chiave));
  return (dopo ?? []).filter((c) => !viste.has(chiave(c)));
}

// Quanti piani (anche frazionari) mostrare per un cantiere a quel progresso.
export const pianiCantiere = (progresso, piani) => Math.max(0, Math.min(1, progresso)) * piani;

// Scena pesante (tanti reparti) e ferma salvo la rotazione lenta: 30 fotogrammi al secondo bastano e dimezzano il lavoro della GPU.
// Durante un gesto, un'animazione o la modifica (rotazione automatica spenta) il ritmo resta pieno.
export const CHIAMATE_PESANTE = 450;
export const INTERVALLO_CALMO_MS = 30;
export const scenaPesante = (chiamate) => Number.isFinite(chiamate) && chiamate > CHIAMATE_PESANTE;
export const saltaFotogramma = ({ pesante, autoRotate, animando, ultimoMs, oraMs }) => Boolean(pesante && autoRotate && !animando && ultimoMs && oraMs - ultimoMs < INTERVALLO_CALMO_MS);
