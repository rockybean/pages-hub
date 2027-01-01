import { defineConfig } from 'vite'
export default defineConfig({
  base: './',
  // GitHub Pages skips assets whose names begin with an underscore.
  build: {
    rolldownOptions: {
      output: { chunkFileNames: 'assets/piano-[name]-[hash].js' },
    },
  },
  optimizeDeps: { include: ['fft.js', '@tonejs/midi', 'dompurify'] },
  worker: { format: 'es' },
})
