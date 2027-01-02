import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
const read = (name) => JSON.parse(readFileSync(new URL(name, import.meta.url)))
const sha =
  process.env.GITHUB_SHA ||
  (() => {
    try {
      return execFileSync('git', ['rev-parse', 'HEAD'], {
        encoding: 'utf8',
      }).trim()
    } catch {
      return 'source-archive'
    }
  })()
const info = {
  ...read('./release.json'),
  version: read('./package.json').version,
  build: sha,
  builtAt: new Date().toISOString(),
}
const source = JSON.stringify(info)
const manifest = {
  name: 'pianora-version',
  generateBundle() {
    this.emitFile({ type: 'asset', fileName: 'version.json', source })
  },
  configureServer(server) {
    server.middlewares.use('/version.json', (_, res) => {
      res.setHeader('Content-Type', 'application/json')
      res.end(source)
    })
  },
}
import { defineConfig } from 'vite'
export default defineConfig({
  base: './',
  define: { __PIANORA__: source },
  plugins: [manifest],
  // GitHub Pages skips assets whose names begin with an underscore.
  build: {
    rolldownOptions: {
      output: { chunkFileNames: 'assets/piano-[name]-[hash].js' },
    },
  },
  optimizeDeps: { include: ['fft.js', '@tonejs/midi', 'dompurify'] },
  worker: { format: 'es' },
})
