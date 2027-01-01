import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
execFileSync('ffmpeg', [
  '-loglevel',
  'error',
  '-y',
  '-stream_loop',
  '4',
  '-i',
  'public/audio/C4v8.mp3',
  '-t',
  '1.5',
  '-ac',
  '1',
  '-ar',
  '48000',
  '-af',
  'adelay=300',
  '/tmp/mic.wav',
])
const b = await chromium.launch({
  executablePath: '/usr/bin/chromium',
  args: [
    '--no-sandbox',
    '--use-fake-device-for-media-stream',
    '--use-file-for-fake-audio-capture=/tmp/' +
      (process.env.SEQUENCE ? 'sequence' : 'mic') +
      '.wav',
  ],
})
try {
  const page = await b.newPage()
  page.on('pageerror', console.error)
  page.on('console', (m) => console.log(m.text().slice(0, 180)))
  const url = process.env.URL || 'http://localhost:5173/'
  await page.context().grantPermissions(['microphone'], { origin: url })
  await page.goto(url)
  await page.getByText('下一步').click()
  await page.getByText('允许使用麦克风').click()
  if (process.env.SEQUENCE) {
    await page.getByText('开始校准').click({ timeout: 8500 })
    await page.getByText('进入琴房').click({ timeout: 20000 })
    await page.getByText('小星星', { exact: true }).first().click()
    await page.getByText('开始跟弹').waitFor()
    console.log('microphone calibration passed')
    await page.getByLabel('教学与范围').click()
    await page.getByLabel('保存下一次跟弹的麦克风录音').check()
    await page.getByLabel('关闭').click()
    await page.getByText('开始跟弹').click()
    await page.waitForTimeout(4800)
    await page.getByText('暂停跟弹').click()
    await page.waitForTimeout(500)
    await page.getByText('载入录音').click({ timeout: 5000 })
    await page.locator('audio').evaluate(async (el) => {
      await el.play()
    })
    await page.waitForTimeout(900)
    assert.ok(await page.locator('audio').evaluate((el) => el.currentTime > 0))
    console.log('recording replay passed')
  } else {
    await page.waitForTimeout(4500)
    console.log(await page.locator('body').innerText())
    assert.match(await page.locator('body').innerText(), /48000 Hz|44100 Hz/)
  }
  await page.context().clearPermissions()
  await page.context().grantPermissions([], { origin: url })
  await page.evaluate(() => localStorage.clear())
  await page.reload()
  await page.getByText('下一步').click()
  await page.getByText('允许使用麦克风').click()
  await page.getByText(/未获得权限/).waitFor({ timeout: 5000 })
  console.log('denied permission passed')
} finally {
  await b.close()
}
