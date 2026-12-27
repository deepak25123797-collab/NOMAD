import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// The shop's own address, for the link preview tags in index.html. Render gives its address while building; a bought
// domain is the first one in APP_ORIGIN. On this computer it stays empty, so the tags point at the same site.
const siteUrl = (process.env.APP_ORIGIN?.split(',')[0] || process.env.RENDER_EXTERNAL_URL || '').trim().replace(/\/+$/, '')

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), { name: 'site-url', transformIndexHtml: (html) => html.replaceAll('%SITE_URL%', siteUrl) }],
  // The licences of every package bundled into the shop, which most of them require to travel with the code.
  // Served at /third-party-licenses.md and linked from the footer.
  build: {
    license: { fileName: 'third-party-licenses.md' },
    // Fonts always as their own files: the shop's content policy (server/index.ts) only allows fonts from itself.
    assetsInlineLimit: (file) => (/\.woff2?$/.test(file) ? false : undefined),
  },
  server: {
    // Studio has its own server. Without this, its rebuilds reload the shop page and empty a half-filled checkout.
    watch: { ignored: ['**/studio/**'] },
    proxy: {
      '/api': 'http://localhost:3001',
    },
  },
})
