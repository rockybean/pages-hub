// Inject real, aligned single-key recordings before the detector, with no score.
import fs from 'node:fs'
const { Detector } = await import(process.env.BASE || '../../dsp.js')
const dir = process.argv[2] || '/tmp/cand/pcm'
const rate = 44100,
  cases = JSON.parse(fs.readFileSync(dir + '/cases.json'))
const sample = (m) =>
  new Float32Array(
    fs.readFileSync(
      dir +
        '/' +
        cases.find((x) => x.v === '8' && x.kind === 'single' && x.keys[0] === m)
          .id +
        '.raw',
    ).buffer,
  )
const rows = []
for (const [label, low, high, offset, repeat, hold] of [
  ['lower', 1, 0],
  ['upper', 0, 1],
  ['pair', 1, 1],
  ['weak upper', 1, 0.3],
  ['weak lower', 0.3, 1],
  ['spread', 1, 1, 34],
  ['reverse', 1, 1, -29],
  ['twice', 1, 1, 0, 185, 1],
  ['fast', 1, 1, 0, 83],
  ['sustain', 1, 1, 0, 125, 1],
]) {
  const d = new Detector(rate),
    ref = [],
    hits = [],
    audit = [],
    x = new Float32Array(rate * 2)
  for (let i = 0; i < (repeat ? 8 : 1); i++)
    for (const [m, g] of [
      [66, low],
      [78, high],
    ])
      if (g) {
        const t = 200 + (repeat || 0) * i + (m === 78 ? offset || 0 : 0),
          a = sample(m),
          pos = Math.round((t - 150) * 44.1)
        ref.push([m, t])
        const stop = Math.floor(
          44.1 * (150 + (hold ? 590 : repeat ? repeat * 1.18 : 490)),
        )
        for (let j = 5600; j < stop; j++)
          x[pos + j] += a[j] * g * 0.4 * Math.min(1, (stop - j) / 512)
      }
  for (let j = 512; j <= x.length; j += 512) {
    const f = d.feed(x.subarray(j - 512, j), j / rate)
    if (f?.audit) audit.push(f.audit)
    for (const e of f?.events || [])
      if (!e.off) hits.push([e.m, Math.round(e.t * 1000), e.state])
  }
  rows.push({ label, ref, hits, audit })
  console.log(
    label,
    ref.length,
    hits
      .map(([m, t, state]) => m + (state === 'confirmed' ? '' : '?') + '@' + t)
      .join(' '),
  )
}
fs.writeFileSync(process.argv[3], JSON.stringify(rows))
