import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg', 'push-handler.js'],
      workbox: {
        importScripts: ['push-handler.js'],
        navigateFallbackDenylist: [/^\/push-handler\.js$/],
      },
      manifest: {
        name: 'Diario',
        short_name: 'Diario',
        description: 'Mi diario personal: tareas, objetivos, reflexión y frases.',
        lang: 'es',
        start_url: '/',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#101318',
        theme_color: '#101318',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
})
