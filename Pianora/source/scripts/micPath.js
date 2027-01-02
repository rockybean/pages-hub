// File-backed getUserMedia, production AudioWorklet and Worker. No injection
// of detector events. The last target is never filled in by the harness.
import { chromium } from 'playwright'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const url = process.env.URL || 'http://127.0.0.1:8950/'
const ids = process.env.PAIR ? ['star', 'ode'] : ['star', 'ode', 'bach']
const summary = []
for (const [i, id] of ids.entries()) {
  const b = await chromium.launch({
    executablePath: '/usr/bin/chromium',
    args: [
      '--no-sandbox',
      '--use-fake-device-for-media-stream',
      '--use-file-for-fake-audio-capture=/tmp/continuous-' + id + '.wav%noloop',
    ],
  })
  try {
    const p = await b.newPage({ viewport: { width: 1180, height: 820 } })
    const errors = []
    p.on('pageerror', (e) => errors.push(e.message))
    await p.context().grantPermissions(['microphone'], { origin: url })
    await p.goto(url)
    const click = (t) => p.getByText(t, { exact: true }).first().click()
    await click('直接进入琴房')
    await click('开始练琴')
    await p.getByText('打开', { exact: true }).nth(i).click()
    await p.locator('.inputChoice').waitFor()
    if ((await p.locator('.inputChoice').innerText()) === '屏幕钢琴') {
      await click('屏幕钢琴')
      await p.locator('article').getByText('实体钢琴', { exact: true }).click()
    }
    await click('听一听')
    await p.locator('.manual .down').first().waitFor({ timeout: 15000 })
    await click('暂停聆听')
    if (id === 'bach') {
      await click('更多')
      await p.getByLabel('模式', { exact: true }).selectOption('自适应')
    }
    await click('开始跟弹')
    await clickWait()
    async function clickWait() {
      const report = p.getByText('演奏报告', { exact: true })
      await p.getByText('暂停跟弹', { exact: true }).waitFor()
      const duration = [36, 44, 142][i]
      const first = await p.locator('header small').innerText()
      await p.waitForTimeout(1000)
      assert.equal(await p.locator('header small').innerText(), first)
      await report
        .waitFor({ timeout: (duration + 4) * 1000 })
        .catch(async () => {
          if (await p.getByText('暂停跟弹', { exact: true }).isVisible())
            await click('暂停跟弹')
        })
      await report.waitFor({ timeout: 3000 })
    }
    const result = await p.locator('article').innerText()
    const overview = result.split('专业分析')[0]
    console.log(id, overview)
    assert.match(overview, /麦克风/)
    const m = overview.match(/已匹配 (\d+) \/ (\d+) 组\s+错误 (\d+)/)
    assert(m)
    const row = {
      id,
      matched: +m[1],
      total: +m[2],
      wrong: +m[3],
      coverage: overview.match(/完成度 (\d+)%/)?.[1],
      pending: overview.match(/待确认 (\d+) 组/)?.[1],
    }
    const stored = async () =>
      p.evaluate(() =>
        JSON.parse(
          localStorage.getItem(
            location.pathname === '/' ? 'last' : 'pianora:last',
          ),
        ),
      )
    const before = await stored()
    await p.reload()
    await p.locator('.sheet svg').first().waitFor()
    await p.waitForTimeout(500)
    const after = await stored()
    assert.equal(after.id, id)
    assert.equal(after.bar, before.bar)
    assert.equal(after.savedIndex, before.savedIndex)
    assert.deepEqual(errors, [])
    summary.push({
      ...row,
      restoredBar: after.bar,
      restoredIndex: after.savedIndex,
    })
    fs.writeFileSync(
      process.env.PAIR
        ? 'validation/physical/browser-pair.json'
        : 'validation/physical/browser-path.json',
      JSON.stringify(summary, null, 2),
    )
  } finally {
    await b.close()
  }
}
