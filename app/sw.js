// Service worker della nuova app: si apre anche senza rete.
// L'elenco dei file e la versione li inserisce la build (plugin in vite.config.js): non vanno scritti a mano.
// Pagina: prima la rete (dopo una pubblicazione arriva subito la versione nuova), senza rete la copia salvata.
// File con il codice nel nome (/assets/): copia salvata, non cambiano mai. Font di Google: copia salvata.
// Modelli 3D (/modelli/vN/): copia salvata in una cache a parte che resta tra una versione e l'altra.
// Supabase e /api/ (orari): solo rete, mai copie vecchie.
const VERSIONE = 'medlymate-__VERSIONE__';
const APP = __APP__;
const MODELLI = 'modelli-medlymate-v2'; // non inizia con 'medlymate-': non si cancella agli aggiornamenti
const MODELLI_VECCHI = ['modelli-medlymate-v1']; // modelli non compressi di prima: si tolgono

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSIONE).then((c) => c.addAll(APP)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((nomi) => Promise.all(nomi.filter((n) => (n.startsWith('medlymate-') && n !== VERSIONE) || MODELLI_VECCHI.includes(n)).map((n) => caches.delete(n))))
      .then(() => self.clients.claim()),
  );
});

async function salvataPrima(r, cache = VERSIONE) {
  const c = await caches.open(cache);
  const salvata = await c.match(r, { ignoreVary: true });
  if (salvata) return salvata;
  const risposta = await fetch(r);
  if (risposta.ok || risposta.type === 'opaque') c.put(r, risposta.clone());
  return risposta;
}

self.addEventListener('fetch', (e) => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const u = new URL(r.url);
  if (u.hostname === 'fonts.googleapis.com' || u.hostname === 'fonts.gstatic.com') { e.respondWith(salvataPrima(r)); return; }
  if (u.origin !== self.location.origin || u.pathname.startsWith('/api/')) return;
  if (u.pathname.startsWith('/assets/')) { e.respondWith(salvataPrima(r)); return; }
  if (u.pathname.startsWith('/modelli/')) { e.respondWith(salvataPrima(r, MODELLI)); return; }

  e.respondWith((async () => {
    const c = await caches.open(VERSIONE);
    const chiave = r.mode === 'navigate' ? '/index.html' : r;
    try {
      const risposta = await fetch(r);
      if (risposta.ok) c.put(chiave, risposta.clone());
      return risposta;
    } catch {
      return (await c.match(chiave, { ignoreSearch: true, ignoreVary: true })) ?? Response.error();
    }
  })());
});

// Notifiche degli amici (funzione avvisa-amici): testo dal server, tocco che apre Focus.
self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { titolo: 'MedlyMate', testo: e.data?.text() ?? '' }; }
  e.waitUntil(self.registration.showNotification(d.titolo ?? 'MedlyMate', {
    body: d.testo ?? '', icon: '/icone/v2/icona-192.png', badge: '/icone/v2/icona-monochrome-192.png',
    tag: d.tag ?? 'amici-studio', renotify: Boolean(d.tag), data: { url: d.url ?? '/#focus' },
  }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = new URL(e.notification.data?.url ?? '/', self.location.origin).href;
  e.waitUntil((async () => {
    const aperte = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const una = aperte.find((c) => new URL(c.url).origin === self.location.origin);
    // app già aperta: la porta lei alla stanza, senza ricaricare (App.jsx ascolta i messaggi)
    if (una) { await una.focus(); una.postMessage({ tipo: 'apri', url }); return una; }
    return self.clients.openWindow(url);
  })());
});
    const una = aperte.find((c) => new URL(c.url).origin === self.location.origin);
    // app già aperta: la porta lei alla stanza o applica la pausa, senza ricaricare (App.jsx ascolta i messaggi)
    if (una) { await una.focus(); una.postMessage(focus ? { tipo: 'focus', op } : { tipo: 'apri', url }); return una; }
    return self.clients.openWindow(url);
  })());
});
