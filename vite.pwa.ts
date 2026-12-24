import { VitePWA } from 'vite-plugin-pwa'

/**
 * Makes an app installable and usable offline: a web manifest and a service worker that
 * caches every built file. Each app has its own (they're built into separate folders and
 * served with relative URLs). When a new version is downloaded, the app offers to reload
 * into it (`offerUpdate` in ui-kit, registered in each app's main.ts).
 */
export function pwa(app: { name: string; shortName: string; description: string }) {
  return VitePWA({
    registerType: 'prompt',
    // Registered by each app (main.ts), to offer the reload.
    injectRegister: false,
    manifest: {
      name: app.name,
      short_name: app.shortName,
      description: app.description,
      start_url: './',
      scope: './',
      display: 'standalone',
      background_color: '#1b1a17',
      theme_color: '#1b1a17',
      icons: [{ src: 'favicon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' }],
    },
    workbox: {
      globPatterns: ['**/*.{js,css,html,svg,png,webp,woff,woff2,json,ttf}'],
      // Apps bundle every pack (its text and its YAML read ahead), Map PixiJS and PDF
      // export too: bigger than the default 2 MB (and growing with the packs: Map passed 16 MB
      // with the personal packs in 2026-12).
      maximumFileSizeToCacheInBytes: 32 * 1024 * 1024,
      cleanupOutdatedCaches: true,
    },
  })
}
