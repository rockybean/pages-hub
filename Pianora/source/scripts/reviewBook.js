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
  p.setDefaultTimeout(12000)
  await p.goto(process.env.URL || 'http://127.0.0.1:8950/')
  const click = (t) => p.getByText(t, { exact: true }).first().click()
  const last = () =>
    p.evaluate(() =>
      JSON.parse(
        localStorage.getItem(
          location.pathname === '/' ? 'last' : 'pianora:last',
        ),
      ),
    )
  await click('直接进入琴房')
  await click('开始练琴')
  await click('打开')
  await p.getByLabel('练习声部').selectOption('右手')
  await click('开始跟弹')
  await p.waitForTimeout(450)
  for (const n of [62, 62, 60, 60, 67]) {
    const r = await p.locator('.manual [data-note="' + n + '"]').boundingBox()
    await p.touchscreen.tap(r.x + r.width / 2, r.y + r.height * 0.84)
    await p.waitForTimeout(290)
  }
  await click('暂停跟弹')
  const stats = p.locator('.noteAnalysis')
  await stats.locator('summary').click()
  const details = await stats.innerText()
  console.log(details)
  assert.match(details, /匹配 3 音/)
  assert.match(details, /多出 2 音/)
  const before = await last()
  assert.equal(before.savedIndex, 3)
  await p.reload()
  await p.locator('.sheet svg').first().waitFor()
  await p.waitForTimeout(300)
  assert.equal((await last()).savedIndex, 3)
  await p.getByLabel('返回', { exact: true }).first().click()
  await click('演奏档案')
  await p.locator('.notebook').waitFor()
  assert.equal(await p.locator('.days button').count(), 7)
  await p.locator('.notebook summary').click()
  await p.setViewportSize({ width: 390, height: 844 })
  await p.waitForTimeout(500)
  assert(await p.evaluate(() => document.body.scrollWidth <= innerWidth))
  await p.screenshot({
    path: 'validation/physical/notebook.jpg',
    fullPage: false,
  })
  await p.locator('.notebook .entry').click()
  await p.locator('.sheet svg').first().waitFor()
  const loop = await last()
  console.log(loop)
  assert(
    loop.slow &&
      loop.savedLoop &&
      loop.bar === 1 &&
      loop.end === 1 &&
      loop.hand === '右手',
  )
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
