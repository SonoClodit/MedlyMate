// Modalità prova per il collaudo del nuovo sistema di costruzione: solo sulle Preview di Vercel e in locale, mai su medlymate.vercel.app.
// Si accende con ?prova=hospital e si spegne con ?prova=off. Simula T già passato e punti da Focus in abbondanza, solo in questo browser:
// niente viene mandato all'account (né dati sincronizzati né profilo di gioco) e il database non viene toccato.
const CHIAVE = 'medlymate.prova';
export const PROVA_T = '2026-12-01T00:00:00+01:00';
export const PROVA_PUNTI = 100000;

const ospitePermesso = () => {
  const h = globalThis.location?.hostname ?? '';
  return h === 'localhost' || h === '127.0.0.1' || (h.endsWith('.vercel.app') && h !== 'medlymate.vercel.app');
};

function leggiParametro() {
  try {
    const p = new URLSearchParams(globalThis.location.search).get('prova');
    if (p === 'hospital') localStorage.setItem(CHIAVE, '1');
    else if (p === 'off') localStorage.removeItem(CHIAVE);
    if (p === 'hospital' || p === 'off') {
      const u = new URL(globalThis.location.href); u.searchParams.delete('prova');
      globalThis.history.replaceState(null, '', u.pathname + u.search + u.hash);
    }
  } catch { /* storage non disponibile: nessuna prova */ }
}
if (ospitePermesso()) leggiParametro();

export const provaAttiva = () => {
  if (!ospitePermesso()) return false;
  try { return localStorage.getItem(CHIAVE) === '1'; } catch { return false; }
};
