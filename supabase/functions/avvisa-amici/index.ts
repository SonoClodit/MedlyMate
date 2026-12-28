// Notifiche push di MedlyMate (stanze di studio insieme e amici in Focus).
// GET  → la chiave pubblica per iscrivere il dispositivo (le chiavi si creano qui al primo uso, in chiavi_push).
// POST { tipo: 'stanza-invito', stanza, a }  → avvisa l'amico invitato (solo se l'invito l'ha mandato chi chiama).
// POST { tipo: 'stanza-richiesta', stanza }  → avvisa l'host che chi chiama ha chiesto di entrare.
// POST { tipo: 'stanza-avvio', stanza }      → avvisa i membri con l'app chiusa che l'host ha iniziato la sessione.
// POST { tipo: 'stanza-pausa', stanza }      → avvisa l'host che chi chiama propone una pausa.
// POST { tipo: 'amicizia' }                  → avvisa chi ha ricevuto la mia richiesta di amicizia appena fatta.
// POST { tipo: 'amicizia-accettata', a }     → avvisa chi mi aveva chiesto l'amicizia che l'ho accettata.
//   Ogni avviso parte una volta sola (colonna avvisato, al massimo ogni 2 minuti per lo stesso invito).
// POST {} (versioni di prima) → avvisa gli amici iscritti che chi chiama è in Focus; mai chi sta già studiando,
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

// Manda la stessa notifica a tutti i dispositivi iscritti di queste persone; ritorna chi l'ha ricevuta
// Tipi di notifica spenti dallo studente (preferenze_notifiche): chi ha spento questo tipo non la riceve
async function senzaSpenti(utenti: string[], tipo: string) {
  if (!utenti.length) return [];
  const { data } = await admin.from('preferenze_notifiche').select('user_id').in('user_id', utenti).contains('spente', [tipo]);
  const no = new Set((data ?? []).map((x) => x.user_id));
  return utenti.filter((u) => !no.has(u));
}

async function manda(tutti: string[], messaggio: Record<string, string>, tipo: string) {
  const destinatari = await senzaSpenti(tutti, tipo);
  if (!destinatari.length) return new Set<string>();
  const { data: iscrizioni } = await admin.from('push_iscrizioni').select('endpoint, p256dh, auth, user_id').in('user_id', destinatari);
  const avvisati = new Set<string>();
  for (const s of iscrizioni ?? []) {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(messaggio), { TTL: 900, urgency: 'high' });
      avvisati.add(s.user_id);
    } catch (e) {
      const codice = (e as { statusCode?: number }).statusCode;
      if (codice === 404 || codice === 410) await admin.from('push_iscrizioni').delete().eq('endpoint', s.endpoint);
    }
  }
  return avvisati;
}

const nomeDi = async (id: string) => (await admin.from('giocatori').select('nome_utente').eq('user_id', id).maybeSingle()).data?.nome_utente ?? 'Un amico';
const UUID = /^[0-9a-f-]{36}$/;

async function avvisoStanza(io: string, c: { tipo: string; stanza?: string; a?: string }) {
  if (!c.stanza || !UUID.test(c.stanza)) return { inviati: 0 };
  const { data: s } = await admin.from('stanze').select('id, host, fase').eq('id', c.stanza).is('chiusa', null).maybeSingle();
  if (!s) return { inviati: 0 };
  const url = `/?stanza=${s.id}`;
  const prima = new Date(Date.now() - 2 * 60_000).toISOString();

  if (c.tipo === 'stanza-invito') {
    if (!c.a || !UUID.test(c.a)) return { inviati: 0 };
    const { data: inv } = await admin.from('stanza_inviti').select('avvisato, da').eq('stanza', s.id).eq('a', c.a).maybeSingle();
    if (!inv || (inv.da ?? s.host) !== io || (inv.avvisato && Date.parse(inv.avvisato) > Date.parse(prima))) return { inviati: 0 };
    await admin.from('stanza_inviti').update({ avvisato: new Date().toISOString() }).eq('stanza', s.id).eq('a', c.a);
    const n = await nomeDi(io);
    const r = await manda([c.a], { titolo: `${n} ti invita a studiare`, testo: s.fase === 'attesa' ? 'Entra nella stanza: si parte insieme, con lo stesso Focus.' : 'Stanno già studiando: entra e segui lo stesso Focus.', url, tag: `stanza-${s.id}` }, 'stanze');
    return { inviati: r.size };
  }
  if (c.tipo === 'stanza-richiesta') {
    const { data: ric } = await admin.from('stanza_richieste').select('avvisato, stato').eq('stanza', s.id).eq('user_id', io).maybeSingle();
    if (!ric || ric.stato !== 'attesa' || ric.avvisato) return { inviati: 0 };
    await admin.from('stanza_richieste').update({ avvisato: new Date().toISOString() }).eq('stanza', s.id).eq('user_id', io);
    const n = await nomeDi(io);
    const r = await manda([s.host], { titolo: `${n} vuole entrare nella tua stanza`, testo: 'Apri la stanza per farlo entrare.', url, tag: `richiesta-${s.id}` }, 'stanze');
    return { inviati: r.size };
  }
  if (c.tipo === 'stanza-avvio') {
    if (s.host !== io || s.fase !== 'studio') return { inviati: 0 };
    const { data: m } = await admin.from('stanza_membri').select('user_id, segno').eq('stanza', s.id).neq('user_id', io).lt('segno', new Date(Date.now() - 90_000).toISOString());
    const n = await nomeDi(io);
    const r = await manda((m ?? []).map((x) => x.user_id), { titolo: `${n} ha iniziato la sessione`, testo: 'Si studia: apri MedlyMate per seguire il Focus della stanza.', url, tag: `stanza-${s.id}` }, 'stanze');
    return { inviati: r.size };
  }
  if (c.tipo === 'stanza-pausa') {
    if (s.fase !== 'studio') return { inviati: 0 };
    const { data: pr } = await admin.from('stanza_proposte').select('avvisato').eq('stanza', s.id).eq('user_id', io).maybeSingle();
    if (!pr || pr.avvisato) return { inviati: 0 };
    await admin.from('stanza_proposte').update({ avvisato: new Date().toISOString() }).eq('stanza', s.id).eq('user_id', io);
    const n = await nomeDi(io);
    const r = await manda([s.host], { titolo: `${n} propone una pausa`, testo: 'Decidi tu: apri la stanza per metterla per tutti.', url, tag: `pausa-${s.id}` }, 'stanze');
    return { inviati: r.size };
  }
  return { inviati: 0 };
}

