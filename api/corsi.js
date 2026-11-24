// Elenco dei corsi di Agenda Web UniTS con i codici di corso, anno e curriculum.
// Legge solo da orari.units.it, una pagina fissa; cambia di rado, quindi cache di un giorno.
export function urlElencoCorsi(aa) {
  const anno = String(aa ?? '');
  if (!/^\d{4}$/.test(anno) || Number(anno) < 2020 || Number(anno) > 2100) throw new Error('anno accademico non valido');
  return `https://orari.units.it/agendaweb/combo.php?sw=ec_&aa=${anno}&page=corsi`;
}

export async function leggiCorsi(aa, fetchFn = fetch) {
  const risposta = await fetchFn(urlElencoCorsi(aa), { headers: { 'user-agent': 'MedlyMate' } });
  if (!risposta.ok) throw new Error(`elenco corsi non raggiungibile (${risposta.status})`);
  return risposta.text();
}

export default async function handler(req, res) {
  try {
    const testo = await leggiCorsi(String(req.query.aa ?? ''));
    res.setHeader('Cache-Control', 's-maxage=86400, stale-while-revalidate=3600');
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.status(200).send(testo);
  } catch (e) {
    res.status(502).json({ errore: e.message });
  }
}
