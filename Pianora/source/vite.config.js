import { defineConfig } from 'vite'
export default defineConfig({
  base: './',
  optimizeDeps: { include: ['fft.js', '@tonejs/midi', 'dompurify'] },
  worker: { format: 'es' },
})
