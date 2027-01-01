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
  await p.goto(process.env.URL || 'http://127.0.0.1:8912/')
  const click = (t) => p.getByText(t, { exact: true }).first().click()
  const label = (t) => p.getByLabel(t, { exact: true }).first().click()
  await click('开始学习钢琴')
  await click('用屏幕钢琴学第一句')
  await click('聆听本段')
  await p.locator('.manual .down').first().waitFor()
  await click('尝试弹奏')
  await click('开始跟弹')
  await p.waitForTimeout(250)
  for (const m of [60, 60, 67, 67, 69, 69, 67]) {
    const key = p.locator('[data-note="' + m + '"]')
    const r = await key.boundingBox()
    await p.touchscreen.tap(r.x + r.width / 2, r.y + 0.8 * r.height)
    await p.waitForTimeout(180)
  }
  await p.getByText('演奏报告', { exact: true }).waitFor()
  assert.match(await p.locator('article').innerText(), /已匹配 7 \/ 7/)
  await p.locator('.phraseReturn .down').first().waitFor()
  await click('停止聆听')
  await click('关掉提示，自己弹')
  await p.getByText('开始演奏', { exact: true }).waitFor()
  assert.equal(await p.locator('.goal,.peek,.lhs,.rhs').count(), 0)
  await label('返回')
  await click('开始练琴')
  await p.getByText('打开', { exact: true }).nth(2).click()
  for (const [layer, n] of [
    ['内声部', '64'],
    ['低声部', '60'],
  ]) {
    await click('更多')
    await p.locator('article').getByText(layer, { exact: true }).click()
    await p.waitForFunction(
      (m) => document.querySelector('.manual .goal')?.dataset.note === m,
      n,
    )
  }
  await click('更多')
  await p.getByLabel('音域', { exact: true }).selectOption('自选')
  await label('关闭')
  await label('向左移动音区')
  await click('乐谱与琴键')
  assert.equal(await p.locator('.manual').count(), 0)
  await click('专注乐谱')
  assert(await p.locator('.manual').isVisible())
  assert(!(await p.locator('.sheet').isVisible()))
  await click('专注琴键')
  await label('返回')
  await click('演奏档案')
  assert.match(await p.locator('main').innerText(), /小星星/)
  assert.equal(await p.evaluate(() => requested), 0)
  assert.deepEqual(errors, [])
  console.log(
    'Welcome → piano lesson → listen → 7 touch attacks → playback → independent → both Bach voices → custom range → displays → archive passed',
  )
} finally {
  await browser.close()
}
