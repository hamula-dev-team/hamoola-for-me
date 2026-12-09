import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'
import path from 'node:path'

const appRoot = import.meta.dirname
const webSharedRoot = path.resolve(appRoot, '../WebShared')

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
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
    port: 3000,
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
