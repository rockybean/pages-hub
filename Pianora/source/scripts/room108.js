import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { execFileSync } from 'node:child_process'
import lib from '@tonejs/midi'
const { Midi } = lib
const b = await chromium.launch({
  executablePath: '/usr/bin/chromium',
  args: [
    '--no-sandbox',
    '--use-fake-device-for-media-stream',
    '--use-file-for-fake-audio-capture=/tmp/room108.wav',
  ],
})
const base = process.env.URL || 'http://127.0.0.1:8981/',
  old = process.env.BEFORE || 'http://127.0.0.1:8980/'
execFileSync('ffmpeg', [
  '-v',
  'error',
  '-y',
  '-stream_loop',
  '5',
  '-i',
  'public/audio/C4v8.mp3',
  '-t',
  '1',
  '-ac',
  '1',
  '-ar',
  '48000',
  '-af',
  'adelay=620',
  '/tmp/room108.wav',
])
const pdf = await b.newPage()
await pdf.setContent(
  '<main style="break-after:page">Practice 1</main><h1>Practice 2</h1>',
)
const file = await pdf.pdf()
await pdf.close()
const p = await b.newPage({
  viewport: { width: 1180, height: 820 },
  hasTouch: true,
})
let errs = []
p.on('pageerror', (e) => {
  errs.push(e.message)
  console.log(e.message)
})
p.setDefaultTimeout(9000)
await p.addInitScript(() => {
  const orig = AudioBufferSourceNode.prototype.start
  window.starts = []
  AudioBufferSourceNode.prototype.start = function (t, ...rest) {
    window.starts.push({
      t,
      len: this.buffer?.length,
      rate: this.playbackRate.value,
    })
    return orig.call(this, t, ...rest)
  }
})
const text = (t) => p.getByText(t, { exact: true }).first(),
  click = (t) => text(t).click(),
  wait = (n) => p.waitForTimeout(n),
  shot = async (n) => {
    await wait(300)
    const w = await p.evaluate(() => document.body.scrollWidth - innerWidth)
    assert.ok(w <= 1, n + ' overflow ' + w)
    await p.screenshot({ path: 'validation/v111/' + n + '.jpg', quality: 88 })
  }
