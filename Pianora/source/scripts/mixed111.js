// Deterministic time-labelled overlapping single-key recordings. No score input to either detector.
import fs from 'node:fs'
const { Detector } = await import(process.env.BASE || '../dsp.js')
const dir = process.argv[2],
  cases = JSON.parse(fs.readFileSync(dir + '/cases.json'))
const out = [],
  bank = {}
function sample(m) {
  if (!bank[m]) {
    const row = cases.find(
      (x) =>
        x.kind === 'single' &&
        x.v === '8' &&
        x.rate === 44100 &&
        x.keys[0] === m,
    )
    const b = fs.readFileSync(dir + '/' + row.id + '.raw')
    bank[m] = new Float32Array(b.buffer, b.byteOffset, b.length / 4)
  }
  return bank[m]
}
for (const ms of [250, 167, 125, 100, 83]) {
  for (const mode of ['alternating', 'hands', 'mixed', 'air']) {
    for (const root of [40, 48, 54, 60, 65, 71, 77]) {
      const x = new Float32Array(Math.ceil((800 + ms * 8) * 44.1)),
        ref = []
      for (let i = 0; i < 8; i++) {
        const time = 200 + i * ms
        const notes =
          mode === 'alternating'
            ? [root + (i % 2)]
            : mode === 'hands'
              ? [root - 12 + (i % 3), root + [7, 9, 11, 12][i % 4]]
              : mode === 'mixed' && i % 2 === 0
                ? [root, root + 4, root + 7]
                : [root + [0, 2, 4, 5, 7, 5, 4, 2][i]]
        for (const m of notes) {
          ref.push([m, time])
          const s = sample(m)
          const len = Math.min(
            Math.round((mode === 'pedal' ? 520 : ms * 1.22) * 44.1),
            s.length - 6615,
          )
          for (let j = -882; j < len; j++)
            x[Math.round(time * 44.1) + j] +=
              s[6615 + j] * Math.min(1, (len - j) / 700) * 0.33
        }
      }
      if (mode === 'air') {
        const { execFileSync } = await import('node:child_process')
        if (!bank.air) {
          const b = execFileSync(
            'ffmpeg',
            [
              '-loglevel',
              'error',
              '-i',
              process.argv[4],
              '-ar',
              '44100',
              '-ac',
              '1',
              '-f',
              'f32le',
              '-',
            ],
            { maxBuffer: 2e7 },
          )
          bank.air = new Float32Array(b.buffer, b.byteOffset, b.length / 4)
        }
        const bed = bank.air.subarray(root * 5000, root * 5000 + x.length)
        const energy = (y) => y.reduce((a, v) => a + v * v, 0)
        const gain = Math.sqrt(energy(x) / energy(bed) / 1000)
        for (let k = 0; k < x.length; k++) x[k] += bed[k] * gain
      }
      const d = new Detector(44100),
        hits = [],
        unknown = []
      for (let j = 512; j <= x.length; j += 512)
        for (const e of d.feed(x.subarray(j - 512, j), j / 44100)?.events || [])
          if (!e.off)
            (e.state === 'confirmed' ? hits : unknown).push([
              e.m,
              Math.round(e.t * 1000),
            ])
      let left = hits.slice(),
        tp = 0
      for (const [m, t] of ref) {
        let n = left.findIndex(
          ([a, b]) => a === m && Math.abs(b - t) <= Math.min(55, ms * 0.48),
        )
        if (n !== -1) {
          tp++
          left.splice(n, 1)
        }
      }
      out.push({ ms, mode, root, ref, hits, unknown, tp })
    }
  }
}
fs.writeFileSync(process.argv[3], JSON.stringify(out))
for (const field of ['ms', 'mode'])
  for (const v of new Set(out.map((x) => x[field]))) {
    const rows = out.filter((x) => x[field] === v)
    const total = (f) => rows.reduce((a, x) => a + f(x), 0),
      tp = total((x) => x.tp),
      n = total((x) => x.ref.length),
      d = total((x) => x.hits.length)
    console.log(v, tp, n, d, ((200 * tp) / (n + d)).toFixed(2))
  }
