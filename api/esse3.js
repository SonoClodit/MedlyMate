// Appelli d'esame pubblici da Esse3 UniTS. Solo esse3.units.it, solo GET, solo le pagine pubbliche degli appelli.
const HOST = 'https://esse3.units.it';
const PERCORSI = ['/ListaAppelliOfferta.do', '/e3rest/api/calesa-service-v1/appelli'];

export function urlEsse3(percorso, query = '') {
  const p = String(percorso ?? '');
  if (!PERCORSI.some((x) => p === x || p.startsWith(`${x}/`)) || p.includes('..') || /[^A-Za-z0-9/._-]/.test(p)) {
    throw new Error('pagina non permessa');
  }
  const q = String(query ?? '');
  if (q.length > 500) throw new Error('richiesta troppo lunga');
  return `${HOST}${p}${q ? `?${q}` : ''}`;
}

export async function leggiEsse3(percorso, query, fetchFn = fetch) {
  const r = await fetchFn(urlEsse3(percorso, query), { headers: { 'user-agent': 'MedlyMate', 'accept-language': 'it' } });
  if (!r.ok) throw new Error(`Esse3 non raggiungibile (${r.status})`);
  return r.text();
}

export default async function handler(req, res) {
  try {
    const { percorso, ...resto } = req.query;
    const query = new URLSearchParams(Object.entries(resto).flatMap(([k, v]) => (Array.isArray(v) ? v.map((x) => [k, x]) : [[k, v]]))).toString();
    const testo = await leggiEsse3(String(percorso ?? ''), query);
    res.setHeader('Cache-Control', 's-maxage=3600, stale-while-revalidate=600');
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.status(200).send(testo);
  } catch (e) {
    res.status(502).json({ errore: e.message });
  }
}
