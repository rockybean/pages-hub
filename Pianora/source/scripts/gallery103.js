import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const b = await chromium.launch({
  executablePath: '/usr/bin/chromium',
  args: ['--no-sandbox'],
})
try {
  const p = await b.newPage({
    viewport: { width: 1180, height: 820 },
    ignoreHTTPSErrors: false,
  })
  const errors = []
  p.on('pageerror', (e) => {
    errors.push(e.message)
    console.error(e.message)
  })
  p.setDefaultTimeout(30000)
  await p.addInitScript(() => {
    window.asks = 0
    navigator.mediaDevices.getUserMedia = async () => {
      asks++
      throw Error('unexpected microphone')
    }
    window.plays = []
    const start = AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start = function (t = 0, ...args) {
      if (this.buffer.duration > 0.3)
        plays.push({ t, now: this.context.currentTime })
      return start.call(this, t, ...args)
    }
  })
  const label = (t) => p.getByLabel(t, { exact: true }).first().click(),
    click = (t) => p.getByText(t, { exact: true }).first().click()
  await p.goto(process.env.URL || 'http://127.0.0.1:8912/')
  await click('聆听钢琴音乐')
  async function check() {
    await p.locator('img.cover').nth(4).waitFor()
    const covers = await p.locator('img.cover').evaluateAll(async (a) =>
      Promise.all(
        a.map(async (x) => {
          await x.decode()
          const c = document.createElement('canvas')
          c.width = 90
          c.height = 120
          const g = c.getContext('2d')
          g.drawImage(x, 0, 0, 90, 120)
          return [
            x.alt,
            x.naturalWidth,
            x.naturalHeight,
            new Set(new Uint32Array(g.getImageData(0, 0, 90, 120).data.buffer))
              .size,
          ]
        }),
      ),
    )
    console.log(covers)
    assert.equal(covers.length, 5)
    assert(covers.every((a) => a[1] === 300 && a[2] === 400 && a[3] > 100))
  }
  await check()
  await p.reload()
  await check()
  for (const i of [0, 1, 2, 3, 4]) {
    await p.locator('.albumTitle').nth(i).click()
    const chapter = p.locator('button.entry')
    const name = await p.locator('.biography h1').innerText()
    assert.equal(await chapter.count(), [8, 9, 9, 12, 10][i])
    await chapter.first().click()
    await p.locator('article .motion').waitFor()
    await click('查看乐谱并尝试')
    await p.locator('.sheet .note').first().waitFor()
    assert((await p.locator('.manual .goal,.manual .lhs').count()) > 0)
    if (i > 2)
      await p.screenshot({
        path: 'validation/teaching/' + ['elise', 'minuet'][i - 3] + '.jpg',
        quality: 88,
      })
    await label('返回')
    await click('聆听演奏')
    await p.getByLabel('暂停播放').waitFor()
    await click('琴键欣赏')
    await p.locator('.manual .down').first().waitFor()
    assert(await p.evaluate(() => plays.length > 0))
    console.log(
      name,
      'lesson and listening keys',
      await p.locator('.manual .down').allTextContents(),
    )
    await label('暂停播放')
    await p.getByLabel('播放进度').focus()
    await p.keyboard.press('End')
    await p.keyboard.press('ArrowLeft')
    await click('乐谱欣赏')
    await p.locator('.concertSheet .note').first().waitFor()
    await click('封面欣赏')
    await click('图书馆')
  }
  assert.deepEqual(errors, [])
  assert.equal(await p.evaluate(() => asks), 0)
  await p.route('**/covers/star.svg*', (route) => route.abort())
  await p.reload()
  await p.locator('.backup').first().waitFor()
  assert.equal(await p.locator('.backup').first().textContent(), '小星星')
  console.log(
    '5 covers including reload, titled fallback, courses, keys and listening without mic passed',
  )
} finally {
  await b.close()
}
