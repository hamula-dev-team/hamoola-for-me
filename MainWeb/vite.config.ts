import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import path from 'path'

const appRoot = import.meta.dirname
const webSharedRoot = path.resolve(appRoot, '../WebShared')

export default defineConfig({
  base: '/',
  plugins: [
    tailwindcss(),
    react(),
    VitePWA({
      registerType: 'prompt',
      includeAssets: ['brand/*.svg', 'icons/*.svg', 'icons/*.png'],
      manifest: {
        id: 'com.hamoola.pwa.main',
        name: 'حمولة — المنصة اللوجستية الموحدة',
        short_name: 'حمولة',
        description: 'منصة حمولة الذكية لربط الشاحنين التجاريين وشركاء النقل وأساطيل الشحن.',
        theme_color: '#D92D20',
        background_color: '#F8FAFC',
        display: 'standalone',
        orientation: 'any',
        dir: 'rtl',
        lang: 'ar',
        start_url: '/',
        scope: '/',
        icons: [
          { src: '/icons/pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icons/pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          {
            src: '/icons/pwa-512x512-maskable.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
        navigateFallbackDenylist: [/^\/api\//, /^\/partner(?:\/|$)/, /^\/shipper(?:\/|$)/],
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
    port: 3004,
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
      '/partner': {
        target: process.env.VITE_PARTNER_PROXY_TARGET || 'http://localhost:3001',
        changeOrigin: true,
        ws: true,
        secure: false,
      },
      '/shipper': {
        target: process.env.VITE_SHIPPER_PROXY_TARGET || 'http://localhost:3003',
        changeOrigin: true,
        ws: true,
        secure: false,
      },
    },
  },
})
