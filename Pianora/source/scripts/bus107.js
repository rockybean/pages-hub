// Inspect the browser output bus; no microphone access, data stays in memory.
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const b = await chromium.launch({
  executablePath: '/usr/bin/chromium',
  args: ['--no-sandbox'],
})
try {
  const p = await b.newPage({ viewport: { width: 1180, height: 820 } })
  p.setDefaultTimeout(18000)
  await p.addInitScript(() => {
    const old = AudioNode.prototype.connect
    window.peak = 0
    AudioNode.prototype.connect = function (node, ...args) {
      if (node === this.context.destination) {
        const a = this.context
        if (!window.tap) {
          const tap = (window.tap = a.createAnalyser())
          tap.fftSize = 16384
          const data = new Float32Array(tap.fftSize)
          old.call(tap, node)
          setInterval(() => {
            tap.getFloatTimeDomainData(data)
            for (const x of data)
              window.peak = Math.max(window.peak, Math.abs(x))
          }, 16)
        }
        return old.call(this, window.tap, ...args)
      }
      return old.call(this, node, ...args)
    }
  })
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  const url = process.env.URL || 'http://127.0.0.1:8956/'
  await p.goto(url)
  const click = (t) => p.getByText(t, { exact: true }).first().click(),
    label = (t) => p.getByLabel(t, { exact: true }).first()
  await label('设置').click()
  const set = (label, value) =>
    p
      .locator('.audioPanel input[aria-label="' + label + '"]')
      .evaluate((el, v) => {
        Object.getOwnPropertyDescriptor(
          HTMLInputElement.prototype,
          'value',
        ).set.call(el, v)
        el.dispatchEvent(new Event('input', { bubbles: true }))
      }, value)
  await click('专业音频诊断')
  const read = async (title) => {
    await p.waitForTimeout(1720)
    await p.evaluate(() => (window.peak = 0))
    await click(title)
    if (title === '音乐播放')
      await p
        .locator('.audioPanel [role=status]')
        .filter({ hasText: '试听中' })
        .waitFor({ timeout: 10000 })
    await p.waitForTimeout(790)
    return p.evaluate(() => window.peak)
  }
  await set('钢琴演奏', 1)
  const values = []
  for (const v of [1, 0.5, 0]) {
    await set('主音量', v)
    values.push(await read('钢琴单音'))
  }
  console.log('1 / .5 / 0', values)
  assert(
    values[0] > 0.1 &&
      values[1] < values[0] * 0.55 &&
      values[1] > values[0] * 0.25 &&
      values[2] < 0.0001,
  )
  await set('主音量', 1)
  for (const title of ['节拍器', '交互音效', '钢琴和弦', '音乐播放']) {
    const v = await read(title)
    console.log(title, v)
    assert(v > 0.0001 && v < 1)
  }
  await set('主音量', 0.56)
  await p.reload()
  await label('设置').click()
  assert.equal(
    await p.locator('input[aria-label="主音量"]').inputValue(),
    '0.56',
  )
  await label('关闭').click()
  await click('聆听钢琴音乐')
  await p.locator('.album').first().getByText('聆听').click()
  await label('暂停播放').waitFor()
  await click('图书馆')
  for (const width of [1180, 820, 390, 340]) {
    await p.setViewportSize({ width, height: 820 })
    await p.evaluate(() => scrollTo(0, document.body.scrollHeight))
    await p.waitForTimeout(460)
    const mini = await p.locator('.mini').boundingBox()
    const row = await p.locator('.album').last().boundingBox()
    console.log(width, mini, row)
    assert.ok(
      row.y + row.height <= mini.y &&
        (await p.evaluate(() => document.body.scrollWidth <= innerWidth)),
    )
    if (width === 1180 || width === 390)
      await p.screenshot({
        path: 'validation/v107/mini-' + width + '.jpg',
        quality: 86,
      })
  }
  await label('下一首').click()
  await p.locator('.currentTrack h2').getByText('欢乐颂').waitFor()
  await label('收起播放器').click()
  assert.deepEqual(errors, [])
} finally {
  await b.close()
}
