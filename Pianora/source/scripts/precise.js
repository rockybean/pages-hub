import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const b = await chromium.launch({
  executablePath: '/usr/bin/chromium',
  args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'],
})
try {
  const p = await b.newPage({ viewport: { width: 1180, height: 820 } })
  p.setDefaultTimeout(12000)
  p.on('response', (r) => {
    if (r.url().includes('mp3'))
      console.log(r.url(), r.status(), r.headers()['content-type'])
  })
  p.on('pageerror', (e) => {
    throw e
  })
  p.on('console', (m) => {
    if (m.type() === 'error') console.error(m.text().slice(0, 250))
  })
  await p.addInitScript(() => {
    const port = {
      name: 'Test input',
      state: 'connected',
      id: 'test',
      open: async () => {},
    }
    navigator.requestMIDIAccess = async () => ({
      inputs: new Map([[port.id, port]]),
    })
    let time = 1000
    window.press = (notes, velocity = 80, gap = 600) => {
      time += gap
      for (let n of notes)
        port.onmidimessage({
          data: [n === 0 ? 176 : 144, n || 64, velocity],
          timeStamp: time,
        })
    }
  })
  const click = (t) => p.getByText(t, { exact: true }).first().click()
  await p.goto(process.env.URL || 'http://localhost:5173/')
  await click('开始学习钢琴')
  await click('MIDI 连接')
  await click('继续')
  await click('精密校准')
  await click('连接 MIDI')
  await click('开始校准')
  const hit = async (keys, v = 75, gap = 600) => {
    await p.evaluate(([ks, v, gap]) => window.press(ks, v, gap), [keys, v, gap])
    await p.waitForTimeout(205)
  }
  await hit([48, 49])
  assert.equal(await p.locator('progress').getAttribute('value'), '0')
  await hit([48])
  assert.equal(await p.locator('progress').getAttribute('value'), '0')
  await hit([48])
  await hit([60])
  await hit([60])
  await hit([72])
  await hit([72])
  await hit([60])
  assert.equal(await p.locator('progress').getAttribute('value'), '3')
  await hit([60, 67])
  await hit([60, 67])
  await hit([60, 64, 67])
  await hit([60, 64, 67])
  for (const v of [35, 65, 100]) await hit([64], v)
  await hit([60])
  await hit([60], 75, 200)
  await hit([48, 60])
  await hit([60, 63, 67])
  await hit([67])
  assert.equal(await p.locator('progress').getAttribute('value'), '11')
  await hit([0, 67])
  await hit([72])
  for (let m = 21; m <= 108; m++) {
    await hit([m])
    const got = await p.locator('progress').getAttribute('value')
    assert.equal(+got, m - 21 + 14)
  }
  await click('开始练习')
  const cfg = await p.evaluate(() =>
    JSON.parse(
      localStorage.getItem(
        location.pathname === '/' ? 'config' : 'pianora:config',
      ),
    ),
  )
  assert(
    cfg.precision && cfg.calibrated && cfg.ranges.every((r) => r.count > 0),
  )
  console.log('MIDI precise calibration, wrong inputs, CC64, 88 keys passed')
} finally {
  await b.close()
}
