// Automated capture path timing. A Chromium test source stands in for hardware.
import fs from 'node:fs'
import { execFileSync } from 'node:child_process'
import { chromium } from 'playwright'
const dir = process.argv[2] || '/tmp/cand/pcm',
  url = process.env.URL || 'http://localhost:5173/'
const cases = JSON.parse(fs.readFileSync(dir + '/cases.json'))
const singles = cases.filter(
  (r) => r.kind === 'single' && r.v === '4' && r.keys[0] % 6 === 0,
)
const chords = cases.filter(
  (r) =>
    ['double', 'triad'].includes(r.kind) &&
    r.v === '4' &&
    [45, 48, 51, 54, 57, 60, 63, 66, 69, 72].includes(r.keys[0]),
)
const data = [...singles, ...chords]
const raw = Buffer.concat([
  Buffer.alloc(44100 * 6),
  ...data.map((r) => fs.readFileSync(dir + '/' + r.id + '.raw')),
])
execFileSync(
  'ffmpeg',
  [
    '-v',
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
    '/tmp/timing.wav',
  ],
  { input: raw },
)
const b = await chromium.launch({
  executablePath: '/usr/bin/chromium',
  args: [
    '--no-sandbox',
    '--use-fake-device-for-media-stream',
    '--use-file-for-fake-audio-capture=/tmp/timing.wav',
  ],
})
try {
  const p = await b.newPage({ viewport: { width: 1180, height: 820 } })
  await p.context().grantPermissions(['microphone'], { origin: url })
  await p.addInitScript(() => {
    localStorage.setItem(
      location.pathname === '/' ? 'config' : 'pianora:config',
      JSON.stringify({ ui: false }),
    )
    window.traces = []
    window.frames = []
    const AC = AudioContext
    window.AudioContext = class extends AC {
      constructor(...args) {
        super(...args)
        window.ac = this
      }
    }
    const W = Worker
    window.Worker = class extends W {
      constructor(...args) {
        super(...args)
        this.addEventListener('message', ({ data: d }) => {
          if (!d.perf) return
          window.latest = { ...d.perf, end: d.t }
          const ns = d.events.filter((n) => !n.off && n.state === 'confirmed')
          if (!ns.length) return
          const start = ns[0].t
          requestAnimationFrame(() =>
            requestAnimationFrame(() =>
              window.traces.push({
                t: start,
                ms: Math.round((window.ac.currentTime - start) * 1000),
                keys: ns.map((n) => n.m),
                compute: d.perf.compute,
              }),
            ),
          )
        })
      }
    }
    function frame(t) {
      if (window.ac) window.frames.push(t)
      requestAnimationFrame(frame)
    }
    requestAnimationFrame(frame)
  })
  await p.goto(url)
  await p.getByLabel('设置', { exact: true }).click()
  await p.getByText('钢琴识别诊断', { exact: true }).click()
  await p.getByText('连接设备', { exact: true }).click()
  await p.waitForFunction(
    (t) => window.ac?.currentTime > t,
    raw.length / 4 / 44100 - 0.1,
    { timeout: 65000 },
  )
  const stats = await p.evaluate(() => ({
    traces,
    clock: window.ac.currentTime,
    latest,
    fps: ((frames.length - 1) * 1000) / (frames.at(-1) - frames[0]),
  }))
  if (
    !stats.traces.length ||
    !Number.isFinite(stats.latest.end) ||
    Math.abs(stats.clock - stats.latest.end) > 0.4
  )
    throw Error('capture ended before the test sequence finished')
  const result = {
    version: b.version(),
    ...stats,
    cases: data.map((r) => r.id),
  }
  fs.writeFileSync(
    (process.env.RESULTS || 'validation/teaching') + '/browser.json',
    JSON.stringify(result),
  )
  console.log(stats.latest, stats.fps, stats.traces.length)
} finally {
  await b.close()
}
