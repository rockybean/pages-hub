// Only raw audio and the clock reach the detector. Match later, in a separate process.
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import { Monitor } from '../../engine/monitor.js'
import { EventStream } from '../../engine/eventStream.js'
const { Detector } = await import(process.env.BASE || '../../dsp.js')
const [dir, label, ...list] = process.argv.slice(2)
for (const name of list) {
  const b = fs.readFileSync(dir + '/' + name + '.raw')
  const sha = createHash('sha256').update(b).digest('hex')
  const x = new Float32Array(b.buffer, b.byteOffset, b.byteLength / 4)
  const rate = 44100,
    mon = new Monitor(rate),
    d = new Detector(rate),
    stream = new EventStream(),
    hits = []
  let max = 0,
    late = 0
  const tic = performance.now()
  for (let i = 0; i < x.length; i += 512) {
    const a = x.subarray(i, i + 512)
    const t = (i + 512) / rate
    mon.check(t, 512)
    const e = performance.now()
    const res = d.feed(
      a.length === 512
        ? a
        : Float32Array.from({ length: 512 }, (_, j) => a[j] || 0),
      t,
    )
    const ms = performance.now() - e
    max = Math.max(ms, max)
    if (ms > 512000 / rate) late++
    if (res)
      for (const h of stream.deliver(res, 440))
        if (!h.off)
          hits.push([
            h.m,
            +(1000 * h.t).toFixed(3),
            +(t * 1000).toFixed(3),
            h.state === 'confirmed' ? 1 : 0,
            h.evidence,
            +h.confidence.toFixed(3),
          ])
    if (process.env.CUT && t > +process.env.CUT) break
  }
  const elapsed = performance.now() - tic
  fs.writeFileSync(
    dir + '/' + label + '-' + name + '.json',
    JSON.stringify({
      sha,
      hits,
      elapsed,
      late,
      max,
      lost: mon.lost,
      seconds: x.length / rate,
      rss: process.memoryUsage().rss,
    }),
  )
  console.log(label, name, hits.length, elapsed.toFixed(1), new Date())
}
