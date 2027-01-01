import { defineConfig } from 'vite'
export default defineConfig({
  optimizeDeps: { include: ['fft.js', '@tonejs/midi', 'dompurify'] },
  worker: { format: 'es' },
})
