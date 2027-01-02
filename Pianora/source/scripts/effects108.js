import assert from 'node:assert/strict'
import { chromium } from 'playwright'
const browser = await chromium.launch({
  executablePath: '/usr/bin/chromium',
  args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'],
})
try {
  const page = await browser.newPage()
  const url = process.argv[2] || 'http://localhost:8982/'
  await page.goto(url + 'mark.svg')
  const levels = await page.evaluate(async (base) => {
    const { context, loadPiano, sound, configureAudio } = await import(
      base + 'audio.js'
    )
    const { gesture, gestures } = await import(base + 'soundscape.jsx')
    configureAudio({ uiVol: 0.7, master: 1, volume: 1, tick: 0.7 })
    const ac = context()
    await ac.resume()
    const analyzer = ac.createAnalyser()
    analyzer.fftSize = 8192
    const old = AudioNode.prototype.connect
    let wired = false
    AudioNode.prototype.connect = function (other, ...args) {
      if (!wired && other === ac.destination) {
        wired = true
        old.call(this, analyzer)
      }
      return old.call(this, other, ...args)
    }
    const wait = (ms) => new Promise((r) => setTimeout(r, ms))
    const result = {}
    const record = (k) => {
      const samples = new Float32Array(8192)
      analyzer.getFloatTimeDomainData(samples)
      result[k] = Math.max(...samples.map(Math.abs))
    }
    for (const k of Object.keys(gestures)) {
      await wait(270)
      gesture(k, 0.7)
      await wait(135)
      record(k)
    }
    const n = { m: 67, vel: 0.68 }
    await loadPiano([n])
    for (const tone of ['音乐会', '温暖', '柔和']) {
      await wait(550)
      sound({ ...n, tone }, ac.currentTime, 0.1)
      await wait(139)
      record(tone)
    }
    return result
  }, url)
  console.log(levels)
  assert.equal(Object.keys(levels).length, 19)
  assert.ok(Object.values(levels).every((x) => x > 0 && x < 1))
  assert.equal(new Set(Object.values(levels)).size, 19)
} finally {
  await browser.close()
}
