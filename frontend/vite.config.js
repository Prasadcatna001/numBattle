import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'icon-192.png', 'icon-512.png'],
      manifest: {
        name: 'NumBattle',
        short_name: 'NumBattle',
        description: 'A real-time multiplayer number-guessing battle game',
        start_url: '/',
        display: 'standalone',
        background_color: '#0f0e1a',
        theme_color: '#4338ca',
        orientation: 'portrait-primary',
        categories: ['games', 'entertainment'],
        icons: [
          {
            src: '/icon-192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any maskable',
          },
          {
            src: '/icon-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any maskable',
          },
        ],
      },
      workbox: {
        // Cache static assets (JS, CSS, fonts, images)
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
        // Runtime caching: network-first for API calls, cache-first for assets
        runtimeCaching: [
          {
            urlPattern: /^https?:\/\/.*\/api\/.*/i,
            handler: 'NetworkOnly', // Never cache API — always fresh data
            options: { cacheName: 'api-calls' },
          },
        ],
      },
      devOptions: {
        enabled: true, // Enable PWA in dev mode so you can test it
      },
    }),
  ],
  base: './',
})

