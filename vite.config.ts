import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // The backend (../IssueTracker) in development. One origin for the browser, so its refresh cookie works.
  server: {
    proxy: { '/api': { target: 'http://localhost:8080', ws: true } },
  },
})
