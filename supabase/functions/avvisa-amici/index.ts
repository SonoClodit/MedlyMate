// Notifiche "un amico ha iniziato a studiare" (MedlyMate). Chiamata dall'app quando lo studente apre una sessione Focus.
// GET  → la chiave pubblica per iscrivere il dispositivo (le chiavi si creano qui al primo uso, in chiavi_push).
// POST → avvisa gli amici iscritti, se chi chiama è davvero in Focus adesso; mai chi sta già studiando,
//        al massimo un avviso ogni 30 minuti per coppia. Gli altri ricevono solo il nome utente.
import webpush from 'npm:web-push@3.6.7';
import { createClient } from 'npm:@supabase/supabase-js@2.45.4';

const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
};
const json = (corpo: unknown, status = 200) => new Response(JSON.stringify(corpo), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

async function chiavi() {
  let { data } = await admin.from('chiavi_push').select('pubblica, privata').eq('id', 1).maybeSingle();
  if (!data) {
    const k = webpush.generateVAPIDKeys();
    await admin.from('chiavi_push').insert({ id: 1, pubblica: k.publicKey, privata: k.privateKey });
    ({ data } = await admin.from('chiavi_push').select('pubblica, privata').eq('id', 1).maybeSingle());
  }
  return data!;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  try {
    const k = await chiavi();
    if (req.method === 'GET') return json({ chiave: k.pubblica });

    const jwt = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
    const { data: { user } } = await admin.auth.getUser(jwt);
    if (!user) return json({ errore: 'non autenticato' }, 401);

    const adesso = Date.now();
    const { data: io } = await admin.from('presenze').select('stato, aggiornato').eq('user_id', user.id).maybeSingle();
    if (!io || io.stato !== 'studio' || Date.parse(io.aggiornato) < adesso - 120_000) return json({ inviati: 0 });
    const { data: g } = await admin.from('giocatori').select('nome_utente').eq('user_id', user.id).maybeSingle();
    if (!g) return json({ inviati: 0 });

    const { data: am } = await admin.from('amicizie').select('da, a').eq('stato', 'accettata').or(`da.eq.${user.id},a.eq.${user.id}`);
    const amici = (am ?? []).map((x) => (x.da === user.id ? x.a : x.da));
    if (!amici.length) return json({ inviati: 0 });

    const { data: gia } = await admin.from('avvisi_inviati').select('a').eq('da', user.id).gt('quando', new Date(adesso - 30 * 60_000).toISOString());
    const { data: occupati } = await admin.from('presenze').select('user_id').in('user_id', amici).gt('aggiornato', new Date(adesso - 120_000).toISOString());
    const esclusi = new Set([...(gia ?? []).map((x) => x.a), ...(occupati ?? []).map((x) => x.user_id)]);
    const destinatari = amici.filter((id) => !esclusi.has(id));
    if (!destinatari.length) return json({ inviati: 0 });

    const { data: iscrizioni } = await admin.from('push_iscrizioni').select('endpoint, p256dh, auth, user_id').in('user_id', destinatari);
    webpush.setVapidDetails('https://medlymate.vercel.app', k.pubblica, k.privata);
    const testo = JSON.stringify({ titolo: `${g.nome_utente} sta studiando`, testo: 'Apri Focus e studiate insieme: +10% di punti dopo 25 minuti.', url: '/#focus' });
    const avvisati = new Set<string>();
    for (const s of iscrizioni ?? []) {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, testo, { TTL: 900 });
        avvisati.add(s.user_id);
      } catch (e) {
        const codice = (e as { statusCode?: number }).statusCode;
        if (codice === 404 || codice === 410) await admin.from('push_iscrizioni').delete().eq('endpoint', s.endpoint); // dispositivo non più iscritto
      }
    }
    if (avvisati.size) await admin.from('avvisi_inviati').upsert([...avvisati].map((a) => ({ da: user.id, a, quando: new Date().toISOString() })));
    return json({ inviati: avvisati.size });
  } catch (e) {
    return json({ errore: String((e as Error)?.message ?? e) }, 500);
  }
});
