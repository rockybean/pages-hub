// Check the no-device route, a complete touch lesson and inner voices.
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const browser = await chromium.launch({
  executablePath: '/usr/bin/chromium',
  args: ['--no-sandbox'],
})
try {
  const p = await browser.newPage({
    viewport: { width: 1180, height: 820 },
    hasTouch: true,
  })
  const errors = []
  p.on('pageerror', (e) => {
    errors.push(e.message)
    console.error(e.message)
  })
  p.setDefaultTimeout(18000)
  await p.addInitScript(() => {
    window.requested = 0
    navigator.mediaDevices.getUserMedia = async () => {
      requested++
      throw Error('Unexpected mic')
    }
  })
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
  await click('直接进入琴房')
  await click('曲目图书馆')
  await click('小星星')
  await click('重复音的起落')
  await click('学习动作')
  await click('试弹专项动作')
  async function hit(m) {
    const r = await p.locator('.manual [data-note="' + m + '"]').boundingBox()
    await p.touchscreen.tap(r.x + r.width / 2, r.y + 0.83 * r.height)
    await p.waitForTimeout(220)
  }
  await click('开始跟弹')
  await p.waitForTimeout(600)
  await hit(62)
  await hit(62)
  await hit(62)
  await p.getByText('听这个音', { exact: true }).waitFor()
  for (const m of [60, 60, 67, 67, 60, 60]) await hit(m)
  await p.getByText('演奏报告', { exact: true }).waitFor()
  assert.match(await p.locator('article').innerText(), /错误 3 次/)
  await click('回到本课 · 分段练习')
  let attempt = 0
  for (const expect of ['能够独立演奏', '能够独立演奏']) {
    await click('独立完成')
    await click('独立完成本课')
    await click('开始演奏')
    await p.waitForTimeout(300)
    assert.equal(await p.locator('.manual .goal,.manual span').count(), 0)
    for (const m of [60, 60, 67, 67]) await hit(m)
    await p.getByText('演奏报告', { exact: true }).waitFor()
    await p.locator('.reviewNote h3').waitFor()
    assert.equal(await p.locator('.reviewNote h3').innerText(), expect)
    if (attempt++ === 0) await click('回到本课 · 独立完成')
  }
  await p.screenshot({ path: 'validation/teaching/mastery.jpg' })
  assert.deepEqual(errors, [])
  console.log(
    'Repeated error assistance, independent passes and separate mastery states verified',
  )
} finally {
  await browser.close()
}
