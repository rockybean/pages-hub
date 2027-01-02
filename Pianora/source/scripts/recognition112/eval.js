import fs from 'node:fs'
import { createHash } from 'node:crypto'
import { Monitor } from '../../engine/monitor.js'
import { EventStream } from '../../engine/eventStream.js'
import { classify } from '../../match.js'
const { Detector } = await import(process.env.BASE || '../../dsp.js')
const dir = process.argv[2],
  rows = JSON.parse(fs.readFileSync(dir + '/ref.json')),
  out = []
for (const [i, r] of rows.entries()) {
  const b = fs.readFileSync(dir + '/' + i + '.raw')
  if (createHash('sha256').update(b).digest('hex') !== r.sha)
    throw Error('invalid input')
  const x = new Float32Array(b.buffer, b.byteOffset, b.length / 4),
    d = new Detector(r.rate),
    mon = new Monitor(r.rate),
    stream = new EventStream(),
    found = []
  let max = 0,
    count = 0,
    start = performance.now()
  for (let j = 512; j <= x.length; j += 512) {
    const t = j / r.rate
    mon.check(t, 512)
    const begin = performance.now(),
      frame = d.feed(x.subarray(j - 512, j), t)
    max = Math.max(max, performance.now() - begin)
    if (frame)
      for (const e of stream.deliver(frame, 440))
        if (!e.off) {
          if (e.state === 'confirmed')
            found.push({ m: e.m, t: e.t, detected: t, state: e.state })
          else count++
        }
  }
  const cpu = performance.now() - start
  const width = Math.min(55, 480 / (parseInt(r.kind) || 1))
  const left = [...found],
    latency = [],
    miss = []
  for (const [m, t] of r.ref) {
    const at = left.findIndex(
      (e) => e.m === m && Math.abs(e.t * 1000 - t) <= width,
    )
    if (at < 0) miss.push([m, t])
    else latency.push(+(left.splice(at, 1)[0].detected * 1000 - t).toFixed(2))
  }
  let result
  if (['single', 'octave'].includes(r.kind) || r.kind.startsWith('chord')) {
    const keys = r.ref.map(([m]) => m)
    const wrong = keys.slice()
    wrong[0] = [1, -1, 12, -12, 2, -2, 3, -3, 4, -4]
      .map((dx) => wrong[0] + dx)
      .find((k) => k >= 21 && k <= 108 && !keys.includes(k))
    const judge = (keys) => classify({ keys }, found, 145)
    result = [judge(keys), judge(wrong)]
  }
  const rivals = [...left]
  let oct = 0
  for (const [m, t] of miss) {
    const a = rivals.findIndex(
      (e) => Math.abs(e.m - m) === 12 && Math.abs(e.t * 1000 - t) <= width,
    )
    if (a >= 0) {
      oct++
      rivals.splice(a, 1)
    }
  }
  out.push({
    sha: r.sha,
    kind: r.kind,
    rate: r.rate,
    v: r.v,
    n: r.ref.length,
    tp: latency.length,
    fp: left.length,
    miss: miss.length,
    oct,
    unknown: count,
    repeated: miss.filter(([m, t]) => r.ref.some(([k, q]) => k === m && q < t))
      .length,
    latency,
    lost: mon.lost,
    ms: +cpu.toFixed(2),
    worst: +max.toFixed(2),
    rss: process.memoryUsage().rss,
    result,
  })
  if (i % 100 === 0) console.log(i, new Date())
}
fs.writeFileSync(process.argv[3], JSON.stringify(out))
