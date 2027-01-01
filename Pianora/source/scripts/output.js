// Inspect the browser output bus; no microphone access, data stays in memory.
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const b = await chromium.launch({
  executablePath: '/usr/bin/chromium',
  args: ['--no-sandbox'],
})
try {
  const p = await b.newPage({ viewport: { width: 1180, height: 820 } })
  p.setDefaultTimeout(18000)
  await p.addInitScript(() => {
    const old = AudioNode.prototype.connect
    window.peak = 0
    AudioNode.prototype.connect = function (node, ...args) {
      if (node === this.context.destination) {
        const a = this.context
        if (!window.tap) {
          const tap = (window.tap = a.createAnalyser())
          tap.fftSize = 16384
          const data = new Float32Array(tap.fftSize)
          old.call(tap, node)
          setInterval(() => {
            tap.getFloatTimeDomainData(data)
            for (const x of data)
              window.peak = Math.max(window.peak, Math.abs(x))
          }, 16)
        }
        return old.call(this, window.tap, ...args)
      }
      return old.call(this, node, ...args)
    }
  })
  await p.goto(process.env.URL || 'http://127.0.0.1:8912/')
  const click = (t) => p.getByText(t, { exact: true }).first().click()
  const peak = async (ms) => {
    await p.waitForTimeout(620)
    await p.evaluate(() => (window.peak = 0))
    await p.waitForTimeout(ms)
    return p.evaluate(() => window.peak)
  }
  await click('聆听钢琴音乐')
  await p.waitForTimeout(800)
  const tap = await p.evaluate(() => window.peak)
  console.log('tap', tap, await p.evaluate(() => window.tap?.context.state))
  assert(tap > 0)
  await click('聆听')
  for (let i = 0; i < 5; i++) {
    await p.getByLabel('暂停播放').waitFor()
    const max = await peak(1500)
    console.log(await p.locator('h1').innerText(), max)
    assert(max > 0.001)
    if (i !== 4) await p.getByLabel('下一首').click()
  }
  const volume = p.getByLabel('播放音量')
  await volume.focus()
  await p.keyboard.press('Home')
  const muted = await peak(800)
  console.log('UI peak', tap, 'muted', muted)
  assert(muted < 0.0001)
  await p.keyboard.press('End')
  assert((await peak(900)) > 0.001)
  await p.getByLabel('暂停播放').click()
  assert((await peak(600)) < 0.0001)
  console.log('sound, mute, restore, pause passed')
} finally {
  await b.close()
}
