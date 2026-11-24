// Dal link della pagina orari UniTS incollato dallo studente alla query dell'esportazione iCal.
const HOST = 'orari.units.it';
const PERCORSO = '/agendaweb/export/ec_download_ical_list.php';

export function urlEsportazione(linkPagina) {
  let u;
  try { u = new URL(linkPagina); } catch { throw new Error('link non valido'); }
  if (u.hostname !== HOST) throw new Error('il link deve essere di orari.units.it');
  if (!u.search || u.search.length < 5) throw new Error('nel link mancano i filtri del corso');
  if (u.search.length > 4000) throw new Error('link troppo lungo');
  if (!u.searchParams.get('corso')) throw new Error('nel link manca il corso: nella pagina orari scegli corso e anno, poi copia di nuovo l’indirizzo');
  return `https://${HOST}${PERCORSO}${u.search}`;
}
