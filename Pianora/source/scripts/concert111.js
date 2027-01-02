import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const b = await chromium.launch({
  executablePath: '/usr/bin/chromium',
  args: ['--no-sandbox'],
})
try {
  const p = await b.newPage({ viewport: { width: 1180, height: 820 } })
  const err = []
  p.on('pageerror', (e) => {
    err.push(e)
    console.error(e)
  })
  await p.addInitScript(() => {
    let start = AudioBufferSourceNode.prototype.start
    window.sounds = 0
    window.capture = 0
    AudioBufferSourceNode.prototype.start = function (...a) {
      if (this.buffer?.duration > 0.5) sounds++
      return start.apply(this, a)
    }
    if (navigator.mediaDevices)
      navigator.mediaDevices.getUserMedia = () => {
        capture++
        return Promise.reject(Error('unexpected microphone'))
      }
  })
  await p.goto(process.env.URL || 'http://127.0.0.1:8981/')
  const click = (s) => p.getByText(s, { exact: true }).first().click()
  await click('聆听钢琴音乐')
  for (const i of [8, 9, 10, 11, 12, 13, 14, 15, 0, 1, 2, 3, 4, 5, 6, 7]) {
    await p.locator('.albumTitle').nth(i).click()
    await p.evaluate(() => {
      sounds = 0
    })
    await click('聆听演奏')
    await p.locator('.concert.sounding').waitFor()
    await click('琴键欣赏')
    await p.waitForFunction(
      () =>
        document.querySelector('audio[data-pianora]')?.currentTime > 0 &&
        document.querySelector('.pianoConcert .down'),
    )
    await click('乐谱欣赏')
    await p.locator('.concert svg .note').first().waitFor()
    await p.getByLabel('暂停播放', { exact: true }).click()
    assert.equal(await p.evaluate(() => capture), 0)
    console.log(i + 1, 'audio, keys, score & pause OK')
    await click('图书馆')
    if (i >= 8) {
      await p.locator('.albumTitle').nth(i).click()
      await p
        .locator('button.entry')
        .nth([8, 3, 7, 8, 10, 4, 7, 1][i - 8])
        .click()
      await click('学习动作')
      await p.locator('.stroke108').waitFor()
      await click('分段练习')
      await p.getByText('连弹本课', { exact: true }).waitFor()
      await p.getByLabel('关闭', { exact: true }).first().click()
      await p.getByLabel('返回', { exact: true }).first().click()
      await click('图书馆')
      console.log('section practice OK')
    }
  }
  assert.deepEqual(err, [])
} finally {
  await b.close()
}
