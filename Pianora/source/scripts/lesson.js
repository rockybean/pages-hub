import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import create from 'verovio/wasm'
import { VerovioToolkit } from 'verovio/esm'
import fs from 'node:fs'
const tk = new VerovioToolkit(await create())
tk.loadData(fs.readFileSync('public/scores/star.musicxml', 'utf8'))
const { tracks, header } = tk.renderToMIDIJson()
const b = await chromium.launch({
  executablePath: '/usr/bin/chromium',
  args: ['--no-sandbox'],
})
try {
  const p = await b.newPage({ viewport: { width: 1180, height: 820 } }),
    errors = []
  p.setDefaultTimeout(14000)
  p.on('pageerror', (e) => {
    errors.push(e.message)
    console.error(e)
  })
  await p.addInitScript(() => {
    const port = {
      name: 'Test device',
      state: 'connected',
      id: 'test',
      open: async () => {},
    }
    navigator.requestMIDIAccess = async () => ({
      inputs: new Map([['test', port]]),
    })
    let time = 500
    window.chord = (keys) => {
      time += 550
      keys.forEach((k) =>
        port.onmidimessage({ data: [144, k, 85], timeStamp: time }),
      )
    }
  })
  await p.goto(process.env.URL || 'http://127.0.0.1:8912/')
  const click = (t) => p.getByText(t, { exact: true }).first().click()
  const label = (t) => p.getByLabel(t, { exact: true }).first().click()
  const shot = async (n) => {
    await p.waitForTimeout(500)
    await p.screenshot({
      path: 'validation/teaching/after-' + n + '.jpg',
      quality: 88,
    })
  }
  const send = async (keys) => {
    await p.evaluate((ks) => window.chord(ks), keys)
    await p.waitForTimeout(190)
  }
  await click('开始学习钢琴')
  await click('MIDI 连接')
  await click('继续')
  await click('连接 MIDI')
  await click('开始校准')
  for (let i = 0; i < 3; i++) await send([49])
  assert.ok(await p.getByText('重测本组').isVisible())
  await click('重测本组')
  await send([48])
  await shot('calibration')
  await click('跳过本组')
  for (const notes of [[60], [72], [60, 67], [60, 64, 67]]) {
    await send(notes)
    await send(notes)
  }
  await click('查看详细报告')
  assert.equal(await p.getByText('完整校准完成').count(), 0)
  assert.match(await p.locator('body').innerText(), /低音区\s+0 音/)
  await click('重新检测异常音区')
  await send([48])
  await send([48])
  await p.getByText('完整校准完成').waitFor()
  await shot('verified')
  await click('开始练习')
  await click('曲目图书馆')
  await click('小星星')
  await click('重复音的起落')
  await p.getByText('聆听本段').waitFor()
  await shot('teaching')
  await click('聆听本段')
  await p.getByText('暂停聆听').waitFor()
  await p.getByText('尝试弹奏').waitFor({ timeout: 16000 })
  await click('尝试弹奏')
  const play = async (n, hand) => {
    await click('开始跟弹')
    await p.getByText('暂停跟弹').waitFor()
    await p.waitForTimeout(220)
    const events = {}
    for (const note of (hand ? [tracks[0]] : tracks).flatMap((t) => t.notes))
      if (note.ticks < header.ppq * n * 4)
        (events[note.ticks] ??= []).push(note.midi)
    for (const ns of Object.values(events)) await send(ns)
    await p.getByText('演奏报告', { exact: true }).waitFor()
    assert.match(await p.locator('article').innerText(), /跟弹通过/)
    await label('关闭')
  }
  await play(1, true)
  await p.reload()
  await p.getByText(/重复音的起落 · 第/).waitFor()
  await label('返回')
  await click('双手慢合')
  await click('查看乐谱并尝试')
  await play(12, false)
  await label('返回')
  await click('专业课程')
  assert.equal(await p.locator('.studies button').count(), 10)
  await click('踏板')
  await click('查看乐谱并尝试')
  await label('教学与范围')
  await p.locator('[name=a]').fill('12')
  await p.locator('[name=b]').fill('15')
  await click('应用')
  await click('更多')
  await p.getByLabel('模式', { exact: true }).selectOption('自适应')
  await click('更多')
  await label('循环')
  await label('关闭')
  await p.getByText(/BPM/).first().click()
  await click('65%')
  await label('关闭')
  await p.setViewportSize({ width: 820, height: 1180 })
  await p.waitForTimeout(600)
  assert.match(await p.locator('header').innerText(), /12 \/ 35/)
  await label('全屏')
  await label('全屏')
  assert.match(await p.locator('header').innerText(), /12 \/ 35/)
  assert.deepEqual(errors, [])
  console.log(
    'partial, retry, calibration report, guided listening, right hand, two hands, chapter restore, 10 studies and loops passed',
  )
} finally {
  await b.close()
}
