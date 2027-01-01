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
  p.on('pageerror', (e) => console.error(e))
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
    window.press = (notes, velocity = 80) => {
      time += 600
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
  await click('连接 MIDI')
  await click('开始校准')
  const press = (n, v) => p.evaluate(([n, v]) => window.press(n, v), [n, v])
  for (let n of [[48], [60], [72], [60, 67], [60, 64, 67]])
    for (let j = 0; j < 2; j++) {
      await press(n, 85)
      await p.waitForTimeout(210)
    }
  await click('开始练习')
  await click('开始练琴')
  await click('打开')
  await click('连接设备')
  await p.waitForTimeout(2600)
  console.log(
    await p
      .locator('body')
      .innerText()
      .then((t) => t.slice(0, 450)),
  )
  await p.screenshot({ path: '/tmp/s.png' })
  await click('聆听')
  await p.waitForTimeout(1600)
  console.log(await p.locator('body').innerText())
  await click('暂停聆听')
  await click('开始跟弹')
  await press([62])
  await p.waitForTimeout(240)
  await press([60, 48])
  await p.waitForTimeout(240)
  await press([60])
  await p.waitForTimeout(220)
  await click('暂停跟弹')
  console.log(await p.locator('article').innerText())
  assert.match(await p.locator('article').innerText(), /已匹配 2 /)
  await p.reload()
  await p.getByText(/全曲练习/).waitFor()
  console.log('progress restored')
} finally {
  await b.close()
}
