import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const browser = await chromium.launch({
  executablePath: '/usr/bin/chromium',
  args: [
    '--no-sandbox',
    '--use-fake-device-for-media-stream',
    '--use-file-for-fake-audio-capture=/tmp/sequence.wav',
    '--enable-precise-memory-info',
  ],
})
const url = process.env.URL || 'http://localhost:5173/'
const p = await browser.newPage({ viewport: { width: 1180, height: 820 } })
const errors = []
p.on('pageerror', (e) => errors.push(e.message))
try {
  await p.context().grantPermissions(['microphone'], { origin: url })
  await p.goto(url)
  const click = (t) =>
    p.getByText(t, { exact: true }).first().click({ timeout: 5000 })
  await p.getByLabel('设置', { exact: true }).click()
  await click('钢琴识别诊断')
  await click('连接设备')
  await p.getByText(/模型已加载/).waitFor({ timeout: 6500 })
  assert.equal(await p.locator('rect[data-midi]').count(), 88)
  await p.waitForSelector('rect[data-midi="60"][fill="#64866d"]', {
    timeout: 12000,
  })
  await p.waitForSelector('rect[data-midi="67"][fill="#64866d"]', {
    timeout: 9000,
  })
  await p.screenshot({ path: '/tmp/diag.png' })
  console.log(await p.locator('article').innerText())
  await p.setViewportSize({ width: 390, height: 844 })
  await p.waitForTimeout(420)
  await p.screenshot({ path: '/tmp/diag-mobile.png' })
  assert(
    await p
      .locator('article')
      .evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
  )
  await click('断开设备')
  assert.equal(await p.locator('rect[fill="#64866d"]').count(), 0)
  assert.deepEqual(errors, [])
  console.log('diagnostics and interruption passed')
} finally {
  await browser.close()
}
