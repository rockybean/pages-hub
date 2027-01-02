import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const b = await chromium.launch({
  executablePath: '/usr/bin/chromium',
  args: ['--no-sandbox'],
})
try {
  const p = await b.newPage({ viewport: { width: 1180, height: 820 } })
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  p.setDefaultTimeout(16000)
  const click = (t) => p.getByText(t, { exact: true }).first().click()
  await p.goto(process.env.URL || 'http://127.0.0.1:8991/')
  await click('聆听钢琴音乐')
  for (const [index, dir] of [
    [13, '向下'],
    [14, '向上'],
    [15, '向上'],
  ]) {
    await p.locator('.albumTitle').nth(index).click()
    await click('开始学习')
    const ui = p.locator('.ear110')
    await ui.locator('summary').click()
    await ui.getByText('同音', { exact: true }).click()
    assert.match(await ui.innerText(), /再听一次/)
    await ui.getByText(dir, { exact: true }).click()
    assert.match(await ui.innerText(), /听对了/)
    console.log(index + 1, await ui.locator('[role=status]').innerText())
    await p.screenshot({
      path: 'validation/v110/ear-' + index + '.jpg',
      quality: 86,
    })
    await click('查看乐谱并尝试')
    await p.locator('.sheet svg').first().waitFor()
    await p.getByLabel('返回', { exact: true }).first().click()
    await click('图书馆')
  }
  assert.deepEqual(errors, [])
} finally {
  await b.close()
}
