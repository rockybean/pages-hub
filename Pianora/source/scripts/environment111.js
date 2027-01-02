import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const [phase, url, wav] = process.argv.slice(2)
const browser = await chromium.launch({
  executablePath: '/usr/bin/chromium',
  args: [
    '--no-sandbox',
    '--use-fake-device-for-media-stream',
    '--use-file-for-fake-audio-capture=' + wav,
  ],
})
try {
  const p = await browser.newPage({
    viewport: { width: 1180, height: 820 },
    permissions: ['microphone'],
  })
  p.setDefaultTimeout(11000)
  p.on('pageerror', console.error)
  const click = (t) => p.getByText(t, { exact: true }).first().click()
  await p.goto(url)
  await click('开始学习钢琴')
  await click('立式钢琴')
  await click('继续')
  await click('启用麦克风')
  const btn = p.locator('.setup button.primary').last()
  if (phase === 'before') await p.waitForTimeout(3800)
  else await p.getByText('环境检测完成', { exact: true }).waitFor()
  await p.waitForTimeout(400)
  for (const [width, height] of [
    [1180, 820],
    [1024, 700],
    [820, 1180],
    [390, 750],
    [844, 390],
  ]) {
    await p.setViewportSize({ width, height })
    await p.waitForTimeout(280)
    if (width === 1180 || width === 390)
      await p.screenshot({
        path: 'validation/v111/' + phase + '-noise' + width + '.jpg',
      })
    const rect = await btn.boundingBox()
    console.log(
      width,
      height,
      rect.y + rect.height,
      await btn.isEnabled(),
      await p.locator('progress').first().getAttribute('value'),
    )
    if (phase !== 'before')
      assert.ok(
        rect.y + rect.height <= height &&
          rect.y >= 0 &&
          (await btn.isEnabled()),
      )
  }
  if (phase !== 'before') {
    await p.setViewportSize({ width: 1180, height: 820 })
    await click('详细检测信息')
    console.log(await p.locator('.roomData').innerText())
    await click('精密校准')
    await click('重新检测')
    await p.getByText('环境检测完成', { exact: true }).waitFor()
    await click('继续音高校准')
    await p.locator('.detect .path').waitFor()
    console.log('precision calibration entered')
    await p.reload()
    await click('立式钢琴')
    await click('继续')
    await click('启用麦克风')
    await p.getByText('环境检测完成', { exact: true }).waitFor()
    await p.locator('.detect .path').waitFor()
    console.log('auto advance passed')
  }
} finally {
  await browser.close()
}
