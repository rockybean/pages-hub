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
  await click('找到六个白键')
  const steps = p.locator('.journey .steps button')
  await steps.first().waitFor()
  assert.equal(await steps.count(), 7)
  for (let i = 0; i < 7; i++) {
    await steps.nth(i).click()
    assert.equal(await steps.nth(i).getAttribute('aria-pressed'), 'true')
    if (i === 2) {
      await click('下一动作')
      await p.screenshot({ path: 'validation/teaching/actions.jpg' })
    }
  }
  await click('找到琴键')
  await click('只看音名找键')
  await click('开始跟弹')
  await p.waitForTimeout(950)
  assert.equal(await p.locator('.manual .goal').count(), 0)
  await p.evaluate(() => (window.peak = 0))
  for (const m of [60, 62, 64, 65, 67, 69]) {
    const r = await p.locator('.manual [data-note="' + m + '"]').boundingBox()
    await p.touchscreen.tap(r.x + r.width / 2, r.y + r.height * 0.84)
    await p.waitForTimeout(220)
  }
  await p.getByText('演奏报告', { exact: true }).waitFor()
  assert.match(await p.locator('article').innerText(), /已匹配 6 \/ 6/)
  const peak = await p.evaluate(() => window.peak)
  assert(peak > 0.001)
  assert.equal(await p.evaluate(() => requested), 0)
  console.log('Screen six notes, audio peak', peak)
  await click('回到本课 · 学习动作')
  await click('分段练习')
  await click('每段 2 组')
  await p.getByLabel('选择短段').fill('4')
  await p.locator('.journey .outlined').first().click()
  await click('开始跟弹')
  await p.waitForTimeout(300)
  for (const m of [65, 64]) {
    const r = await p.locator('.manual [data-note="' + m + '"]').boundingBox()
    await p.touchscreen.tap(r.x + r.width / 2, r.y + r.height * 0.84)
    await p.waitForTimeout(250)
  }
  await p.getByText('演奏报告', { exact: true }).waitFor()
  assert.match(await p.locator('article').innerText(), /已匹配 2 \/ 2/)
  await click('再练一次')
  await p.locator('.journey').waitFor()
  await p.locator('.journeyFoot button').first().click()
  await p.locator('.manual').waitFor()
  assert.match(await p.locator('header').innerText(), /第 3 /)
  console.log('Late slice replay retained bar 3')
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
