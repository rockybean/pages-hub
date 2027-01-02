// Browser integration only. A deliberately wrong MIDI reference must
// never be substituted for the pitches from the test microphone.
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const url = process.env.URL || 'http://127.0.0.1:8950/'
const b = await chromium.launch({
  executablePath: '/usr/bin/chromium',
  args: [
    '--no-sandbox',
    '--use-fake-device-for-media-stream',
    '--use-file-for-fake-audio-capture=/tmp/continuous-star.wav%noloop',
  ],
})
try {
  const p = await b.newPage({ viewport: { width: 1180, height: 820 } })
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  p.setDefaultTimeout(15000)
  await p.context().grantPermissions(['microphone'], { origin: url })
  await p.addInitScript(() => {
    const port = Object.assign(new EventTarget(), {
      state: 'connected',
      name: '自动测试输入',
      id: 'test',
      open: async () => {},
    })
    navigator.requestMIDIAccess = async () => ({
      inputs: new Map([['test', port]]),
    })
    window.key = (m) =>
      port.dispatchEvent(
        Object.assign(new Event('midimessage'), { data: [144, m, 80] }),
      )
  })
  await p.goto(url)
  const click = (t) => p.getByText(t, { exact: true }).first().click()
  await p.getByLabel('设置', { exact: true }).click()
  await click('钢琴识别诊断')
  await click('连接设备')
  await click('用 MIDI 核对麦克风')
  await click('查找 MIDI 输入')
  await click('开始对照')
  await p.getByText('结束对照', { exact: true }).waitFor()
  await p.evaluate(() => key(21))
  await p.waitForFunction(
    () =>
      document.querySelector('.diagrow + .diagrow')?.innerText.includes('C4') ||
      document.querySelector('rect[data-midi="60"][fill="#64866d"]'),
  )
  await click('结束对照')
  await p.getByText('命中 0 / 1 音', { exact: true }).waitFor()
  console.log(await p.locator('.reference').innerText())
  assert.match(
    await p.locator('.reference').innerText(),
    /漏检 1 音\s+误报 [1-9]/,
  )
  await p.locator('.reference').scrollIntoViewIfNeeded()
  await p.screenshot({ path: 'validation/physical/reference.jpg' })
  await click('开始对照')
  await click('结束对照')
  await p.getByText(/未收到 MIDI 按键/).waitFor()
  assert.deepEqual(errors, [])
} finally {
  await b.close()
}