// Amicizie: solo appena successo (richiesta da meno di 2 minuti, accettazione da meno di 2 minuti), una volta
async function avvisoAmicizia(io: string, c: { tipo: string; a?: string }) {
  const prima = new Date(Date.now() - 2 * 60_000).toISOString();
  const n = await nomeDi(io);
  if (c.tipo === 'amicizia') {
    const { data: r } = await admin.from('amicizie').select('a, creata').eq('da', io).eq('stato', 'attesa').gt('creata', prima).order('creata', { ascending: false }).limit(1).maybeSingle();
    if (!r) return { inviati: 0 };
    const s = await manda([r.a], { titolo: `${n} vuole essere tuo amico`, testo: 'Accetta da Classifica e amici: così vedi il suo ospedale e puoi studiare insieme.', url: '/#amici', tag: `amicizia-${io}` }, 'amicizie');
    return { inviati: s.size };
  }
  if (!c.a || !UUID.test(c.a)) return { inviati: 0 };
  const { data: r } = await admin.from('amicizie').select('da').eq('da', c.a).eq('a', io).eq('stato', 'accettata').maybeSingle();
  if (!r) return { inviati: 0 };
  const s = await manda([c.a], { titolo: `${n} ha accettato la tua amicizia`, testo: 'Ora vedi il suo ospedale e puoi studiare insieme in una stanza.', url: '/#amici', tag: `amicizia-${io}` }, 'amicizie');
  return { inviati: s.size };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  try {
    const k = await chiavi();
    if (req.method === 'GET') return json({ chiave: k.pubblica });

    const jwt = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
    const { data: { user } } = await admin.auth.getUser(jwt);
    if (!user) return json({ errore: 'non autenticato' }, 401);

    const corpo = await req.json().catch(() => ({}));
    if (corpo?.tipo === 'amicizia' || corpo?.tipo === 'amicizia-accettata') {
      webpush.setVapidDetails('https://medlymate.vercel.app', k.pubblica, k.privata);
      return json(await avvisoAmicizia(user.id, corpo));
    }
    if (typeof corpo?.tipo === 'string' && corpo.tipo.startsWith('stanza-')) {
      webpush.setVapidDetails('https://medlymate.vercel.app', k.pubblica, k.privata);
      return json(await avvisoStanza(user.id, corpo));
    }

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
    const destinatari = await senzaSpenti(amici.filter((id) => !esclusi.has(id)), 'amici-studiano');
    if (!destinatari.length) return json({ inviati: 0 });

    const { data: iscrizioni } = await admin.from('push_iscrizioni').select('endpoint, p256dh, auth, user_id').in('user_id', destinatari);
    webpush.setVapidDetails('https://medlymate.vercel.app', k.pubblica, k.privata);
    const testo = JSON.stringify({ titolo: `${g.nome_utente} sta studiando`, testo: 'Apri Focus: insieme per almeno 25 minuti vale il 10% in più dei punti della sessione.', url: '/#focus' });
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
