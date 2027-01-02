import { chromium } from 'playwright'
import { writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const browser = await chromium.launch({
  executablePath: '/usr/bin/chromium',
  args: ['--no-sandbox'],
})
try {
  const p = await browser.newPage()
  await p.goto(process.env.URL || 'http://localhost:8945/mark.svg')
  const notes = await p.evaluate(async () => {
    window.__PIANORA__ = await (await fetch('/version.json')).json()
    const { works, score } = await import('/score.js')
    const { notes } = await score(
      works.find((w) => w.id === 'turca'),
      1000,
      { zoom: 1, spacing: 10 },
    )
    return notes.map(({ m, q, d, vel, hand, bar }) => ({
      m,
      q,
      d,
      vel,
      bar,
      right: hand === '右手',
    }))
  })
  assert.equal(notes.length, 2810)
  assert.equal(notes.at(-1).bar, 224)
  writeFileSync(process.argv[2], JSON.stringify(notes))
} finally {
  await browser.close()
}
