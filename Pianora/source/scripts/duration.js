import fs from 'node:fs'
import { Detector } from '../dsp.js'
import { Detector as Old } from '../validation/base020/dsp.js'
import { Monitor } from '../engine/monitor.js'
const dir = process.argv[2] || '/tmp/cand/pcm'
const cases = JSON.parse(fs.readFileSync(dir + '/cases.json'))
const wav = Buffer.concat(
  cases
    .filter((r) => r.compare)
    .map((r) => fs.readFileSync(dir + '/' + r.id + '.raw')),
)
const pcm = new Float32Array(
  wav.buffer,
  wav.byteOffset,
  Math.floor(wav.length / 2048) * 512,
)
const rate = 44100,
  count = Math.floor((30 * 60 * rate) / 512)
for (const [label, D] of [
  ['old', Old],
  ['new', Detector],
]) {
  const start = performance.now(),
    detector = new D(rate),
    monitor = new Monitor(rate),
    points = []
  let notes = 0
  for (let i = 0; i < count; i++) {
    const j = (i * 512) % pcm.length,
      t = ((i + 1) * 512) / rate
    monitor.check(t, 512)
    const result = detector.feed(pcm.subarray(j, j + 512), t)
    notes += result?.events.filter((e) => !e.off).length || 0
    if (i % Math.floor(count / 6) === 0 || i === count - 1) {
      global.gc()
      const { heapUsed, arrayBuffers, rss } = process.memoryUsage()
      points.push({
        seconds: Math.round(t),
        heapUsed,
        arrayBuffers,
        rss,
        events: notes,
      })
    }
  }
  fs.writeFileSync(
    'validation/v101/long-' + label + '.json',
    JSON.stringify({
      points,
      elapsed: performance.now() - start,
      blocks: count,
      gaps: monitor.overruns,
    }),
  )
}
