import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { paths } from '../foundations.js'
const b = await chromium.launch({
  executablePath: '/usr/bin/chromium',
  args: ['--no-sandbox'],
})
try {
  for (const [path, index, marker] of [
    [0, 5, '.fingerActive'],
    [0, 6, '.fingerActive'],
    [1, 3, 'text=下一指落下时，上一指再离开。'],
    [1, 4, '.motion'],
    [2, 5, '.pedalCue'],
  ]) {
    const p = await b.newPage({ viewport: { width: 820, height: 1180 } })
    const errors = []
    p.on('pageerror', (e) => errors.push(e.message))
    p.setDefaultTimeout(13000)
    const click = (t) => p.getByText(t, { exact: true }).first().click()
    await p.goto(process.env.URL || 'http://127.0.0.1:8956/')
    await click('聆听钢琴音乐')
    await click('专业课程')
    await click(paths[path])
    await p
      .locator('.path105 .studyLine')
      .nth(index)
      .getByText('学习', { exact: true })
      .click()
    await click('学习动作')
    await p.locator('.movement').locator(marker).first().waitFor()
    await click('下一动作')
    assert.equal(await p.locator('.movement .manual').count(), 1)
    assert.deepEqual(errors, [])
    console.log('passed', path, index)
    await p.close()
  }
} finally {
  await b.close()
}
