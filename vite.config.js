import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  // User site repository: https://mihirhbhatt.github.io/
  base: '/',
  // Dev server only: allow preview proxies (e.g. Arena's *.e2b.app) alongside localhost.
  server: { allowedHosts: ['.e2b.app'] },
})
