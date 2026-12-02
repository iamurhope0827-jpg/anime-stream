import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // GitHub Pages serves the site from /anime-stream/; the deploy workflow sets BASE_PATH.
  base: process.env.BASE_PATH || '/',
  // Listen on IPv4 and the LAN too, not only ::1, so 127.0.0.1 and phones can reach it.
  server: { host: true, port: 5190 },
})
