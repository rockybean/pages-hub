import { chromium } from 'playwright'
import { zipSync, strToU8 } from 'fflate'
import fs from 'node:fs'
import { createRequire } from 'node:module'
import assert from 'node:assert/strict'
const { Midi } = createRequire(import.meta.url)('@tonejs/midi')
const midi = new Midi()
midi.addTrack().addNote({ midi: 60, time: 0, duration: 1 })
const xml = fs.readFileSync('public/scores/star.musicxml')
const zip = zipSync({
  'META-INF/container.xml': strToU8(
    '<container><rootfiles><rootfile full-path="music.xml"/></rootfiles></container>',
  ),
  'music.xml': xml,
})
const b = await chromium.launch({
  executablePath: '/usr/bin/chromium',
  args: ['--no-sandbox'],
})
try {
  const page = await b.newPage()
  page.on('pageerror', console.error)
  const url = process.env.URL || 'http://localhost:5173/'
  await page.goto(url)
  await page.evaluate(() =>
    localStorage.setItem(
      location.pathname === '/' ? 'config' : 'pianora:config',
      JSON.stringify({
        calibrated: true,
        spacing: 10,
        zoom: 1,
        speed: 75,
        auto: true,
        volume: 0.7,
        hint: true,
      }),
    ),
  )
  for (const [name, buffer] of [
    ['score.xml', xml],
    ['score.mxl', Buffer.from(zip)],
    ['score.mid', Buffer.from(midi.toArray())],
  ]) {
    await page.reload()
    await page
      .locator('input[type=file]')
      .setInputFiles({ name, mimeType: 'application/octet-stream', buffer })
    await page.waitForTimeout(1800)
    console.log(name, (await page.locator('body').innerText()).slice(-145))
    await page.getByText('开始跟弹').waitFor({ timeout: 10000 })
    if (!name.endsWith('mid'))
      assert.ok((await page.locator('.note use').count()) > 20)
  }
} finally {
  await b.close()
}
