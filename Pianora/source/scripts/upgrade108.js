import { chromium } from 'playwright'
import assert from 'node:assert/strict'
// Serve local production builds at one origin with Pages-style storage keys.
const b = await chromium.launch({
  executablePath: '/usr/bin/chromium',
  args: ['--no-sandbox'],
})
try {
  const p = await b.newPage({
    viewport: { width: 1180, height: 820 },
    hasTouch: true,
  })
  const errors = []
  p.on('pageerror', (e) => errors.push(e))
  p.setDefaultTimeout(16000)
  const base = 'http://127.0.0.1:8991/pages-hub/Pianora/'
  let port = 8990
  await p.route(base + '**', async (route) => {
    const r = await p.request.get(
      'http://127.0.0.1:' +
        port +
        '/' +
        route.request().url().slice(base.length),
    )
    await route.fulfill({ response: r })
  })
  const click = (t) => p.getByText(t, { exact: true }).first().click()
  const label = (t) => p.getByLabel(t, { exact: true }).first().click()
  const read = () =>
    p.evaluate(
      () =>
        new Promise((resolve, reject) => {
          const r = indexedDB.open('pianora')
          r.onsuccess = () => {
            const q = r.result
              .transaction('library')
              .objectStore('library')
              .get('reports')
            q.onsuccess = () => resolve(q.result)
            q.onerror = () => reject(q.error)
          }
        }),
    )
  await p.goto(base)
  await click('直接进入琴房')
  await click('开始练琴')
  await click('打开')
  await click('开始跟弹')
  await p.waitForTimeout(500)
  const r = await p.locator('[data-note="60"]').boundingBox()
  await p.touchscreen.tap(r.x + r.width / 2, r.y + r.height * 0.8)
  await p.waitForTimeout(360)
  await click('暂停跟弹')
  await p.getByText('演奏报告', { exact: true }).waitFor()
  await label('关闭')
  await label('返回')
  await click('演奏档案')
  const rows = await read()
  assert.equal(rows[0].version, '1.0.9')
  const last = await p.evaluate(() => localStorage.getItem('pianora:last'))
  port = 8991
  await p.reload()
  await click('个人能力档案')
  await p.getByText(/已保存 1 次练习/).waitFor()
  assert.deepEqual(await read(), rows)
  assert.equal(
    await p.evaluate(() => localStorage.getItem('pianora:last')),
    last,
  )
  await click('琴房')
  await click('继续学习')
  await p.locator('.sheet svg').first().waitFor()
  await label('返回')
  await label('设置')
  assert.match(await p.locator('article').innerText(), /1.1.0 · 琴序新纪元/)
  assert.deepEqual(errors, [])
  console.log(
    'V109 practice restored on V110 with unchanged IDB record and saved position',
  )
} finally {
  await b.close()
}
