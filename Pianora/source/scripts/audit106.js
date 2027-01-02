import { Detector } from '../dsp.js'
import fs from 'node:fs'
const dir = process.argv[2] || '/tmp/v105/corpus'
const results = []
for (const r of JSON.parse(fs.readFileSync(dir + '/cases.json'))) {
  const b = fs.readFileSync(dir + '/' + r.id + '.raw'),
    x = new Float32Array(b.buffer, b.byteOffset, b.length / 4),
    rate = r.rate || 44100,
    d = new Detector(rate)
  const rec = { id: r.id, actual: r.keys, attacks: [], events: [] }
  for (let i = 0; i <= x.length - 512; i += 512) {
    const t = (i + 512) / rate,
      o = d.feed(x.subarray(i, i + 512), t)
    if (o?.audit) rec.attacks.push(o.audit)
    for (const e of o?.events || [])
      if (!e.off) rec.events.push([e.m, e.state, e.confidence, t, e.t])
  }
  results.push(rec)
}
fs.writeFileSync(process.argv[3], JSON.stringify(results))
