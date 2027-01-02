import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const b = await chromium.launch({
  executablePath: '/usr/bin/chromium',
  args: ['--no-sandbox'],
})
try {
  const p = await b.newPage({
    viewport: { width: 1180, height: 820 },
    hasTouch: true,
  })
  p.setDefaultTimeout(12500)
  const errors = []
  p.on('pageerror', (e) => {
    errors.push(String(e))
    console.error(e.message)
  })
  const url = process.env.URL || 'http://127.0.0.1:8912/'
  await p.addInitScript(() => {
    window.observed = []
    window.notes = []
    window.asked = 0
    window.level = 0
    const wire = AudioNode.prototype.connect
    AudioNode.prototype.connect = function (dst, ...args) {
      if (dst !== this.context.destination) return wire.call(this, dst, ...args)
      if (!window.out) {
        const a = (window.out = this.context.createAnalyser())
        a.fftSize = 2048
        wire.call(a, dst)
        const buf = new Float32Array(a.fftSize)
        setInterval(() => {
          a.getFloatTimeDomainData(buf)
          for (const x of buf) window.level = Math.max(level, Math.abs(x))
        }, 10)
      }
      return wire.call(this, out, ...args)
    }
    const start = AudioBufferSourceNode.prototype.start,
      emit = EventTarget.prototype.dispatchEvent
    AudioBufferSourceNode.prototype.start = function (...args) {
      const x = this.buffer.getChannelData(0)
      observed.push({
        rate: this.playbackRate.value,
        peak: x.slice(0, 12000).reduce((v, s) => Math.max(v, Math.abs(s)), 0),
        t: this.context.currentTime,
      })
      return start.apply(this, args)
    }
    EventTarget.prototype.dispatchEvent = function (e) {
      if (e.type === 'input' && e.detail?.source === 'screen')
        notes.push(e.detail)
      return emit.call(this, e)
    }
    navigator.mediaDevices.getUserMedia = async () => {
      asked++
      throw Error('unexpected microphone access')
    }
    localStorage.setItem(
      location.pathname === '/' ? 'config' : 'pianora:config',
      JSON.stringify({
        ui: false,
        basic: false,
        names: true,
        typing: true,
        motion: false,
      }),
    )
  })
  const click = (t) => p.getByText(t, { exact: true }).first().click(),
    label = (t) => p.getByLabel(t, { exact: true }).first().click(),
    key = (m) => p.locator('[data-note="' + m + '"]')
  const shot = async (t) => {
    await p.waitForTimeout(360)
    await p.screenshot({
      path: 'validation/v109/' + t + '.jpg',
      quality: 88,
    })
  }
  await p.goto(url)
  await click('直接进入琴房')
  await click('开始练琴')
  await click('屏幕钢琴 · 自由弹奏')
  await p.locator('.rail button').getByText('智能', { exact: true }).click()
  await p.waitForLoadState('networkidle')
  assert.equal(await p.locator('[data-note]').count(), 88)
  let played = await p.evaluate(async () => {
    let result = []
    for (const el of document.querySelectorAll('[data-note]')) {
      const r = el.getBoundingClientRect()
      if (
        document
          .elementFromPoint(r.left + r.width / 2, r.top + r.height * 0.8)
          ?.closest('[data-note]') !== el
      )
        throw Error('occluded ' + el.dataset.note)
      result.push([Number(el.dataset.note), el.textContent])
    }
    return result
  })
  for (const [m, n] of played) {
    assert.equal(
      n,
      ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'][
        m % 12
      ] +
        (Math.floor(m / 12) - 1),
    )
    const r = await key(m).boundingBox()
    await p.mouse.click(r.x + r.width / 2, r.y + r.height * 0.8)
  }
  await p.waitForFunction(() => observed.length >= 88)
  const [sounds, events] = await p.evaluate(() => [observed, notes])
  assert.equal(sounds.length, 88)
  for (let i = 0; i < 88; i++) {
    const m = i + 21
    assert.equal(events[2 * i].m, m)
    assert.equal(events[2 * i + 1].id, events[2 * i].id)
    assert(events[2 * i + 1].duration >= 0)
    assert(sounds[i].peak > 0)
    assert(
      Math.abs(Math.log2(sounds[i].rate) * 12 + Math.round(m / 3) * 3 - m) <
        0.0001,
    )
  }
  console.log(
    'A0–C8 labels, hit testing, event IDs, 88 nonempty sample starts and semitone playback rates passed',
  )
  await p.locator('.rail button').getByText('88 键', { exact: true }).click()
  const cdp = await p.context().newCDPSession(p)
  const chord = async (ms) => {
    const pts = await Promise.all(
      ms.map(async (m, i) => {
        const r = await key(m).boundingBox()
        return { x: r.x + r.width / 2, y: r.y + r.height * 0.8, id: i + 1 }
      }),
    )
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: pts,
    })
  }
  const release = () =>
    cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  const ten = Array.from({ length: 10 }, (_, i) => 57 + i)
  await p.waitForTimeout(630)
  await p.evaluate(() => {
    window.level = 0
    window.observed = []
  })
  await chord(ten)
  await p.waitForTimeout(320)
  const tenStats = await p.evaluate(() => ({
    peak: level,
    sources: observed.length,
    spread: observed.at(-1).t - observed[0].t,
  }))
  console.log(tenStats)
  assert.equal(tenStats.sources, 10)
  assert.ok(tenStats.peak > 0.001 && tenStats.peak < 1)
  assert.equal(await p.locator('.manual .down').count(), 10)
  await release()
  assert.equal(await p.locator('.manual .down').count(), 0)
  await p.waitForTimeout(650)
  await p.evaluate(() => (window.level = 0))
  await p.waitForTimeout(170)
  assert((await p.evaluate(() => level)) < 0.0001)
  console.log('Ten simultaneous touch events passed')
  await click('延音')
  await chord([60, 64, 67])
  assert.equal(await p.locator('.manual .down').count(), 3)
  await release()
  assert.equal(await p.locator('.decay').count(), 3)
  await click('延音')
  assert.equal(await p.locator('.decay').count(), 0)
  await p.keyboard.press('a')
  const from = await key(60).boundingBox(),
    to = await key(67).boundingBox()
  await p.mouse.move(from.x + 6, from.y + from.height * 0.8)
  await p.mouse.down()
  await p.mouse.move(to.x + 6, from.y + from.height * 0.8, { steps: 14 })
  await p.mouse.up()
  assert.deepEqual(
    await p.evaluate(() =>
      notes
        .filter((n) => !n.off && n.m)
        .slice(-5)
        .map((n) => n.m),
    ),
    [60, 62, 64, 65, 67],
  )
  console.log('three touches, hold, pedal, typing and slide passed')
  await p.locator('.recital button').first().click()
  await click('打开')
  await click('开始跟弹')
  await p.waitForTimeout(450)
  await chord([60])
  await release()
  await p.waitForTimeout(280)
  assert.match(await p.locator('.status').innerText(), /和弦缺音/)
  await chord([60, 48])
  await release()
  await p.waitForTimeout(230)
  assert.match(await p.locator('.status').innerText(), /已匹配/)
  await chord([60])
  await release()
  await p.waitForTimeout(130)
  await click('屏幕钢琴')
  await p.locator('article').getByText('实体钢琴', { exact: true }).click()
  assert.equal(await p.locator('.manual.live').count(), 0)
  const target = () =>
    p
      .locator('.manual .goal')
      .evaluateAll((xs) => xs.map((x) => x.dataset.note))
  assert.deepEqual(await target(), ['67'])
  await click('实体钢琴')
  await p.locator('article').getByText('屏幕钢琴', { exact: true }).click()
  assert.deepEqual(await target(), ['67'])
  for (const [width, height] of [
    [820, 1180],
    [390, 844],
    [320, 620],
    [844, 390],
    [1180, 820],
  ]) {
    await p.setViewportSize({ width, height })
    await p.waitForTimeout(700)
    const boxes = await p.evaluate(() =>
      ['header', '.sheet', '.status', '.manual', 'footer'].map((k) => {
        const r = document.querySelector(k).getBoundingClientRect()
        return [k, r.y, r.bottom, r.width]
      }),
    )
    console.log(width, height, boxes)
    assert(
      boxes.every(
        ([k, y, b, w], i) =>
          y >= -1 &&
          b <= height + 1 &&
          w <= width + 1 &&
          (!i || y >= boxes[i - 1][2] - 1),
      ),
    )
    assert.deepEqual(await target(), ['67'])
    if (width === 1180 || width === 390) await shot('playing-' + width)
  }
  assert.equal(await p.evaluate(() => asked), 0)
  assert.deepEqual(errors, [])
  console.log(
    'partial chord and input switching at third target, rotation and bounds passed',
  )
} finally {
  await b.close()
}
