import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const b = await chromium.launch({
  executablePath: '/usr/bin/chromium',
  args: ['--no-sandbox'],
})
try {
  const url = process.env.URL || 'http://localhost:8887/'
  const ctx = await b.newContext({ viewport: { width: 1180, height: 820 } })
  const p = await ctx.newPage()
  const issues = []
  p.on('pageerror', (e) => {
    issues.push(e.message)
    console.error(e.message)
  })
  p.setDefaultTimeout(13000)
  const click = (t) => p.getByText(t, { exact: true }).first().click()
  const label = (t) => p.getByLabel(t, { exact: true }).first().click()
  const shot = async (n) => {
    await p.waitForTimeout(400)
    await p.screenshot({ path: 'validation/v111/' + n + '.jpg', quality: 88 })
  }
  const play = () =>
    p.waitForFunction(
      () =>
        !document.querySelector('audio[data-pianora]').paused &&
        document.querySelector('audio').currentTime > 0.35,
    )
  await p.addInitScript(() => {
    window.calls = {}
    const set = navigator.mediaSession.setActionHandler.bind(
      navigator.mediaSession,
    )
    navigator.mediaSession.setActionHandler = (k, f) => {
      calls[k] = f
      set(k, f)
    }
    window.mic = 0
    navigator.mediaDevices.getUserMedia = async () => {
      mic++
      throw Error('Unexpected microphone')
    }
  })
  await p.goto(url)
  await click('聆听钢琴音乐')
  await click('聆听')
  await play()
  await shot('concert')
  const media = () =>
    p.evaluate(() => {
      const s = navigator.mediaSession,
        a = document.querySelector('audio')
      return [
        s.metadata.title,
        s.metadata.artist,
        s.metadata.artwork[0].src,
        a.currentTime,
        a.duration,
        a.paused,
        a.volume,
        a.muted,
      ]
    })
  console.log(await media())
  assert.equal((await media())[0], '小星星')
  await p.evaluate(() => calls.pause())
  await p.getByLabel('播放', { exact: true }).waitFor()
  await p.evaluate(() => calls.seekto({ seekTime: 8 }))
  assert.equal((await media())[3], 8)
  await p.evaluate(() => calls.play())
  await play()
  await p.evaluate(() => calls.nexttrack())
  await play()
  assert.equal((await media())[0], '欢乐颂')
  await p.evaluate(() => calls.previoustrack())
  await play()
  await p.locator('.concert .heart').click()
  await click('队列')
  await shot('queue')
  await click('清空队列')
  await click('加入队列')
  await click('下一首播放')
  await click('完成')
  assert(!(await media())[5])
  await label('下一首')
  await play()
  assert.equal((await media())[0], '欢乐颂')
  await click('队列')
  await click('播放收藏')
  await play()
  assert.equal((await media())[0], '小星星')
  await click('队列')
  await p.locator('dialog select').selectOption('end')
  await click('完成')
  await p.evaluate(() =>
    calls.seekto({ seekTime: document.querySelector('audio').duration - 0.45 }),
  )
  await p.waitForFunction(() => document.querySelector('audio').paused)
  await label('播放')
  await play()
  await p.evaluate(() => calls.seekto({ seekTime: 12 }))
  await click('图书馆')
  for (const [width, height] of [
    [1180, 820],
    [820, 1180],
    [390, 844],
    [320, 620],
    [844, 390],
  ]) {
    await p.setViewportSize({ width, height })
    await p.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
    await p.waitForTimeout(400)
    const a = await p.evaluate(() => {
      const mini = document.querySelector('.mini')
      const rect = mini.getBoundingClientRect()
      return [
        innerWidth,
        innerHeight,
        document.body.scrollWidth,
        document.querySelector('.album:last-child').getBoundingClientRect()
          .bottom,
        rect.top,
        mini.scrollWidth,
        mini.clientWidth,
      ]
    })
    console.log(a)
    assert(a[2] <= width + 1 && a[3] <= a[4] + 1 && a[5] <= a[6] + 1)
    await shot('mini-' + width)
    await p.locator('.mini strong').click()
    await shot('concert-' + width)
    assert(await p.evaluate(() => document.body.scrollWidth <= innerWidth + 1))
    const bounds = await p.evaluate(() => [
      document.querySelector('.controls111').getBoundingClientRect().bottom,
      document.querySelector('nav').getBoundingClientRect().top,
    ])
    console.log(width, bounds)
    assert(bounds[0] <= bounds[1] + 1)
    await click('图书馆')
  }
  await p.setViewportSize({ width: 1180, height: 820 })
  await label('设置')
  await click('检测播放兼容性')
  await p.locator('.mediaPrefs').scrollIntoViewIfNeeded()
  await shot('preferences')
  await p.getByLabel('默认播放模式').selectOption('随机播放')
  assert(!(await media())[5])
  await label('关闭')
  await p.reload()
  await p.locator('.mini').waitFor()
  assert(await p.evaluate(() => document.querySelector('audio').paused))
  await p.locator('.mini strong').click()
  assert(+(await p.getByLabel('播放进度').inputValue()) >= 12)
  await label('播放')
  await play()
  await p.waitForFunction(
    () => document.querySelector('audio').currentTime >= 12,
  )
  await p.getByLabel('播放音量').fill('0')
  assert((await media())[7])
  await p.getByLabel('播放音量').fill('0.5')
  assert(Math.abs((await media())[6] - 0.5 ** 1.35) < 0.001)
  assert.equal(await p.evaluate(() => mic), 0)
  await click('连接钢琴')
  assert(await p.evaluate(() => document.querySelector('audio').paused))
  await p.evaluate(() => calls.play())
  assert(await p.evaluate(() => document.querySelector('audio').paused))
  console.log('restoration, session handlers, volume and practice lock passed')
  await click('稍后连接钢琴')
  await click('曲目图书馆')
  await p.route('**/concert/ode.mp3', (r) => r.abort())
  await p.locator('.album').nth(1).getByText('聆听', { exact: true }).click()
  await p.getByText(/音乐载入中断/).waitFor()
  await p.unroute('**/concert/ode.mp3')
  await label('播放')
  await play()
  assert.deepEqual(issues, [])
  console.log('network retry passed')
} finally {
  await b.close()
}
