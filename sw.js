// Service worker di MedlyMate: l'app si apre anche senza rete.
// File dell'app: prima la rete (così dopo una pubblicazione arriva subito la versione nuova), se manca la rete la copia salvata.
// Font di Google: copia salvata. Orari (/api/): solo rete, mai copie vecchie.
const VERSIONE = 'medlymate-v13';
const APP = [
  '/', '/index.html', '/manifest.webmanifest', '/design/tokens.css', '/src/ui/stile.css', '/src/config.js',
  '/src/ui/app.js', '/src/ui/html.js', '/src/ui/tema.js', '/src/ui/oggi.js', '/src/ui/settimana.js', '/src/ui/esami.js', '/src/ui/profilo.js', '/src/ui/account.js', '/src/ui/accesso.js', '/src/ui/movimento.js', '/src/vendor/motion.js',
  '/src/core/dates.js', '/src/core/occupazioni.js', '/src/core/carico.js', '/src/core/piano.js', '/src/core/appelli.js',
  '/src/core/orari.js', '/src/core/linkOrari.js', '/src/core/oggi.js', '/src/core/testi.js', '/src/core/settimana.js',
  '/src/core/esami.js', '/src/core/importazione.js', '/src/core/corsiUnits.js', '/src/core/stato.js', '/src/core/calcolo.js', '/src/core/impostazioni.js', '/src/core/semestri.js', '/src/core/sincronia.js', '/src/core/account.js', '/src/data/piani.json',
  '/icone/icona-192.png', '/icone/apple-touch-icon.png', '/icone/favicon-32.png', '/icone/favicon.svg',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSIONE).then((c) => c.addAll(APP)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((nomi) => Promise.all(nomi.filter((n) => n !== VERSIONE).map((n) => caches.delete(n))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const u = new URL(r.url);

  if (u.hostname === 'fonts.googleapis.com' || u.hostname === 'fonts.gstatic.com') {
    e.respondWith(caches.open(VERSIONE).then(async (c) => {
      const salvata = await c.match(r);
      if (salvata) return salvata;
      const risposta = await fetch(r);
      if (risposta.ok || risposta.type === 'opaque') c.put(r, risposta.clone());
      return risposta;
    }));
    return;
  }
  if (u.origin !== self.location.origin || u.pathname.startsWith('/api/')) return; // Supabase e /api/: solo rete

  e.respondWith((async () => {
    const c = await caches.open(VERSIONE);
    try {
      const risposta = await fetch(r);
      if (risposta.ok) c.put(r.mode === 'navigate' ? '/' : r, risposta.clone());
      return risposta;
    } catch {
      return (await c.match(r.mode === 'navigate' ? '/' : r, { ignoreSearch: r.mode === 'navigate' })) ?? Response.error();
    }
  })());
});
