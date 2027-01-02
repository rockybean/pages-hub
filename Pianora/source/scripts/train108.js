import { signature } from '../engine/rivals.js'
// Deterministic mixtures of the two permitted development layers only.
// No score, performance history or benchmark label enters the detector.
import fs from 'node:fs'

import { Spectrum } from '../engine/spectrum.js'
const rate = 44100,
  n = Math.round(rate * 0.105),
  spec = new Spectrum(n, rate)
let seed = 50772
const rnd = () =>
  ((seed = Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32
const take = (x) => x[Math.floor(rnd() * x.length)]
const rows = JSON.parse(fs.readFileSync(process.argv[2] + '/cases.json'))
const banks = {}
for (const v of ['8', 'mf']) {
  const map = new Map()
  for (const r of rows.filter((r) => r.kind === 'single' && r.v === v)) {
    const b = fs.readFileSync(process.argv[2] + '/' + r.id + '.raw')
    map.set(r.keys[0], new Float32Array(b.buffer, b.byteOffset, b.length / 4))
  }
  banks[v] = map
}
const short = new Spectrum(Math.round(rate * 0.054), rate)
const chunk = new Float32Array(n)
for (let id = 0; id < 36000; id++) {
  const map = banks[take(['8', 'mf'])]
  const k = take([...map.keys()])
  const keys = new Set([k])
  const size = take([1, 2, 2, 3, 3, 4, 4, 5, 6, 7, 8])
  if (size > 1 && rnd() < 0.5) {
    const intervals = take([
      [0, 4, 7, 11, 14, 17, 21, 24],
      [0, 3, 7, 10, 14, 15, 19, 24],
      [0, 5, 7, 12, 16, 19, 24, 28],
      [0, 12, 7, 16, 24, 31, 36, 43],
    ])
    const pivot = take(intervals.slice(0, size))
    for (const d of intervals.slice(0, size))
      if (map.has(k + d - pivot)) keys.add(k + d - pivot)
  }
  while (keys.size < size) {
    const m =
      k +
      take([
        1,
        2,
        3,
        4,
        5,
        7,
        9,
        10,
        12,
        -12,
        -24,
        19,
        -7,
        -3,
        Math.floor(40 * rnd()) - 20,
      ])
    if (map.has(m)) keys.add(m)
    else keys.add(take([...map.keys()]))
  }
  chunk.fill(0)
  const end = 0.108 + rnd() * 0.034
  for (const m of keys) {
    const x = map.get(m),
      gain = 0.35 + rnd() * 0.84,
      speed = 2 ** ((rnd() - 0.5) * 0.021)
    const offset = rate * (0.15 + end - rnd() * 0.025) - n
    for (let j = 0; j < n; j++) {
      const t = offset + j * speed,
        i = Math.floor(t)
      chunk[j] += gain * (x[i] + (t - i) * (x[i + 1] - x[i]))
    }
  }
  const peaks = spec.peaks(chunk)
  for (const p of peaks) p.v *= 0.74 + 0.52 * rnd()
  const vec = signature(peaks, short.peaks(chunk.subarray(0, short.n)))
  const candidates = new Set(
    [...keys].flatMap((m) => [
      m,
      m - 12,
      m + 12,
      m + 19,
      m - 19,
      m + take([-1, 1]),
    ]),
  )
  for (const m of candidates)
    if (m >= 21 && m <= 108)
      console.log(
        [id, Number(keys.has(m)), ...vec(m).map((x) => +x.toFixed(4))].join(
          ',',
        ),
      )
}
