import fs from 'node:fs';
import path from 'node:path';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';

const MIME_TYPES: Record<string, string> = {
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
};

/** Self-hosts @codavaio/codava-payment-icons under /payment-icons in dev & build. */
function codavaPaymentIconsPlugin(): Plugin {
  const iconsSource = path.resolve(
    import.meta.dirname,
    'node_modules/@codavaio/codava-payment-icons/icons',
  );
  return {
    name: 'hamoola-codava-payment-icons',
    configureServer(server) {
      server.middlewares.use('/payment-icons', (req, res, next) => {
        const cleanPath = (req.url ?? '').split('?')[0].replace(/^\/+/, '');
        if (!cleanPath || cleanPath.includes('..')) return next();
        const filePath = path.join(iconsSource, cleanPath);
        if (!filePath.startsWith(iconsSource) || !fs.existsSync(filePath)) {
          return next();
        }
        const ext = path.extname(filePath).toLowerCase();
        res.setHeader('Content-Type', MIME_TYPES[ext] ?? 'application/octet-stream');
        res.setHeader('Cache-Control', 'public, max-age=86400');
        fs.createReadStream(filePath).pipe(res);
      });
    },
    closeBundle() {
      if (!fs.existsSync(iconsSource)) return;
      const dest = path.resolve(import.meta.dirname, 'dist/payment-icons');
      fs.cpSync(iconsSource, dest, { recursive: true });
    },
  };
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), codavaPaymentIconsPlugin()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (/[\\/]node_modules[\\/]maplibre-gl[\\/]/.test(id)) return 'maplibre';
          if (/[\\/]node_modules[\\/]react-router(-dom)?[\\/]/.test(id)) return 'router';
          return undefined;
        },
      },
    },
  },
  server: {
    port: 5174,
    strictPort: true,
    proxy: {
      '/api': {
        target: 'http://localhost:5232',
        changeOrigin: true,
      },
      '/hubs': {
        target: 'http://localhost:5232',
        changeOrigin: true,
        ws: true,
      },
    },
  },
});
