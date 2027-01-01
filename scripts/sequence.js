import { execFileSync } from 'node:child_process'
import { Detector } from '../dsp.js'
const rate = 44100
const sample = {}
function note(m) {
  const k = Math.round(m / 3) * 3
  if (!sample[k]) {
    const file = ['C', 'Ds', 'Fs', 'A'][(k % 12) / 3] + (Math.floor(k / 12) - 1)
    const b = execFileSync('ffmpeg', [
      '-loglevel',
      'error',
      '-i',
      'public/audio/' + file + 'v8.mp3',
      '-t',
      '1.1',
      '-ar',
      rate,
      '-ac',
      '1',
      '-f',
      'f32le',
      '-',
    ])
    sample[k] = new Float32Array(b.buffer, b.byteOffset, b.length / 4)
  }
  const x = sample[k]
  return Float32Array.from(
    { length: rate * 0.75 },
    (_, i) =>
      x[Math.floor(i * 2 ** ((m - k) / 12))] *
      Math.min(1, (rate * 0.75 - i) / 500),
  )
}
const sequence = [
  [60],
  [62],
  [48],
  [72],
  [60, 67],
  [60, 64, 67],
  [64],
  [64],
  [67],
  [60],
  [60],
  [48, 60],
  [67],
  [67],
  [60, 64, 67],
  [60, 63, 67],
  [48, 55, 60, 64],
]
const x = Float32Array.from(
  { length: rate * (6 + sequence.length * 1.25) },
  (_, i) => 0.00009 * Math.sin(i * 0.02),
)
sequence.forEach((keys, i) =>
  keys.forEach((m) => {
    let y = note(m)
    for (let j = 0; j < y.length; j++)
      x[Math.floor(rate * (5 + i * 1.25)) + j] +=
        (y[j] * (i === 6 ? 0.22 : 0.75)) / keys.length
  }),
)
const d = new Detector(rate)
for (let i = 0; i < x.length - 512; i += 512) {
  const frame = d.feed(x.subarray(i, i + 512), (i + 512) / rate)
  for (const e of frame?.events || [])
    if (!e.off)
      console.log(
        Math.round((e.t - 5) / 1.25),
        e.m,
        e.confidence.toFixed(2),
        e.strength.toFixed(4),
        e.t.toFixed(2),
      )
}
execFileSync(
  'ffmpeg',
  [
    '-loglevel',
    'error',
    '-y',
    '-f',
    'f32le',
    '-ar',
    rate,
    '-ac',
    '1',
    '-i',
    'pipe:0',
    '/tmp/sequence.wav',
  ],
  { input: x },
)
