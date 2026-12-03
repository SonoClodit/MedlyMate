// Sinergie e durata dei lavori. Dal 03/12/2026 le posizioni stanno nel terreno libero (terreno.js): qui resta solo l'effetto delle sinergie
// sulla durata dei progetti a tempo (mai punti, mai velocità a pagamento).
export const riduzioneDurata = (sinergie) => Math.min(0.3, 0.1 * Math.max(0, sinergie));
