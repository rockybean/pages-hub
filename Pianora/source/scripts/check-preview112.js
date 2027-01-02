// Headless regression via the real preview entry, no assumed calibration or account.
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
const url =
  process.env.URL || 'http://127.0.0.1:8921/Pianora/preview-1.1.2.html'
const input = path.resolve(process.argv[2])
assert(fs.statSync(input).isFile())
const b = await chromium.launch({
  executablePath: '/usr/bin/chromium',
  args: [
    '--no-sandbox',
    '--use-fake-device-for-media-stream',
    '--use-file-for-fake-audio-capture=' + input,
  ],
})
try {
  const p = await b.newPage({ viewport: { width: 1180, height: 820 } })
  const errors = [],
    workers = []
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('response', (r) => {
    if (r.status() >= 400 && !r.url().includes('api.github.com'))
      errors.push([r.url(), r.status()])
  })
  p.on('worker', (w) => workers.push(w.url()))
  await p
    .context()
    .grantPermissions(['microphone'], { origin: new URL(url).origin })
  await p.addInitScript(() => {
    localStorage.setItem('pianora:last', '{"id":"star","bar":2}')
    localStorage.setItem('pianora:screen', 'true')
    window.connections = 0
    const media = navigator.mediaDevices
    const real = media.getUserMedia.bind(media)
    media.getUserMedia = (...args) => {
      window.connections++
      return real(...args)
    }
  })
  p.setDefaultTimeout(20000)
  await p.goto(url)
  const btn = p.getByRole('button', { name: /试弹《土耳其进行曲》/ })
  await btn.waitFor()
  assert.match(await p.locator('body').innerText(), /V1\.1\.2 · 识别重生候选版/)
  for (const [width, height] of [
    [390, 844],
    [820, 1180],
    [1180, 820],
  ]) {
    await p.setViewportSize({ width, height })
    await p.waitForTimeout(350)
    const rect = await btn.boundingBox()
    assert(
      rect.x >= 0 &&
        rect.x + rect.width <= width &&
        rect.y + rect.height <= height,
      JSON.stringify(rect),
    )
  }
  await btn.click()
  const start = p.getByText('开始跟弹', { exact: true })
  await start.waitFor()
  const before = await p.locator('body').innerText()
  console.log(before)
  assert.match(before, /81 BPM/)
  assert.match(before, /同时弹奏 F♯4、F♯5/)
  assert.equal(await p.evaluate(() => window.connections), 0)
  await start.click()
  await p.waitForTimeout(5480)
  await p.getByText('更多', { exact: true }).last().click()
  await p.getByText('识别诊断', { exact: true }).click()
  await p.getByText(/高级识别诊断/).click()
  const saving = p.waitForEvent('download')
  await p.getByText('导出识别诊断报告').click()
  const d = JSON.parse(fs.readFileSync(await (await saving).path()))
  console.log(
    d.version,
    d.build,
    d.matches.map((m) => [m.bar, m.hand, m.target, m.result]),
    d.last?.perf,
    errors,
  )
  assert.equal(d.version, '1.1.2')
  console.log(workers)
  assert(workers.some((url) => url.includes('/preview-1.1.2/assets/worker-')))
  assert.equal(d.engine, 'Pianora 5.0')
  assert.equal(await p.evaluate(() => window.connections), 1)
  assert.equal(d.build, JSON.parse(fs.readFileSync('dist/version.json')).build)
  assert.deepEqual(
    await p.evaluate(() =>
      Object.keys(localStorage)
        .filter((k) => k.startsWith('pianora:'))
        .sort()
        .map((k) => localStorage[k]),
    ),
    ['{"id":"star","bar":2}', 'true'],
  )
  assert.deepEqual(d.matches[0].target, [66, 78])
  assert.equal(d.matches[0].hand, '右手')
  assert.equal(d.matches[0].bar, 52)
  assert.equal(d.last.perf.samplesLost, 0)
  assert.deepEqual(errors, [])
  assert.deepEqual(
    d.matches.map((r) => r.result),
    ['待确认', '正确'],
  )
} finally {
  await b.close()
}
