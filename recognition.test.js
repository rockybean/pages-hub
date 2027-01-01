import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { Detector } from './dsp.js'
import fs from 'node:fs'
function read(m, rate) {
  const source = Math.round(m / 3) * 3
  const ratio = 2 ** ((m - source) / 12)
  m = source
  const name = ['C', 'Ds', 'Fs', 'A'][(m % 12) / 3] + (Math.floor(m / 12) - 1)
  const b = execFileSync('ffmpeg', [
    '-v',
    'error',
    '-i',
    'public/audio/' + name + 'v4.mp3',
    '-ar',
    rate,
    '-ac',
    '1',
    '-t',
    '1.8',
    '-f',
    'f32le',
    '-',
  ])
  const x = new Float32Array(b.buffer, b.byteOffset, b.length / 4)
  return Float32Array.from(
    { length: Math.floor((x.length - 1) / ratio) },
    (_, i) => {
      const j = i * ratio,
        k = Math.floor(j)
      return x[k] + (j - k) * (x[k + 1] - x[k])
    },
  )
}
for (const rate of [44100, 48000]) {
  test('PCM streaming at ' + rate + ' Hz', () => {
    const data = new Map()
    function trial(keys, gap = 0, cut = 1.6) {
      const d = new Detector(rate),
        events = []
      const audio = new Float32Array(Math.round(1.7 * rate))
      keys.forEach((m, i) => {
        if (!data.has(m)) data.set(m, read(m, rate))
        const x = data.get(m),
          off = Math.round(i * gap * rate)
        for (let j = 0; j < rate * cut && j + off < audio.length; j++)
          audio[off + j] +=
            (x[j] * Math.min(1, (rate * cut - j) / 256)) / keys.length
      })
      for (let i = 0; i < audio.length - 512; i += 512) {
        const r = d.feed(audio.subarray(i, i + 512), (i + 512) / rate)
        if (r)
          events.push(...r.events.filter((e) => !e.off && e.confidence >= 0.6))
      }
      assert.deepEqual(events.map((e) => e.m).sort(), keys.slice().sort())
      assert(
        events.every(
          (e) =>
            e.source === 'mic' &&
            e.end === null &&
            Number.isFinite(e.onsetConfidence),
        ),
      )
      if (gap) assert(events.every((e, i) => Math.abs(e.t - gap * i) < 0.07))
    }
    trial([21], 0, 0.75)
    trial([108], 0, 0.75)
    trial([48, 60], 0, 0.75)
    trial([48, 54, 57, 60], 0, 0.75)
    trial([60, 60, 60, 60], 0.125, 0.125 * 0.87)
    trial([69, 76, 81, 73], 0.28)
  })
}
test('baseline reproduction on recorded benchmark data', () => {
  const data = JSON.parse(fs.readFileSync('validation/v2/soft.json'))
  for (const [file, version] of [
    ['validation/v4.txt', 'before'],
    ['validation/v2/v4.txt', 'after'],
  ]) {
    let hz
    for (const line of fs.readFileSync(file, 'utf8').trimEnd().split('\n')) {
      if (!line.includes(' ')) {
        hz = Number(line)
        continue
      }
      const [key, events] = line.split(' ')
      const row = data.find(
        (r) =>
          r.rate === hz &&
          ['single', 'multi', 'silence'].includes(r.kind) &&
          r.notes.join('+') === key,
      )
      assert.deepEqual(
        row[version].hits
          .filter((x) => x[3] >= 0.6)
          .map(([m, t, at]) => [m, at, t]),
        JSON.parse(events),
      )
    }
  }
})
