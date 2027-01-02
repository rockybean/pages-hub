import { unite } from '../attacks.js'
// Stream entire project scores through the real detector without giving it
// any information about the work, piano keys, tempo, hands or boundaries.
import { Detector } from '../dsp.js'
import { groups } from '../match.js'
import fs from 'node:fs'
import { execFileSync } from 'node:child_process'
import create from 'verovio/wasm'
import { VerovioToolkit } from 'verovio/esm'
const tk = new VerovioToolkit(await create())
const rate = 44100,
  samples = new Map()
function sample(m) {
  const k = Math.round(m / 3) * 3
  if (!samples.has(k)) {
    const file = ['C', 'Ds', 'Fs', 'A'][(k % 12) / 3] + (Math.floor(k / 12) - 1)
    const b = execFileSync(
      'ffmpeg',
      [
        '-loglevel',
        'error',
        '-i',
        'public/audio/' + file + 'v8.mp3',
        '-t',
        '5',
        '-ac',
        '1',
        '-ar',
        String(rate),
        '-f',
        'f32le',
        '-',
      ],
      { maxBuffer: 2000000 },
    )
    samples.set(k, new Float32Array(b.buffer, b.byteOffset, b.length / 4))
  }
  return [samples.get(k), 2 ** ((m - k) / 12)]
}
const output = []
for (const [id, bpm] of [
  ['star', 84],
  ['ode', 92],
  ['bach', 60],
  ...(process.env.EIGHT
    ? [
        ['elise', 72],
        ['minuet', 100],
        ['farmer', 100],
        ['arabesque', 126],
        ['moonlight', 52],
      ]
    : []),
]) {
  tk.loadData(fs.readFileSync('public/scores/' + id + '.musicxml', 'utf8'))
  const { header, tracks } = tk.renderToMIDIJson()
  const map = tk.renderToTimemap({ includeMeasures: true })
  const bars = map.filter((x) => x.measureOn)
  const rendered = tracks
    .flatMap((t, h) =>
      t.notes.map((n) => {
        const q = n.ticks / header.ppq
        return {
          m: n.midi,
          q,
          bar: bars.findLastIndex((x) => x.qstamp <= q + 0.0001) + 1,
          h,
          d: n.durationTicks / header.ppq,
        }
      }),
    )
    .sort((a, b) => a.q - b.q)
  const expected = ['moonlight', 'farmer'].includes(id)
    ? unite(rendered)
    : rendered
  const data = new Float32Array(
    Math.ceil((5 + (map.at(-1).qstamp * 60) / bpm) * rate),
  )
  for (const n of expected) {
    const [pcm, ratio] = sample(n.m)
    const start = (n.t = 3 + (n.q * 60) / bpm)
    const length = Math.round(((rate * n.d * 60) / bpm) * 0.9)
    const amp = n.h ? 0.39 : 0.53
    for (
      let j = 0;
      j < length + 0.15 * rate && j * ratio < pcm.length - 1;
      j++
    ) {
      const k = Math.floor(j * ratio),
        f = j * ratio - k
      data[Math.round(start * rate) + j] +=
        amp *
        (pcm[k] * (1 - f) + pcm[k + 1] * f) *
        Math.exp(-Math.max(j - length, 0) / (0.04 * rate))
    }
  }
  if (process.env.WAV) {
    fs.writeFileSync('/tmp/continuous-' + id + '.raw', data)
    execFileSync(
      'ffmpeg',
      [
        '-loglevel',
        'error',
        '-y',
        '-f',
        'f32le',
        '-ar',
        '44100',
        '-ac',
        '1',
        '-i',
        'pipe:0',
        '/tmp/continuous-' + id + '.wav',
      ],
      { input: data },
    )
  }
  const x = new Detector(rate),
    events = []
  for (let i = 0; i + 512 <= data.length; i += 512) {
    const t = (i + 512) / rate
    for (const e of x.feed(data.subarray(i, i + 512), t)?.events || [])
      if (!e.off)
        events.push({ m: e.m, t: e.t, state: e.state, p: e.confidence })
  }
  const actual = events.filter((e) => e.state === 'confirmed')
  const extra = actual.slice(),
    errors = [],
    diff = []
  for (const n of expected) {
    const i = extra.findIndex((e) => e.m === n.m && Math.abs(e.t - n.t) <= 0.09)
    if (i < 0) errors.push(n)
    else diff.push(1000 * Math.abs(extra.splice(i, 1)[0].t - n.t))
  }
  const seq = groups(expected)
  const exact = seq.filter((g) => {
    const these = actual.filter((n) => Math.abs(n.t - g.notes[0].t) <= 0.09)
    return (
      these.length === g.keys.length &&
      g.keys.every((m) => these.some((e) => e.m === m))
    )
  }).length
  const summary = {
    id,
    bpm,
    expected: expected.length,
    confirmed: actual.length,
    miss: errors.length,
    fp: extra.length,
    uncertain: events.length - actual.length,
    exact,
    groups: seq.length,
    f1: +((200 * diff.length) / (expected.length + actual.length)).toFixed(2),
    onsetMAE: +(diff.reduce((a, b) => a + b) / diff.length).toFixed(1),
  }
  console.log(summary)
  output.push({ summary, events, misses: errors, extra })
}
fs.writeFileSync(
  (process.env.RESULTS || 'validation/physical') +
    '/' +
    (process.argv[2] || 'current') +
    '.json',
  JSON.stringify(output),
)
