import { urlEsportazione } from '../src/core/linkOrari.js';

export async function leggi(link, fetchFn = fetch) {
  const risposta = await fetchFn(urlEsportazione(link), { headers: { 'user-agent': 'MedlyMate' } });
  if (!risposta.ok) throw new Error(`orari non raggiungibili (${risposta.status})`);
  const testo = await risposta.text();
  if (!testo.includes('BEGIN:VCALENDAR')) throw new Error('risposta non valida');
  return testo;
}

export default async function handler(req, res) {
  try {
    const testo = await leggi(String(req.query.link ?? ''));
    res.setHeader('Cache-Control', 's-maxage=120, stale-while-revalidate=60');
    res.setHeader('Content-Type', 'text/calendar; charset=utf-8');
    res.status(200).send(testo);
  } catch (e) {
    res.status(502).json({ errore: e.message });
  }
}
