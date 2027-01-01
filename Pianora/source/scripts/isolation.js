import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const url = process.env.URL || 'http://localhost:5173/'
const b = await chromium.launch({
  executablePath: '/usr/bin/chromium',
  args: [
    '--no-sandbox',
    '--use-fake-device-for-media-stream',
    '--use-file-for-fake-audio-capture=/tmp/sequence.wav',
  ],
})
try {
  const p = await b.newPage()
  await p.context().grantPermissions(['microphone'], { origin: url })
  await p.addInitScript(() => {
    const W = Worker
    window.observed = []
    window.Worker = class extends W {
      constructor(...args) {
        super(...args)
        this.addEventListener('message', (e) => {
          if (e.data.t) window.observed.push(e.data.t)
        })
      }
    }
    localStorage.setItem(
      location.pathname === '/' ? 'config' : 'pianora:config',
      JSON.stringify({
        calibrated: true,
        type: 0,
        spacing: 10,
        zoom: 1,
        speed: 75,
        auto: true,
        hint: true,
        volume: 0.7,
        tolerance: 100,
        feedback: true,
      }),
    )
  })
  const click = (t) => p.getByText(t, { exact: true }).first().click()
  await p.goto(url)
  await click('开始练琴')
  await click('打开')
  await click('实体钢琴')
  await click('连接设备')
  await p.waitForFunction(() => observed.length >= 3)
  await click('听一听')
  await p.waitForTimeout(1100)
  const n = await p.evaluate(() => observed.length)
  await p.waitForTimeout(2100)
  assert.equal(await p.evaluate(() => observed.length), n)
  await click('暂停聆听')
  await p.waitForFunction((n) => observed.length > n + 5, n, { timeout: 6000 })
  await p.setViewportSize({ width: 820, height: 1180 })
  await p.waitForTimeout(900)
  assert.ok((await p.evaluate(() => observed.length)) > n + 6)
  assert.equal(await p.locator('article').count(), 0)
  console.log('demo isolation, resumed capture, resize passed')
} finally {
  await b.close()
}
