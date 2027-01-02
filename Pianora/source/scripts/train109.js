import { octaveView } from '../engine/unison.js'
// Deterministic mixtures of the two permitted development layers only.
// No score, performance history or benchmark label enters the detector.
import fs from 'node:fs'

import { Spectrum } from '../engine/spectrum.js'
const rate = 44100,
  n = Math.round(rate * 0.105),
  spec = new Spectrum(n, rate)
let seed = 908652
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
for (let id = 0; id < 50000; id++) {
  const map = banks[take(['8', 'mf'])]
  const k = take([...map.keys()].filter((m) => m <= 83 && map.has(m + 12))),
    keys = new Set([k + (rnd() < 0.65 ? 0 : 12)])
  if (rnd() < 0.36) {
    keys.add(k)
    keys.add(k + 12)
  }
  const size = take([1, 1, 1, 2, 2, 3, 4, 5, 6])
  for (let j = 1; j < size; j++) {
    const m =
      k +
      take([
        3,
        4,
        7,
        9,
        11,
        13,
        16,
        19,
        24,
        -5,
        -12,
        Math.floor(rnd() * 44) - 13,
      ])
    if (map.has(m)) keys.add(m)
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
  const vec = octaveView(
    peaks,
    short.peaks(chunk.subarray(0, short.n)),
    short.peaks(chunk),
  )
  console.log(
    [
      id,
      Number(keys.has(k) && keys.has(k + 12)),
      ...vec(k).map((x) => +x.toFixed(4)),
    ].join(','),
  )
}
