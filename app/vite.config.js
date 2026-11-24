import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath } from 'node:url';

const radice = (p) => fileURLToPath(new URL(p, import.meta.url));

// La logica di src/core/ (piano, carico, orari, Focus) e il design system restano nella radice del
// repository e sono condivisi con l'app attuale: qui si importano con gli alias @core e @sistema.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@core': radice('../src/core'),
      '@dati-piani': radice('../src/data/piani.json'),
      '@sistema': radice('../design/sistema'),
      '@kit': radice('../design/brand/kit'),
      // accesso e dati su Supabase: lo stesso modulo dell'app attuale (nessuna libreria, solo chiave pubblica)
      '@account': radice('../src/ui/account.js'),
    },
  },
  // In sviluppo /api va alle funzioni pubblicate (orari.units.it si legge solo da lì).
  server: { fs: { allow: [radice('..')] }, proxy: { '/api': { target: 'https://medlymate.vercel.app', changeOrigin: true } } },
});
