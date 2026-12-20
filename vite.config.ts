import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    // Studio has its own server. Without this, its rebuilds reload the shop page and empty a half-filled checkout.
    watch: { ignored: ['**/studio/**'] },
    proxy: {
      '/api': 'http://localhost:3001',
    },
  },
})
