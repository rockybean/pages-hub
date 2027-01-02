import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const site = process.env.URL || 'http://localhost:8887/'
const b = await chromium.launch({
  executablePath: '/usr/bin/chromium',
  args: ['--no-sandbox'],
})
try {
  const p = await b.newPage()
  p.setDefaultTimeout(13000)
  await p.route(site + 'shell', (r) =>
    r.fulfill({
      contentType: 'text/html',
      body: '<iframe width="960" height="700" src="./"></iframe>',
    }),
  )
  await p.addInitScript(() => {
    if (window === top) return
    const prefix = location.pathname === '/' ? '' : 'pianora:'
    localStorage.setItem(prefix + 'view', JSON.stringify('琴房'))
    localStorage.setItem(
      prefix + 'concert',
      JSON.stringify({
        mode: '单曲循环',
        id: 'ode',
        ids: ['ode', 'star'],
        fav: ['star'],
        recent: ['ode'],
        pos: 6,
        sleep: Date.now() + 7000,
      }),
    )
    Object.defineProperty(navigator, 'mediaSession', { value: undefined })
  })
  await p.goto(site + 'shell')
  const f = p.frames().find((x) => x !== p.mainFrame())
  const a = f.locator('audio[data-pianora]')
  assert(await a.evaluate((x) => x.paused))
  await f.locator('.mini .spin').click()
  await f.waitForFunction(
    () => document.querySelector('audio').currentTime > 6.1,
  )
  assert(await a.evaluate((x) => x.loop))
  await f.waitForFunction(() => document.querySelector('audio').paused)
  console.log(
    'iframe without Media Session: resumed old record on gesture, native loop flag, absolute deadline pause passed',
  )
  await f.locator('.mini .spin').click()
  await f.getByLabel('设置', { exact: true }).click()
  await f.getByText('检测播放兼容性').click()
  await f.getByText(/未检测到系统媒体接口/).waitFor()
  await f.getByLabel('允许后台播放').uncheck()
  await f.getByLabel('记忆上次聆听位置').uncheck()
  await f.evaluate(() => {
    Object.defineProperty(document, 'hidden', {
      value: true,
      configurable: true,
    })
    document.dispatchEvent(new Event('visibilitychange'))
    delete document.hidden
  })
  assert(await a.evaluate((x) => x.paused))
  const saved = await f.evaluate(() =>
    JSON.parse(
      localStorage.getItem(
        (location.pathname === '/' ? '' : 'pianora:') + 'concert',
      ),
    ),
  )
  assert.deepEqual(saved.fav, ['star'])
  assert.equal(saved.pos, 0)
  assert.equal(saved.id, null)
  assert.equal(saved.background, false)
  console.log(
    'preference pause via simulated visibility event, forget position, keep favorite passed',
  )
} finally {
  await b.close()
}
