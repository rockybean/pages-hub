import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const url = process.env.URL || 'http://127.0.0.1:8950/'
const browser = await chromium.launch({
  executablePath: '/usr/bin/chromium',
  args: ['--no-sandbox', '--use-fake-device-for-media-stream'],
})
try {
  const p = await browser.newPage()
  p.setDefaultTimeout(12000)
  await p.context().grantPermissions([], { origin: url })
  await p.goto(url)
  const click = (t) => p.getByText(t, { exact: true }).first().click()
  await click('开始学习钢琴')
  await click('立式钢琴')
  await click('继续')
  assert.equal(
    await p.evaluate(
      async () =>
        (await navigator.permissions.query({ name: 'microphone' })).state,
    ),
    'denied',
  )
  await click('启用麦克风')
  await p
    .getByText(/未获得权限/)
    .first()
    .waitFor()
  assert.doesNotMatch(
    await p.locator('body').innerText(),
    /正常监听|校准完成|环境检测结果/,
  )
  assert.equal(await p.getByLabel('输入设备').count(), 0)
  console.log('Permission denied, no active device or calibration')
} finally {
  await browser.close()
}