const key = p.locator('[data-note="60"]')
async function enter(url, prefix) {
  await p.goto(url)
  await click('直接进入琴房')
  await click('开始练琴')
  await shot(prefix + '-room')
  await click('屏幕钢琴 · 自由弹奏')
  await key.waitFor()
  await p.waitForLoadState('networkidle')
  await shot(prefix + '-performance')
  const r = await key.boundingBox()
  await p.mouse.move(r.x + r.width * 0.5, r.y + r.height * 0.8)
  await p.mouse.down()
  await shot(prefix + '-pressed')
  await p.mouse.up()
}
try {
  if (process.env.BEFORE) await enter(old, 'before')
  await enter(base, 'after')
  await click('开始录音')
  await key.click({ position: { x: 6, y: 158 } })
  await wait(220)
  await click('暂停录音')
  await wait(500)
  await click('继续录音')
  await click('延音')
  await key.click({ position: { x: 6, y: 158 } })
  await wait(300)
  await click('延音')
  await click('停止录音')
  await text('已保存至演奏录音').waitFor()
  await p.locator('.recital button').first().click()
  await click('演奏录音')
  await click('打开录音')
  const len = () => p.evaluate(() => starts.filter((e) => e.len > 20000).length)
  const start = await len()
  await click('回放演奏')
  await wait(1600)
  assert.equal((await len()) - start, 2)
  await shot('take')
  const download = p.waitForEvent('download')
  await click('导出 MIDI')
  const d = await download
  const bytes = fs.readFileSync(await (await d).path()),
    parsed = new Midi(bytes)
  assert.deepEqual(
    parsed.tracks[0].notes.map((n) => n.midi),
    [60, 60],
  )
  assert.ok(parsed.tracks[0].controlChanges[64].length >= 2)
  console.log('record, pause, playback and MIDI with pedal OK')
  await click('自由琴房')
  await click('专业节拍器')
  await click('开始节拍')
  await wait(3500)
  await shot('pulse')
  const beats = await p.evaluate(() =>
    starts
      .filter(
        (e) =>
          (e.len > 0 && Math.abs(e.len / 48000 - 0.064) < 0.0001) ||
          Math.abs(e.len / 44100 - 0.064) < 0.0001,
      )
      .map((e) => e.t),
  )
  console.log('audio beat times', beats)
  assert.ok(beats.length >= 4)
  for (let i = 1; i < beats.length; i++)
    assert.ok(Math.abs(beats[i] - beats[i - 1] - 60 / 76) < 0.001)
  await click('停止节拍')
  await click('自由琴房')
  const filePick = p.locator('input[type=file]')
  await filePick.setInputFiles({
    name: 'exercise.pdf',
    mimeType: 'application/pdf',
    buffer: file,
  })
  await p.locator('.paperView canvas').waitFor()
  await p.waitForFunction(
    () => document.querySelector('.paperView canvas')?.width > 300,
  )
  await click('下一页')
  await click('标记练习页')
  await click('放大')
  await shot('pdf')
  await p.getByLabel('关闭', { exact: true }).first().click()
  await click('我的乐谱')
  await click('阅读')
  await text('第 2 页').waitFor()
  await p.getByLabel('关闭', { exact: true }).first().click()
  console.log('PDF read, position and bookmark OK')
  await click('自由琴房')
  const midi = new Midi()
  for (const n of [55, 68])
    midi.addTrack().addNote({ midi: n, time: 0, duration: 0.4, velocity: 0.55 })
  await filePick.setInputFiles({
    name: 'tracks.mid',
    mimeType: 'audio/midi',
    buffer: Buffer.from(midi.toArray()),
  })
  await text('开始跟弹').waitFor()
  await p.getByLabel('返回', { exact: true }).first().click()
  await p.getByLabel('音轨').selectOption('1')
  await wait(500)
  await click('打开')
  await text('开始跟弹').waitFor()
  console.log(
    'MIDI selected track',
    (await p.locator('.sheet').innerText()).slice(-100),
  )
  assert.match(await p.locator('.sheet').innerText(), /G♯4/)
  await p.getByLabel('返回', { exact: true }).first().click()
  await p.context().grantPermissions(['microphone'], { origin: base })
  await click('音高检测')
  await click('启用麦克风')
  await p.waitForFunction(
    () => document.querySelector('.dial108 .pulseNum')?.innerText === 'C4',
  )
  await shot('pitch')
  await click('自由琴房')
  await click('屏幕钢琴 · 自由弹奏')
  await p.getByLabel('输入方式').selectOption('mic')
  await click('连接设备')
  await text('断开设备').waitFor()
  await click('开始录音')
  await wait(1300)
  await shot('mic-take')
  assert.ok(
    await p
      .locator('canvas')
      .evaluate((c) =>
        c.getContext('2d').getImageData(0, 0, 512, 60).data.some(Boolean),
      ),
  )
  await click('停止录音')
  await text('已保存至演奏录音').waitFor()
  await p.locator('.recital button').first().click()
  await click('演奏录音')
  await click('打开录音')
  await p.locator('audio[controls]').evaluate((a) => a.play())
  await wait(500)
  assert.ok(
    await p.locator('audio[controls]').evaluate((a) => a.currentTime > 0.1),
  )
  console.log('file mic C4, waveform, MediaRecorder and replay OK')
  await click('自由琴房')
  for (const [width, height] of [
    [820, 1180],
    [390, 844],
    [1180, 820],
  ]) {
    await p.setViewportSize({ width, height })
    await shot('room' + width)
    await click('屏幕钢琴 · 自由弹奏')
    await key.waitFor()
    await shot('screen' + width)
    await p.locator('.recital button').first().click()
  }
  assert.deepEqual(errs, [])
} catch (e) {
  console.log((await p.locator('body').innerText()).slice(-320))
  throw e
} finally {
  await b.close()
}
