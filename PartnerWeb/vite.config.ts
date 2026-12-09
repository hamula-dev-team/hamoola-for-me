import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import path from 'path'

const appRoot = import.meta.dirname
const webSharedRoot = path.resolve(appRoot, '../WebShared')

const basePath = process.env.VITE_BASE_PATH || '/partner/'

// https://vite.dev/config/
export default defineConfig({
  base: basePath,
  plugins: [
    tailwindcss(),
    react(),
    VitePWA({
      registerType: 'prompt',
      includeAssets: ['brand/*.svg', 'icons/*.svg', 'icons/*.png'],
      manifest: {
        id: 'com.hamoola.pwa.partner',
        name: 'حمولة — بوابة شريك النقل الموحدة',
        short_name: 'شريك حمولة',
        description: 'بوابة شريك النقل الموحدة لشركات ومكاتب النقل لإدارة الأسطول وسائقي الأسطول والحمولات والتوثيق.',
        theme_color: '#047857',
        background_color: '#F8FAFC',
        display: 'standalone',
        orientation: 'any',
        dir: 'rtl',
        lang: 'ar',
        start_url: basePath,
        scope: basePath,
        icons: [
          { src: 'icons/pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          {
            src: 'icons/pwa-512x512-maskable.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
        navigateFallbackDenylist: [/^\/api\//],
        runtimeCaching: [
          { urlPattern: /^\/api\/.*/i, handler: 'NetworkOnly' },
          {
            urlPattern: /^https:\/\/fonts\.(?:googleapis|gstatic)\.com\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'google-fonts-cache',
              expiration: { maxEntries: 10, maxAgeSeconds: 60 * 60 * 24 * 365 },
            },
          },
        ],
      },
      devOptions: {
        enabled: false,
      },
    }),
  ],
  resolve: {
    alias: {
      '@': path.resolve(appRoot, './src'),
      '@hamoola/web-ui': path.resolve(webSharedRoot, 'ui/src/index.ts'),
      '@hamoola/web-core': path.resolve(webSharedRoot, 'core/src/index.ts'),
      '@hamoola/tokens': path.resolve(webSharedRoot, 'tokens'),
      react: path.resolve(appRoot, 'node_modules/react'),
      'react-dom': path.resolve(appRoot, 'node_modules/react-dom'),
      'react-router-dom': path.resolve(appRoot, 'node_modules/react-router-dom'),
      'lucide-react': path.resolve(appRoot, 'node_modules/lucide-react'),
      clsx: path.resolve(appRoot, 'node_modules/clsx'),
      'tailwind-merge': path.resolve(appRoot, 'node_modules/tailwind-merge'),
      i18next: path.resolve(appRoot, 'node_modules/i18next'),
      'react-i18next': path.resolve(appRoot, 'node_modules/react-i18next'),
    },
  },
  server: {
    port: 3001,
    strictPort: true,
    allowedHosts: true,
    fs: {
      allow: [path.resolve(appRoot, '../..')],
    },
    watch: {
      usePolling: process.env.CHOKIDAR_USEPOLLING === 'true',
    },
    proxy: {
      '/api': {
        target: process.env.VITE_API_PROXY_TARGET || 'http://localhost:5223',
        changeOrigin: true,
        secure: false,
      },
    },
  },
})
