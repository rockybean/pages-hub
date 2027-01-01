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
  await p.addInitScript(() =>
    localStorage.setItem(
      location.pathname === '/' ? 'config' : 'pianora:config',
      JSON.stringify({ type: 3 }),
    ),
  )
  await p.goto(process.env.URL)
  if (await p.getByText('直接进入琴房').isVisible()) await click('直接进入琴房')
  await p.getByLabel('设置', { exact: true }).first().click()
  await click('音符识别测试')
  await click('连接设备')
  await p.getByText('断开设备', { exact: true }).waitFor()
  const sel = p.getByLabel('测试项目')
  assert.equal(await sel.locator('option').count(), 10)
  assert.equal(await p.getByLabel('定位琴键').locator('option').count(), 88)
  const hit = async (keys, v = 80) => {
    await p.evaluate(([keys, v]) => press(keys, v), [keys, v])
    await p.waitForTimeout(210)
  }
  await sel.selectOption('三音和弦')
  await hit([48, 52])
  await p.getByText('还需确认 G3').waitFor()
  await hit([60, 64, 67])
  await p.getByText('同时弹 C3、E3、G3').waitFor()
  await hit([48, 52, 55])
  await p.getByText('同时弹 C4、E4、G4').waitFor()
  await p.screenshot({ path: 'validation/teaching/lab.jpg' })
  await sel.selectOption('踏板余音')
  await hit([48, 55])
  await p
    .getByText(/未收到踏板按下/)
    .first()
    .waitFor()
  await hit([0], 127)
  await hit([48, 55])
  await p.getByText('同时弹 E4、G4').waitFor()
  await sel.selectOption('弱音与强音')
  await hit([60], 37)
  await hit([60], 87)
  await p.getByText('已到本项末尾').waitFor()
  console.log('Lab MIDI fixture tests passed')
} finally {
  await b.close()
}
