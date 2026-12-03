// Dopo l'attivazione dei punti da Focus l'ospedale è un terreno libero: le schermate sociali (amici, stanze) lo leggono da qui.
let attivo = false;
export const impostaTerreno = (v) => { attivo = Boolean(v); };
export const terrenoAttivo = () => attivo;
