import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwind from '@tailwindcss/vite'
import { serviceWorker } from './tools/vite-service-worker'

export default defineConfig({
  base: './',
  plugins: [react(), tailwind(), serviceWorker()],
  build: { rollupOptions: { output: { manualChunks: { phaser: ['phaser'] } } } }
})
