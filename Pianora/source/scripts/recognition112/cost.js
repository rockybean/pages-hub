// Same process lifetime and clip order, elapsed time, resident memory and over-budget hops.
import fs from 'node:fs'
const { Detector } = await import(process.env.BASE || '../../dsp.js')
const dir = process.argv[2],
  rows = JSON.parse(fs.readFileSync(dir + '/cases.json')).filter(
    (r) => r.compare,
  )
const out = [],
  start = process.memoryUsage().rss
for (const r of rows) {
  const b = fs.readFileSync(dir + '/' + r.id + '.raw')
  const x = new Float32Array(b.buffer, b.byteOffset, b.length / 4)
  const t0 = performance.now(),
    hits = []
  const d = new Detector(44100)
  let late = 0,
    blocks = 0
  for (let j = 512; j <= x.length; j += 512) {
    const t = performance.now(),
      frame = d.feed(x.subarray(j - 512, j), j / 44100)
    if (performance.now() - t > 512000 / 44100) late++
    blocks++
    for (const e of frame?.events || [])
      if (!e.off)
        hits.push([
          e.m,
          Math.round(e.t * 1000),
          e.confidence,
          Math.round(j / 44.1),
          e.state,
        ])
  }
  out.push({
    id: r.id,
    hits,
    ms: performance.now() - t0,
    late,
    blocks,
    rss: process.memoryUsage().rss,
    start,
  })
}
fs.writeFileSync(process.argv[3], JSON.stringify(out))
