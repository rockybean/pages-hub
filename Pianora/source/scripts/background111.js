import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const b = await chromium.launch({
  executablePath: '/usr/bin/chromium',
  headless: false,
  args: ['--ozone-platform=headless', '--no-sandbox', '--mute-audio'],
  ignoreDefaultArgs: [
    '--disable-background-timer-throttling',
    '--disable-renderer-backgrounding',
    '--disable-backgrounding-occluded-windows',
  ],
})
try {
  const url = process.env.URL || 'http://localhost:8887/'
  const ctx = await b.newContext()
  const pages = []
  async function tab(p) {
    const t = ctx.waitForEvent('page')
    await p.evaluate(() => window.open('about:blank', '_blank'))
    return await t
  }
  for (const loop of [false, true]) {
    const p = pages.length ? await tab(pages[0]) : await ctx.newPage()
    p.on('pageerror', console.error)
    p.on('console', (m) => {
      if (m.text().includes('check111'))
        console.log(loop ? 'loop' : 'list', m.text())
    })
    p.setDefaultTimeout(10000)
    await p.addInitScript((loop) => {
      const prefix = location.pathname === '/' ? '' : 'pianora:'
      localStorage.setItem(prefix + 'view', JSON.stringify('琴房'))
      localStorage.setItem(
        prefix + 'concert',
        JSON.stringify({
          mode: loop ? '单曲循环' : '顺序播放',
          id: 'star',
          ids: ['star', 'ode', 'farmer', 'arabesque', 'leaf', 'melody'],
        }),
      )
      window.results = []
      for (const e of [
        'playing',
        'ended',
        'seeked',
        'pause',
        'error',
        'visibilitychange',
      ])
        document.addEventListener(
          e,
          (ev) => {
            const a = document.querySelector('audio[data-pianora]')
            if (!a || (ev.target !== a && e !== 'visibilitychange')) return
            const row = [
              e,
              document.visibilityState,
              a.currentSrc.split('/').at(-1),
              +a.currentTime.toFixed(2),
              Date.now(),
            ]
            results.push(row)
            console.log('check111', JSON.stringify(row))
          },
          true,
        )
    }, loop)
    await p.goto(url)
    await p.locator('.mini .spin').click()
    await p.waitForFunction(
      () => document.querySelector('audio').currentTime > 0.2,
    )
    await (
      await ctx.newCDPSession(p)
    ).send('Emulation.setFocusEmulationEnabled', { enabled: false })
    pages.push(p)
  }
  const other = await tab(pages.at(-1))
  await other.bringToFront()
  await other.waitForTimeout(900)
  console.log(
    'hidden?',
    await Promise.all(pages.map((p) => p.evaluate(() => document.hidden))),
  )
  for (const p of pages) assert(await p.evaluate(() => document.hidden))
  await Promise.all(
    pages.map(async (p, i) => {
      await p.waitForFunction(
        (i) =>
          results.filter(
            (x) => x[1] === 'hidden' && x[0] === (i ? 'seeked' : 'ended'),
          ).length >= (i ? 3 : 5),
        i,
        { timeout: 295000, polling: 1000 },
      )
      await p.waitForTimeout(1500)
      const rows = await p.evaluate(() => window.results)
      console.log('passed', i, JSON.stringify(rows))
      if (!i)
        assert.deepEqual(
          rows.filter((x) => x[0] === 'ended').map((x) => x[2]),
          ['star.mp3', 'ode.mp3', 'farmer.mp3', 'arabesque.mp3', 'leaf.mp3'],
        )
    }),
  )
  await pages[0].bringToFront()
  await pages[0].waitForFunction(
    () =>
      document.querySelector('.mini strong').textContent === '旋律' &&
      document.querySelector('audio').currentTime > 1,
  )
  console.log('restored', b.version())
} finally {
  await b.close()
}
