// The same PCM buffers go through both streaming detectors. No score hints.
import { Detector as Before } from '../validation/legacy/dsp.js'
import { Detector as After } from '../validation/base020/dsp.js'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
const source = process.env.IOWA
const rates = process.env.RATE ? [+process.env.RATE] : [44100, 48000]
const results = []
const v = Number(process.env.V || 4)
for (const rate of rates) {
  const samples = new Map()
  function sample(m) {
    if (samples.has(m)) return samples.get(m)
    if (source) {
      const file = source + '/' + process.env.DYNAMIC + '-' + m + '.pcm'
      if (!fs.existsSync(file)) {
        if (process.env.DYNAMIC === 'ff') throw Error(file)
        return null
      }
      const b = fs.readFileSync(file)
      const x = new Float32Array(b.buffer, b.byteOffset, b.length / 4)
      if (rate !== 44100) throw Error('Iowa reference rate is 44100 Hz')
      samples.set(m, x)
      return x
    }
    let k = Math.round(m / 3) * 3
    const file =
      ['C', 'Ds', 'Fs', 'A'][(k % 12) / 3] + (Math.floor(k / 12) - 1) + 'v' + v
    const path =
      process.env.CACHE && process.env.CACHE + '/' + file + '.' + rate
    const b =
      path && fs.existsSync(path)
        ? fs.readFileSync(path)
        : execFileSync('ffmpeg', [
            '-v',
            'error',
            '-threads',
            '1',
            '-i',
            'public/audio/' + file + '.mp3',
            '-t',
            '2',
            '-ar',
            rate,
            '-ac',
            '1',
            '-f',
            'f32le',
            '-',
          ])
    const x = new Float32Array(b.buffer, b.byteOffset, b.length / 4)
    const speed = 2 ** ((m - k) / 12)
    const y =
      m === k
        ? x
        : Float32Array.from(
            { length: Math.floor((x.length - 1) / speed) },
            (_, i) => {
              const j = i * speed,
                a = Math.floor(j)
              return x[a] + (j - a) * (x[a + 1] - x[a])
            },
          )
    samples.set(m, y)
    return y
  }
  function test(kind, notes, gap = 0, tail = 2, volume = 1) {
    if (notes.some((m) => !sample(m))) return
    const times = notes.map((_, i) => i * gap)
    const audio = new Float32Array(
      512 * Math.ceil(((0.75 + (times.at(-1) ?? 0)) * rate) / 512),
    )
    notes.forEach((m, i) => {
      const x = sample(m),
        offset = Math.round(times[i] * rate)
      for (
        let j = 0;
        j < x.length && j + offset < audio.length && j < rate * tail;
        j++
      ) {
        const release = Math.min(1, (tail * rate - j) / 256)
        audio[offset + j] +=
          (x[j] * release * (i === notes.length - 1 ? volume : 1)) /
          notes.length
      }
    })
    if (kind === 'noise') {
      // Deterministic mechanical hum and non-tonal test noise only.
      let seed = 53101
      for (let j = 0; j < audio.length; j++) {
        seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
        audio[j] =
          0.00009 * Math.sin((2 * Math.PI * j * 50) / rate) +
          0.0002 * (seed / 2 ** 31 - 1)
      }
    }
    const start = audio.findIndex((a) => Math.abs(a) > 0.001)
    const reference = ((Math.floor(start / 512) + 1) * 512) / rate
    function run(C) {
      const d = new C(rate),
        hits = []
      for (let i = 0; i < audio.length; i += 512) {
        const t = (i + 512) / rate
        const r = d.feed(audio.subarray(i, i + 512), t)
        for (const e of r?.events || [])
          if (!e.off)
            hits.push([
              e.m,
              Math.round((e.t - reference) * 1000),
              Math.round((t - reference) * 1000),
              e.confidence,
            ])
      }
      const remain = hits.filter((h) => h[3] >= 0.6)
      let missing = 0,
        offsets = [],
        latency = []
      notes.forEach((m, i) => {
        let k = remain.findIndex(
          (h) =>
            h[0] === m &&
            (!gap ||
              kind === 'spread' ||
              Math.abs(h[1] - times[i] * 1000) < Math.min(85, gap * 480)),
        )
        if (k < 0) missing++
        else {
          const [, on, at] = remain.splice(k, 1)[0]
          offsets.push(Math.round(on - times[i] * 1000))
          latency.push(Math.round(at - times[i] * 1000))
        }
      })
      return {
        exact: !missing && !remain.length,
        missing,
        extra: remain.length,
        hits,
        offsets,
        latency,
      }
    }
    const row = {
      rate,
      kind: source && kind === 'shift' ? 'single' : kind,
      notes,
      gap,
      tail,
      volume,
      before: process.env.FAST ? null : run(Before),
      after: run(After),
    }
    results.push(row)
    if (process.env.DEBUG && !row.after.exact)
      console.log(
        kind,
        notes.join(','),
        gap,
        row.after.hits
          .map((h) => h[0] + '@' + h[1] + '(' + h[3] + ')')
          .join(' '),
      )
  }
  for (let m = 21; m <= 108; m += 3) test('single', [m])
  for (const keys of [
    [48, 60],
    [60, 63],
    [57, 60, 63],
    [48, 54, 57, 60],
    [60, 66, 69],
    [45, 54, 60],
    [51, 57, 63, 69],
  ])
    test('multi', keys)
  test('silence', [])
  test('noise', [])
  for (let m = 21; m <= 108; m++) if (m % 3) test('shift', [m])
  for (let m = 33; m <= 78; m += 3) test('octave', [m, m + 12])
  for (let m = 45; m <= 69; m += 3) {
    test('spread', [m, m + 4, m + 7], 0.016)
    test('triad', [m, m + 4, m + 7])
    test('triad', [m, m + 3, m + 7])
    test('weak', [m, m + 4, m + 7], 0, 2, 0.5)
    test('four', [m - 12, m, m + 4, m + 7])
  }
  for (const m of [36, 48, 57, 60, 69, 72, 84]) {
    for (const gap of [0.125, 0.17, 0.22])
      test('repeat', [m, m, m, m], gap, gap * 0.87)
    test('overlap', [m, m, m], 0.2)
    test('sustain', [m, m + 7, m + 12, m + 4], 0.28)
    test('sustain', [m, m + 4, m + 7], 0.18)
  }
  for (const kind of new Set(results.map((r) => r.kind))) {
    const subset = results.filter((r) => r.rate === rate && r.kind === kind)
    console.log(
      rate,
      kind,
      ...['before', 'after'].map(
        (k) => subset.filter((r) => r[k]?.exact).length,
      ),
      '/',
      subset.length,
    )
  }
}
if (process.env.OUTPUT)
  fs.writeFileSync(process.env.OUTPUT, JSON.stringify(results))
