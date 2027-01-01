import { Detector as Old } from '../validation/base020/dsp.js'
import { Detector as New } from '../dsp.js'
import fs from 'node:fs'
const dir = process.argv[2] || '/tmp/cand/pcm',
  rows = JSON.parse(fs.readFileSync(dir + '/cases.json'))
const save = 'validation/v101/'
for (const [n, D] of Object.entries({ old: Old, new: New, light: New })) {
  if (process.env.ONLY && process.env.ONLY !== n) continue
  const out = []
  for (const r of rows) {
    const b = fs.readFileSync(dir + '/' + r.id + '.raw'),
      x = new Float32Array(b.buffer, b.byteOffset, b.length / 4),
      hits = [],
      rate = r.rate || 44100,
      d = new D(rate),
      t0 = performance.now()
    d.light = n === 'light'
    let max = 0
    for (let i = 0; i <= x.length - 512; i += 512) {
      const t = (i + 512) / rate,
        start = performance.now(),
        res = d.feed(x.subarray(i, i + 512), t)
      max = Math.max(max, performance.now() - start)
      for (const e of res?.events || [])
        if (!e.off)
          hits.push([
            e.m,
            Math.round(e.t * 1000),
            +e.confidence.toFixed(4),
            Math.round(t * 1000),
            e.state,
          ])
    }
    out.push({
      id: r.id,
      hits,
      ms: +(performance.now() - t0).toFixed(3),
      max: +max.toFixed(3),
    })
  }
  fs.writeFileSync(save + n + '.json', JSON.stringify(out))
}
fs.copyFileSync(dir + '/cases.json', save + 'cases.json')
