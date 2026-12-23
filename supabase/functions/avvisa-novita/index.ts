// Notifica push di una novità o di un avviso a tutti i dispositivi iscritti (Canale "Novità & Avvisi").
// POST { novita: '<id>' } con il token di chi chiama (admin) oppure con l'intestazione x-avvisi-token: parte solo se la novità chiede
// la push e se non è già partita. Chi non ha dispositivi iscritti non riceve nulla e nessun errore; gli endpoint
// morti (404 / 410) si cancellano. Riusa chiavi_push e push_iscrizioni di avvisa-amici.
import webpush from 'npm:web-push@3.6.7';
import { createClient } from 'npm:@supabase/supabase-js@2.45.4';

const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-avvisi-token',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (corpo: unknown, status = 200) => new Response(JSON.stringify(corpo), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
const UUID = /^[0-9a-f-]{36}$/;
// Confronto a tempo costante: non rivela quanti caratteri sono giusti.
function chiaveGiusta(dato: string): boolean {
  const atteso = Deno.env.get('AVVISI_CHIAVE') ?? '';
  if (atteso.length < 32 || dato.length !== atteso.length) return false;
  let diff = 0;
  for (let i = 0; i < atteso.length; i++) diff |= atteso.charCodeAt(i) ^ dato.charCodeAt(i);
  return diff === 0;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  try {
    // Due modi di entrare: un amministratore con il suo login, oppure la chiave AVVISI_CHIAVE nell'intestazione
    // x-avvisi-token (usata da Claude, con la chiave inserita dall'utente). La chiave deve avere almeno 32 caratteri.
    // Fail closed: senza chiave giusta e senza un login valido si risponde 401 prima di toccare il database.
    if (!chiaveGiusta(req.headers.get('x-avvisi-token') ?? '')) {
      const jwt = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
      if (!jwt) return json({ errore: 'non autenticato' }, 401);
      const { data, error } = await admin.auth.getUser(jwt);
      const user = error ? null : (data?.user ?? null);
      if (!user) return json({ errore: 'non autenticato' }, 401);
      const { data: lui } = await admin.from('admin_novita').select('user_id').eq('user_id', user.id).maybeSingle();
      if (!lui) return json({ errore: 'non autorizzato' }, 403);
    }

    const corpo = await req.json().catch(() => ({}));
    if (typeof corpo?.novita !== 'string' || !UUID.test(corpo.novita)) return json({ errore: 'novità non valida' }, 400);
    const { data: n } = await admin.from('novita').select('id, categoria, titolo, estratto, push, push_inviato').eq('id', corpo.novita).maybeSingle();
    if (!n || !n.push || n.push_inviato) return json({ inviati: 0 });
    // si segna prima di inviare: un doppio tocco non manda due volte la stessa notifica
    const { data: preso } = await admin.from('novita').update({ push_inviato: new Date().toISOString() }).eq('id', n.id).is('push_inviato', null).select('id');
    if (!preso?.length) return json({ inviati: 0 });

    const { data: k } = await admin.from('chiavi_push').select('pubblica, privata').eq('id', 1).maybeSingle();
    if (!k) return json({ inviati: 0 });
    webpush.setVapidDetails('https://medlymate.vercel.app', k.pubblica, k.privata);
    const { data: tutte } = await admin.from('push_iscrizioni').select('endpoint, p256dh, auth, user_id');
    const { data: no } = await admin.from('preferenze_notifiche').select('user_id').contains('spente', ['novita']);
    const spenti = new Set((no ?? []).map((x) => x.user_id)); // chi ha spento "Novità e avvisi" non la riceve
    const iscrizioni = (tutte ?? []).filter((x) => !spenti.has(x.user_id));
    const messaggio = JSON.stringify({
      titolo: n.categoria === 'avviso' ? `Avviso: ${n.titolo}` : `Novità: ${n.titolo}`,
      testo: n.estratto ?? 'Apri MedlyMate per leggere i dettagli.',
      url: '/?azione=novita', tag: `novita-${n.id}`,
    });
    let inviati = 0;
    const lista = iscrizioni ?? [];
    for (let i = 0; i < lista.length; i += 20) {
      await Promise.all(lista.slice(i, i + 20).map(async (s) => {
        try {
          await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, messaggio, { TTL: 86_400 });
          inviati++;
        } catch (e) {
          const codice = (e as { statusCode?: number }).statusCode;
          if (codice === 404 || codice === 410) await admin.from('push_iscrizioni').delete().eq('endpoint', s.endpoint);
        }
      }));
    }
    return json({ inviati });
  } catch (e) {
    return json({ errore: String((e as Error)?.message ?? e) }, 500);
  }
});
