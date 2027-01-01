import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const b = await chromium.launch({
  executablePath: '/usr/bin/chromium',
  args: ['--no-sandbox'],
})
try {
  const p = await b.newPage({ viewport: { width: 1024, height: 768 } })
  p.on('pageerror', console.error)
  p.setDefaultTimeout(15000)
  await p.addInitScript(() => {
    const port = {
      name: 'Test device',
      state: 'connected',
      id: 'test',
      open: async () => {},
    }
    navigator.requestMIDIAccess = async () => ({
      inputs: new Map([[port.id, port]]),
    })
    window.testInput = (notes, t) => {
      for (const m of notes)
        port.onmidimessage({ data: [144, m, 74], timeStamp: t })
    }
    localStorage.setItem(
      location.pathname === '/' ? 'config' : 'pianora:config',
      JSON.stringify({
        calibrated: true,
        type: 3,
        spacing: 10,
        zoom: 1,
        speed: 75,
        auto: true,
        volume: 0.65,
        hint: true,
        feedback: true,
        tolerance: 100,
        motion: false,
      }),
    )
  })
  await p.goto(process.env.URL || 'http://localhost:5173/')
  const click = (s) => p.getByText(s, { exact: true }).first().click()
  await click('开始练琴')
  await click('打开')
  await p.getByLabel('练习声部').selectOption('右手')
  await click('更多')
  await p.getByLabel('模式', { exact: true }).selectOption('自适应')
  await click('开始跟弹')
  const status = () => p.locator('.status').innerText()
  await p.waitForTimeout(600)
  const start = await status()
  await p.waitForTimeout(1400)
  assert.equal(await status(), start)
  let time = 2000
  const hit = async (m, gap) => {
    time += gap
    await p.evaluate(([m, t]) => window.testInput([m], t), [m, time])
    await p.waitForTimeout(135)
    console.log(m, await status())
  }
  await hit(72, 700)
  assert.match(await status(), /八度错误/)
  await hit(60, 640)
  await hit(60, 540)
  await hit(67, 380)
  await hit(67, 310)
  await hit(68, 290)
  assert.match(await status(), /错误音高/)
  await hit(69, 590)
  await hit(69, 700)
  await hit(67, 4900)
  await hit(60, 900)
  await hit(60, 850)
  await hit(67, 660)
  await hit(67, 620)
  await click('暂停跟弹')
  const report = await p.locator('article').innerText()
  console.log(report.slice(0, 300))
  assert.match(report, /八度错误/)
  assert.match(report, /长停顿 1 次/)
  assert.match(report, /已匹配 11 /)
} finally {
  await b.close()
}
