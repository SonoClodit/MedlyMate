// Raggio del vialetto dove passeggiano le persone: abbastanza largo da restare fuori da tutti gli edifici del corpo
// (ali, torre, aule), non meno dell'anello dei padiglioni. Gli edifici sono rettangoli { x, z, w, d } centrati.
export const MARGINE_VIALETTO = 0.3;
export function raggioVialetto(edifici, anello = 0) {
  const fuori = edifici.reduce((m, e) => Math.max(m, Math.hypot(Math.abs(e.x) + e.w / 2, Math.abs(e.z) + e.d / 2)), 0);
  return Math.max(anello, fuori + MARGINE_VIALETTO);
}
