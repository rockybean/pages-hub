// File microphone -> AudioWorklet -> worker -> real right-hand Studio -> JSON export.
import fs from 'node:fs'
import { chromium } from 'playwright'
import { execFileSync } from 'node:child_process'
import assert from 'node:assert/strict'
import path from 'node:path'
const dir = process.argv[2],
  url = process.env.URL || 'http://localhost:8892/'
const ref = JSON.parse(fs.readFileSync(dir + '/cases.json'))
const wav = path.resolve(process.argv[3])
const audio = new Float32Array(44100 * 12)
for (const [m, start] of [
  [66, 2],
  [66, 4],
  [78, 4.034],
]) {
  const r = ref.find(
    (r) => r.v === '8' && r.keys[0] === m && r.kind === 'single',
  )
  const raw = new Float32Array(
    fs.readFileSync(dir + '/' + r.id + '.raw').buffer,
  )
  const startIndex = Math.round((start - 0.15) * 44100)
  for (let j = 0; j < raw.length; j++) audio[startIndex + j] += raw[j] * 0.52
}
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
    wav,
  ],
  { input: Buffer.from(audio.buffer) },
)
const b = await chromium.launch({
  executablePath: '/usr/bin/chromium',
  args: [
    '--no-sandbox',
    '--use-fake-device-for-media-stream',
    '--use-file-for-fake-audio-capture=' + wav,
  ],
})
try {
  const p = await b.newPage({ viewport: { width: 1180, height: 820 } })
  p.setDefaultTimeout(18000)
  const errors = []
  p.on('pageerror', (e) => {
    errors.push(e.message)
    console.error(e)
  })
  await p.context().grantPermissions(['microphone'], { origin: url })
  await p.addInitScript(() => {
    const prefix = location.pathname === '/' ? '' : 'pianora:'
    for (const [k, v] of Object.entries({
      config: {
        calibrated: true,
        type: 1,
        speed: 75,
        tolerance: 145,
        feedback: true,
        hint: true,
      },
      screen: false,
      last: {
        id: 'turca',
        bar: 52,
        from: 52,
        end: 53,
        hand: '右手',
        mode: '等待跟弹',
        chapter: -1,
      },
    }))
      localStorage.setItem(prefix + k, JSON.stringify(v))
  })
  await p.goto(url)
  await p.getByText('继续学习', { exact: true }).click()
  const start = p.getByText('开始跟弹', { exact: true })
  await start.waitFor()
  const body = () => p.locator('body').innerText()
  console.log((await body()).slice(0, 360))
  assert.match(await body(), /81 BPM/)
  await start.click()
  await p.waitForTimeout(2970)
  console.log((await body()).slice(0, 370))
  await p.waitForTimeout(2280)
  console.log((await body()).slice(0, 370))
  await p.getByText('更多', { exact: true }).last().click()
  await p.getByText('识别诊断', { exact: true }).click()
  await p.getByText(/高级识别诊断/).click()
  const saving = p.waitForEvent('download')
  await p.getByText('导出识别诊断报告').click()
  const d = JSON.parse(fs.readFileSync(await (await saving).path()))
  fs.writeFileSync(wav + '.json', JSON.stringify(d))
  console.log(d.matches, d.last?.perf)
  assert.equal(errors.length, 0)
  assert.equal(d.matches.length, 2)
  assert.equal(d.matches[0].hand, '右手')
  assert.equal(d.last.perf.samplesLost, 0)
  assert.equal(d.matches[0].result, '待确认')
  assert.equal(d.matches[1].result, '正确')
  assert.equal(d.matches[0].bar, 52)
  assert.deepEqual(d.matches[0].target, [66, 78])
  assert(!JSON.stringify(d).match(/deviceId|wave|groupId|\.wav/))
  fs.writeFileSync(
    'validation/v112/turca.json',
    JSON.stringify({
      ...d,
      input: { ...d.input, label: 'Chromium file input' },
    }),
  )
} finally {
  await b.close()
}
