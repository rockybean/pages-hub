import { execFileSync } from 'node:child_process'
import { Detector } from '../dsp.js'
const rates = [44100, 48000]
for (const rate of rates) {
  const samples = {}
  for (let m = 21; m <= 108; m += 3) {
    let name = ['C', 'D#', 'F#', 'A'][(m % 12) / 3] + (Math.floor(m / 12) - 1)
    let b = execFileSync('ffmpeg', [
      '-threads',
      '1',
      '-loglevel',
      'error',
      '-i',
      (process.env.SAMPLES || 'public/audio/') +
        (process.env.SAMPLES ? name : name.replace('#', 's')) +
        'v' +
        (process.env.V || 8) +
        '.mp3',
      '-t',
      '1',
      '-ar',
      rate,
      '-ac',
      '1',
      '-f',
      'f32le',
      '-',
    ])
    samples[m] = new Float32Array(b.buffer, b.byteOffset, b.length / 4)
  }
  function trial(notes) {
    let d = new Detector(rate),
      hits = [],
      start = Infinity
    for (let i = 0; i < rate * 0.75; i += 512) {
      const x = Float32Array.from({ length: 512 }, (_, j) =>
        notes.reduce((v, m) => v + samples[m][i + j] / notes.length, 0),
      )
      if (x.some((v) => Math.abs(v) > 0.001))
        start = Math.min(start, (i + 512) / rate)
      const r = d.feed(x, (i + 512) / rate)
      if (r)
        hits.push(
          ...r.events
            .filter((e) => !e.off && e.confidence >= 0.6)
            .map((e) => [
              e.m,
              Math.round(1000 * (r.t - start)),
              Math.round(1000 * (e.t - start)),
            ]),
        )
    }
    return hits
  }
  const cases = Object.keys(samples)
    .map((m) => [+m])
    .concat([
      [48, 60],
      [60, 63],
      [57, 60, 63],
      [48, 54, 57, 60],
      [60, 66, 69],
      [45, 54, 60],
      [51, 57, 63, 69],
      [],
    ])
  console.log(rate)
  for (let notes of cases)
    console.log(notes.join('+'), JSON.stringify(trial(notes)))
}
