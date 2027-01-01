import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const b = await chromium.launch({
  executablePath: '/usr/bin/chromium',
  args: ['--no-sandbox'],
})
try {
  const p = await b.newPage({
    viewport: { width: 1180, height: 820 },
    hasTouch: true,
  })
  p.setDefaultTimeout(8000)
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  await p.goto(process.env.URL || 'http://localhost:5173/')
  const click = (t) => p.getByText(t, { exact: true }).first().click()
  const label = (t) => p.getByLabel(t, { exact: true }).first().click()
  await click('直接进入琴房')
  await click('开始练琴')
  await click('打开')
  const pt = async (i) => {
    const a = await p.locator('.measure').nth(i).boundingBox()
    return { x: a.x + a.width / 2, y: a.y + a.height / 2 }
  }
  const a = await pt(1),
    z = await pt(3)
  await p.mouse.move(a.x, a.y)
  await p.mouse.down()
  await p.waitForTimeout(420)
  await p.mouse.move(z.x, z.y, { steps: 8 })
  await p.mouse.up()
  assert.match(await p.locator('.rangebar').innerText(), /2 – 4/)
  await click('循环所选')
  const verify = async () => {
    assert.match(await p.locator('header').innerText(), /第 2 \/ 12/)
    await click('更多')
    assert.equal(await p.locator('[aria-label=循环].on').count(), 1)
    await label('关闭')
  }
  await verify()
  await p.reload()
  await p.waitForSelector('.measure')
  await verify()
  for (const option of ['分页乐谱', '双行练习', '单行专注', '连续滚动']) {
    await click('更多')
    await click('专业辅助与音名设置')
    await p.getByLabel('阅读方式').selectOption(option)
    await label('关闭')
    await p.waitForTimeout(320)
    const lines = await p
      .locator('.system')
      .evaluateAll(
        (x) => x.filter((n) => getComputedStyle(n).opacity === '1').length,
      )
    if (option === '单行专注') assert.equal(lines, 1)
    if (option === '双行练习') assert.equal(lines, 2)
    await verify()
  }
  await label('返回')
  await click('演奏档案')
  assert.match(await p.locator('.home').innerText(), /第一份演奏报告/)
  await label('使用帮助')
  await label('关闭')
  await p.context().setOffline(true)
  await p.getByText(/网络已断开/).waitFor()
  await p.context().setOffline(false)
  await p.route('**/version.json', (r) =>
    r.fulfill({ json: { version: 'test-only' } }),
  )
  await p.evaluate(() => window.dispatchEvent(new Event('focus')))
  await p.getByText(/发现新版/).waitFor()
  assert.deepEqual(errors, [])
  console.log(
    'range selection, restore, 4 layouts, empty archive, help, offline and version notice passed',
  )
} finally {
  await b.close()
}
