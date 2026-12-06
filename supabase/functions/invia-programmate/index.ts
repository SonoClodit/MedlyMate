// Notifiche programmate di MedlyMate (buongiorno, ripasso, in bocca al lupo, esito da segnare): le calcola l'app
// (src/core/promemoria.js) e le carica in notifiche_programmate; questa funzione le manda quando è l'ora.
// La chiama ogni 5 minuti l'orologio del database (pg_cron + pg_net, supabase/notifiche.sql) con un segreto che
// sta solo nel database (chiavi_push.segreto_cron): senza quel segreto non fa nulla.
import webpush from 'npm:web-push@3.6.7';
import { createClient } from 'npm:@supabase/supabase-js@2.45.4';

const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
const json = (corpo: unknown, status = 200) => new Response(JSON.stringify(corpo), { status, headers: { 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  try {
    const { data: k } = await admin.from('chiavi_push').select('pubblica, privata, segreto_cron').eq('id', 1).maybeSingle();
    if (!k?.segreto_cron || req.headers.get('x-segreto') !== k.segreto_cron) return json({ errore: 'non autorizzato' }, 401);
    webpush.setVapidDetails('https://medlymate.vercel.app', k.pubblica, k.privata);

    // dovute: l'ora è passata da meno di 3 ore (una notifica di ieri non serve più)
    const adesso = new Date();
    const { data: dovute } = await admin.from('notifiche_programmate').select('user_id, chiave, titolo, testo, url, tipo')
      .is('inviata', null).lte('quando', adesso.toISOString()).gt('quando', new Date(adesso.getTime() - 3 * 3600_000).toISOString())
      .order('quando').limit(300);
    if (!dovute?.length) return json({ inviate: 0 });

    const utenti = [...new Set(dovute.map((d) => d.user_id))];
    // tipi spenti dallo studente (preferenze_notifiche): non si mandano, ma si segnano come passate
    const { data: pref } = await admin.from('preferenze_notifiche').select('user_id, spente').in('user_id', utenti);
    const spente = new Map((pref ?? []).map((p) => [p.user_id, p.spente as string[]]));
    const GRUPPO: Record<string, string> = { mattino: 'mattino', ripasso: 'esami', esame: 'esami', esito: 'esami', novita: 'novita' };
    const { data: iscrizioni } = await admin.from('push_iscrizioni').select('endpoint, p256dh, auth, user_id').in('user_id', utenti);
    let inviate = 0;
    for (const n of dovute) {
      const spenta = (spente.get(n.user_id) ?? []).includes(GRUPPO[n.tipo] ?? n.tipo);
      for (const s of spenta ? [] : (iscrizioni ?? []).filter((x) => x.user_id === n.user_id)) {
        try {
          await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
            JSON.stringify({ titolo: n.titolo, testo: n.testo, url: n.url, tag: n.tipo }), { TTL: 3 * 3600, urgency: 'normal' });
          inviate++;
        } catch (e) {
          const codice = (e as { statusCode?: number }).statusCode;
          if (codice === 404 || codice === 410) await admin.from('push_iscrizioni').delete().eq('endpoint', s.endpoint);
        }
      }
      await admin.from('notifiche_programmate').update({ inviata: adesso.toISOString() }).eq('user_id', n.user_id).eq('chiave', n.chiave);
    }
    // quelle rimaste indietro di più di 3 ore si segnano come passate senza mandarle
    await admin.from('notifiche_programmate').update({ inviata: adesso.toISOString() }).is('inviata', null).lte('quando', new Date(adesso.getTime() - 3 * 3600_000).toISOString());
    return json({ inviate });
  } catch (e) {
    return json({ errore: String((e as Error)?.message ?? e) }, 500);
  }
});
