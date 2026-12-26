import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  // The licences of every package bundled into the shop, which most of them require to travel with the code.
  // Served at /third-party-licenses.md and linked from the footer.
  build: { license: { fileName: 'third-party-licenses.md' } },
  server: {
    // Studio has its own server. Without this, its rebuilds reload the shop page and empty a half-filled checkout.
    watch: { ignored: ['**/studio/**'] },
    proxy: {
      '/api': 'http://localhost:3001',
    },
  },
})
