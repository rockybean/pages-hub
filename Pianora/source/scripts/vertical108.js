import { chromium } from 'playwright'
import { VerovioToolkit } from 'verovio/esm'
import create from 'verovio/wasm'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const tk = new VerovioToolkit(await create())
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
        tolerance: 100,
        motion: false,
      }),
    )
  })
  await p.goto(process.env.URL || 'http://localhost:5173/')
  for (const [i, key] of [
    'star',
    'ode',
    'bach',
    'elise',
    'minuet',
    'farmer',
    'arabesque',
    'moonlight',
    'minor',
    'melody',
    'candour',
    'rain',
    'turca',
    'leaf',
    'dream',
    'sonata',
  ].entries()) {
    if (i === 0) await p.getByText('开始练琴').click()
    await p.getByText('打开', { exact: true }).nth(i).click()
    await p.getByText('开始跟弹').click()
    await p.waitForTimeout(350)
    tk.loadData(fs.readFileSync('public/scores/' + key + '.musicxml', 'utf8'))
    const { tracks, header } = tk.renderToMIDIJson()
    const groups = {}
    for (const n of tracks.flatMap((t) => t.notes)) {
      ;(groups[n.ticks] ??= []).push(n.midi)
    }
    await p.evaluate(
      async ([chords, ppq]) => {
        for (const [q, keys] of Object.entries(chords)) {
          window.testInput([...new Set(keys)], 1000 + (q / ppq) * 1000)
          if (q % 480 === 0) await new Promise((r) => setTimeout(r, 25))
        }
      },
      [groups, header.ppq],
    )
    await p.getByText('演奏报告', { exact: true }).waitFor()
    const result = await p.locator('article').innerText()
    console.log(key, result.slice(0, 180))
    assert.ok(result.includes('完成度 100%') && result.includes('错误 0 次'))
    await p.getByLabel('关闭').click()
    await p.getByLabel('返回').click()
  }
} finally {
  await b.close()
}
