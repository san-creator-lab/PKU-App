import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { fileURLToPath } from 'node:url'

const base = process.env.VITE_BASE_PATH || '/'

// https://vite.dev/config/
export default defineConfig(({ command, mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_')
  const leakedVoiceKey =
    (process.env.VITE_ELEVENLABS_API_KEY ?? '').trim() ||
    (env.VITE_ELEVENLABS_API_KEY ?? '').trim()

  if (command === 'build' && leakedVoiceKey) {
    throw new Error(
      '[Hero Fuel Security Guard] VITE_ELEVENLABS_API_KEY must NEVER be set in client builds. ' +
        'Store ELEVENLABS_API_KEY (without VITE_ prefix) only in Supabase Edge Function secrets ' +
        'or local offline audio scripts.',
    )
  }

  return {
    base,
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'Hero Fuel',
        short_name: 'Hero Fuel',
        description:
          'Jouw dagelijkse heldenmissie: houd je brandstof op peil en power je held op!',
        lang: 'nl',
        display: 'standalone',
        orientation: 'any',
        start_url: base,
        scope: base,
        theme_color: '#FFF8DC',
        background_color: '#FFF8DC',
        categories: ['health', 'kids', 'lifestyle'],
        icons: [
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          {
            src: 'pwa-maskable-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}', 'assets/game/ch1/**/*.{webp,png}', 'assets/flight/key-wide.webp'],
        // OCR assets are multi-MB: cached at runtime on first scan instead.
        // Non-Latin font subsets are never used by the NL/EN UI.
        globIgnores: [
          'tesseract/**',
          'tessdata/**',
          'assets/game/ch[2-6]/**',
          '**/*{cyrillic,vietnamese,hebrew,greek}*',
        ],
        navigateFallback: 'index.html',
        cleanupOutdatedCaches: true,
        // Tesseract wasm + language data are fetched lazily and cached on
        // first use so the install stays small but the scanner works offline
        // afterwards.
        runtimeCaching: [
          {
            urlPattern: /\/(tesseract|tessdata)\/.*/,
            handler: 'CacheFirst',
            options: {
              cacheName: 'ocr-assets',
              expiration: { maxEntries: 12 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          {
            // comic pictures of Bliksemvlucht: cached once the child finds them
            urlPattern: /\/assets\/flight\/.*\.webp$/,
            handler: 'CacheFirst',
            options: {
              cacheName: 'flight-art',
              expiration: { maxEntries: 40 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          {
            urlPattern: /\/audio\/voice\/.*\.mp3$/,
            handler: 'CacheFirst',
            options: {
              cacheName: 'hero-voice-clips',
              expiration: { maxEntries: 90 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
        ],
      },
      devOptions: { enabled: false },
    }),
  ],
  build: {
    chunkSizeWarningLimit: 1200,
    rollupOptions: {
      output: {
        // long-term-cacheable vendor chunks; keeps route chunks small for
        // fast first paint on older phones
        manualChunks: {
          'vendor-react': ['react', 'react-dom', 'react-router-dom'],
          'vendor-motion': ['framer-motion'],
          'vendor-supabase': ['@supabase/supabase-js'],
          'vendor-phaser': ['phaser'],
          'vendor-three': ['three'],
        },
      },
    },
  },
  }
})
