import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const radice = (p) => fileURLToPath(new URL(p, import.meta.url));

// Service worker: alla build riceve l'elenco dei file da tenere senza rete e una versione che cambia
// quando cambia l'app (così il telefono scarica quella nuova e butta la vecchia).
function serviceWorker() {
  return {
    name: 'medlymate-sw',
    apply: 'build',
    generateBundle(_opzioni, bundle) {
      const file = Object.keys(bundle).filter((f) => !f.endsWith('.map')).map((f) => `/${f}`);
      const icone = ['favicon.svg', 'favicon-16.png', 'favicon-32.png', 'favicon-48.png', 'apple-touch-icon.png', 'icona-192.png', 'icona-512.png', 'icona-maskable-512.png', 'icona-monochrome-192.png', 'icona-monochrome-512.png'].map((f) => `/icone/v2/${f}`);
      const app = ['/', '/index.html', '/manifest.webmanifest', '/favicon.ico', '/favicon.svg', '/apple-touch-icon.png', ...icone, ...file.filter((f) => f !== '/index.html')];
      const codice = readFileSync(radice('./sw.js'), 'utf8');
      const versione = createHash('sha256').update(`${app.join('|')}|${codice}`).digest('hex').slice(0, 10);
      const sorgente = codice.replace('__VERSIONE__', versione).replace('__APP__', JSON.stringify([...new Set(app)]));
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: sorgente });
    },
  };
}

// La logica di src/core/ (piano, carico, orari, Focus) e il design system restano nella radice del
// repository e sono condivisi con l'app attuale: qui si importano con gli alias @core e @sistema.
export default defineConfig({
  plugins: [react(), tailwindcss(), serviceWorker()],
  resolve: {
    alias: {
      '@core': radice('../src/core'),
      '@dati-piani': radice('../src/data/piani.json'),
      '@sistema': radice('../design/sistema'),
      '@kit': radice('../design/brand/kit'),
    },
  },
  // In sviluppo /api va alle funzioni pubblicate (orari.units.it si legge solo da lì).
  server: { fs: { allow: [radice('..')] }, proxy: { '/api': { target: 'https://medlymate.vercel.app', changeOrigin: true } } },
});
