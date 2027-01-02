// Local non-musical noise fixtures from microsoft/MS-SNSD noise_test/*_1.wav.
// No recordings or PCM are stored in the report.
import fs from 'node:fs'
import { execFileSync } from 'node:child_process'
import { Detector } from '../dsp.js'
import { RoomNoise } from '../engine/roomNoise.js'
const { Detector: Old } = await import(process.env.BASE)
const dir = process.argv[2],
  noise = process.argv[3],
  rate = 44100
const cases = JSON.parse(fs.readFileSync(dir + '/cases.json'))
const tests = ['single', 'double', 'triad', 'four', 'five', 'sixPlus'].flatMap(
  (kind, i) =>
    cases
      .filter((x) => x.kind === kind && x.rate === rate && !x.noise)
      .filter((r, j) => i || r.v === '8')
      .slice(0, i ? 20 : 88),
)
const rms = (x) => Math.sqrt(x.reduce((a, v) => a + v * v, 0) / x.length)
const output = []
const ref = process.env.CACHE
  ? JSON.parse(fs.readFileSync(process.env.CACHE))
  : null
function run(C, x, profile, old) {
  const d = new C(rate, 440, 3.1),
    hits = []
  d.noise = old
  if (C === Detector) {
    d.room = profile
    d.noise = profile.noise
  }
  for (let j = 512; j <= x.length; j += 512) {
    const f = d.feed(x.subarray(j - 512, j), j / rate)
    for (const e of f?.events || [])
      if (!e.off) hits.push([e.m, Math.round(e.t * 1000), e.state])
  }
  return hits
}
for (const env of ['AirConditioner', 'Neighbor', 'Babble', 'ShuttingDoor']) {
  const file = execFileSync(
    'ffmpeg',
    [
      '-loglevel',
      'error',
      '-i',
      noise + '/' + env + '.wav',
      '-ar',
      '44100',
      '-f',
      'f32le',
      '-',
    ],
    { maxBuffer: 2e7 },
  )
  const data = new Float32Array(file.buffer, file.byteOffset, file.length / 4)
  const amplitude = 0.0034 / rms(data)
  const block = data.map((x) => x * amplitude),
    survey = new RoomNoise(rate)
  survey.push(block)
  const room = survey.analyze()
  const baseline = []
  for (let j = rate * 0.12; j < rate * 2.12; j += 2048)
    baseline.push(rms(block.subarray(j, j + 512)))
  const old = baseline.sort((a, b) => a - b)[Math.floor(baseline.length * 0.75)]
  console.log(env, tests.length, old, room.noise)
  const add = (r, snr, x) =>
    output.push({
      env,
      snr,
      id: r.id,
      keys: r.keys,
      times: r.times,
      old: ref?.[output.length].old ?? run(Old, x, room, old),
      next: run(Detector, x, room, old),
    })
  for (let j = 0; j < 20; j++)
    add(
      { id: 'empty' + j, keys: [], times: [] },
      null,
      block.subarray((3 + j) * rate, (4 + j) * rate),
    )
  for (const [i, r] of tests.entries()) {
    const buf = fs.readFileSync(dir + '/' + r.id + '.raw')
    const x = new Float32Array(buf.buffer, buf.byteOffset, buf.length / 4)
    const index =
      rate * 3 + ((i * 18543) % (block.length - rate * 3 - x.length))
    const bed = block.subarray(index, index + x.length)
    const gain = rms(bed) / rms(x)
    const snr = env === 'AirConditioner' ? 30 : env === 'Neighbor' ? 20 : 10
    add(
      r,
      snr,
      x.map((v, k) => v * gain * 10 ** (snr / 20) + bed[k]),
    )
  }
}
fs.writeFileSync('validation/v109/rooms.json', JSON.stringify(output))
