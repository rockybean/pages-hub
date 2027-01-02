import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const url = process.env.URL
const b = await chromium.launch({
  executablePath: '/usr/bin/chromium',
  args: [
    '--no-sandbox',
    '--use-fake-device-for-media-stream',
    '--use-file-for-fake-audio-capture=' + process.argv[2],
  ],
})
try {
  const p = await b.newPage({ permissions: ['microphone'] })
  const click = (t) => p.getByText(t, { exact: true }).first().click()
  p.setDefaultTimeout(12500)
  await p.addInitScript(() => {
    const api = navigator.mediaDevices,
      open = api.getUserMedia.bind(api)
    api.getUserMedia = async (opt) => {
      const s = await open(opt)
      window.track = s.getAudioTracks()[0]
      return s
    }
    const add = Worklet.prototype.addModule
    Worklet.prototype.addModule = function (...a) {
      if (window.hang) return new Promise(() => {})
      return add.apply(this, a)
    }
  })
  await p.goto(url)
  await click('开始学习钢琴')
  await click('立式钢琴')
  await click('继续')
  await p.evaluate(() => (window.hang = true))
  await click('启用麦克风')
  await p.getByText(/8 秒内未收到/).waitFor()
  assert.equal(await p.getByText('继续音高校准').count(), 0)
  console.log('stalled audio init timed out')
  await p.evaluate(() => (window.hang = false))
  await click('重新检测')
  const reading = p.getByText('正在检测周围声音', { exact: true })
  await reading.waitFor()
  await p.evaluate(() => window.track.dispatchEvent(new Event('mute')))
  await p.getByText(/音频输入中断/).waitFor()
  await click('重新检测')
  await reading.waitFor()
  await p.evaluate(() => {
    Object.defineProperty(document, 'hidden', {
      value: true,
      configurable: true,
    })
    document.dispatchEvent(new Event('visibilitychange'))
    delete document.hidden
  })
  await p.getByText(/音频输入中断/).waitFor()
  console.log('mute and hidden interrupted, retry available')
  await click('重新检测')
  await p.getByText('环境检测完成', { exact: true }).waitFor()
  await click('详细检测信息')
  const sel = p.getByLabel('输入设备')
  const ids = await sel
    .locator('option')
    .evaluateAll((xs) => xs.map((x) => x.value))
  const device = ids.find((v) => v !== 'default' && v !== ids[0])
  assert.ok(device)
  await sel.selectOption(device)
  await reading.waitFor()
  assert.equal(await p.getByText('继续音高校准').count(), 0)
  await p.getByText('环境检测完成', { exact: true }).waitFor()
  await click('继续音高校准')
  await p.locator('.detect .path').waitFor()
  console.log('device change and quick calibration passed')
} finally {
  await b.close()
}
