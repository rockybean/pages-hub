import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const [phase, url] = process.argv.slice(2)
const b = await chromium.launch({
  executablePath: '/usr/bin/chromium',
  args: ['--no-sandbox'],
})
try {
  const p = await b.newPage({ viewport: { width: 1180, height: 820 } })
  const errors = []
  p.on('pageerror', (e) => errors.push(e))
  p.setDefaultTimeout(14000)
  const click = (t) => p.getByText(t, { exact: true }).first().click()
  const label = (t) => p.getByLabel(t, { exact: true }).first().click()
  async function shot(n) {
    await p.evaluate(() => document.fonts.ready)
    await p.waitForTimeout(520)
    const dims = await p.evaluate(() => [document.body.scrollWidth, innerWidth])
    assert.ok(dims[0] <= dims[1] + 1, n + dims)
    await p.screenshot({
      path: 'validation/v109/' + phase + '-' + n + '.jpg',
      quality: 89,
    })
    console.log(n)
  }
  await p.goto(url)
  await shot('welcome')
  await click('直接进入琴房')
  await shot('home')
  await p.setViewportSize({ width: 390, height: 844 })
  await shot('mobile')
  await p.setViewportSize({ width: 820, height: 1180 })
  await shot('portrait')
  await p.setViewportSize({ width: 1180, height: 820 })
  await click('演奏档案')
  await shot('history')
  await label('设置')
  await shot('settings')
  await label('关闭')
  await click('曲目图书馆')
  await p.locator('.albumTitle').first().click()
  await shot('detail')
  await click('开始学习')
  await p.locator('.journey').waitFor()
  await shot('lesson')
  await click('查看乐谱并尝试')
  await p.locator('.sheet svg').first().waitFor()
  await shot('score')
  await label('返回')
  await click('聆听演奏')
  await p.waitForTimeout(2200)
  await shot('listen')
  assert.deepEqual(errors, [])
} finally {
  await b.close()
}
