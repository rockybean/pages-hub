// Reproducible, synthetic perturbations. Keep these separate from the MS-SNSD tests.
import fs from 'node:fs'
import { RoomNoise } from '../engine/roomNoise.js'
import { Detector } from '../dsp.js'
const { Detector: Older } = await import(process.env.BASE)
const rate = 44100,
  folder = process.argv[2]
const all = JSON.parse(fs.readFileSync(folder + '/cases.json'))
const cases = all.filter(
  (x) =>
    x.v === '8' &&
    x.kind === 'single' &&
    x.rate === rate &&
    !x.noise &&
    x.keys[0] % 4 === 0,
)
const out = []
for (const tag of ['fan', 'rumble', 'page', 'echo', 'action']) {
  let seed = 5914,
    prev = 0
  const noise = Float32Array.from({ length: rate * 4 }, (_, i) => {
    const t = i / rate,
      a = 2 * Math.PI * t,
      r = (seed = (seed * 16807) % 2147483647) / 1073741824 - 1
    prev = 0.9 * prev + 0.1 * r
    if (tag === 'fan')
      return (
        0.008 * prev + 0.002 * Math.sin(130 * a) * (1 + 0.18 * Math.sin(3 * a))
      )
    if (tag === 'rumble')
      return 0.004 * Math.sin(50 * a) + 0.001 * Math.sin(100 * a) + 0.0002 * r
    return 0.0003 * r
  })
  const survey = new RoomNoise(rate)
  survey.push(noise)
  const room = survey.analyze()
  if (room.state !== 'complete') throw Error(room.reason)
  for (const r of cases) {
    const b = fs.readFileSync(folder + '/' + r.id + '.raw')
    const x = new Float32Array(b.buffer, b.byteOffset, b.length / 4)
    const gain = 0.034 / Math.sqrt(x.reduce((a, v) => a + v * v, 0) / x.length)
    const signal = x.map((v, i) => {
      const t = i / rate,
        a = 2 * Math.PI * t
      const f = noise[rate * 3 + i] ?? noise[i]
      const interference =
        tag === 'page'
          ? Math.exp(-((t - 0.135) ** 2) / 0.003) * f * 42
          : tag === 'action' && t >= 0.145
            ? 0.045 *
              Math.exp(-160 * (t - 0.145)) *
              (Math.sin(950 * a) + Math.sin(1800 * a))
            : 0
      const echo =
        tag === 'echo'
          ? 0.34 * (x[i - 1610] || 0) + 0.18 * (x[i - 3400] || 0)
          : 0
      return (v + echo) * gain + f + interference
    })
    function play(C) {
      const d = new C(rate, 440, 3.1)
      d.room = room
      d.noise = room.noise
      const hits = []
      for (let j = 512; j <= signal.length; j += 512) {
        const z = d.feed(signal.subarray(j - 512, j), j / rate)
        for (const e of z?.events || [])
          if (!e.off) hits.push([e.m, e.t, e.state])
      }
      return hits
    }
    out.push({
      tag,
      id: r.id,
      m: r.keys[0],
      t: r.times[0] / 1000,
      old: play(Older),
      next: play(Detector),
    })
  }
}
console.log(out.length)
fs.writeFileSync('validation/v110/house.json', JSON.stringify(out))
