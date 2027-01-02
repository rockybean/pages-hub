import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { foundations } from '../foundations.js'
import fs from 'node:fs'
const b = await chromium.launch({
  executablePath: '/usr/bin/chromium',
  args: ['--no-sandbox'],
})
const url = process.env.URL || 'http://127.0.0.1:8972/'
const out = 'validation/v109/'
const reports = {}
try {
  for (const who of (process.env.WHO || 'beginner chord rhythm').split(' ')) {
    const p = await b.newPage({
      viewport: { width: 1180, height: 820 },
      hasTouch: true,
    })
    const errors = []
    p.on('pageerror', (e) => {
      console.log(e)
      errors.push(e)
    })
    p.setDefaultTimeout(18000)
    const click = (t) => p.getByText(t, { exact: true }).first().click()
    const shot = async (n) => {
      await p.waitForTimeout(450)
      await p.screenshot({ path: out + n + '.jpg', quality: 88 })
    }
    const cdp = await p.context().newCDPSession(p)
    async function play(keys) {
      const pts = await p.evaluate(
        (ms) =>
          ms.map((m, i) => {
            const k = document.querySelector('[data-note="' + m + '"]'),
              r = k.getBoundingClientRect()
            return { x: r.x + r.width / 2, y: r.y + r.height * 0.8, id: i + 1 }
          }),
        keys,
      )
      await cdp.send('Input.dispatchTouchEvent', {
        type: 'touchStart',
        touchPoints: pts,
      })
      await p.waitForTimeout(60)
      await cdp.send('Input.dispatchTouchEvent', {
        type: 'touchEnd',
        touchPoints: [],
      })
    }
    async function start() {
      await p.locator('.manual.live').waitFor()
      await click('开始跟弹')
      await p.getByText('暂停跟弹', { exact: true }).waitFor()
      await p.waitForTimeout(320)
    }
    const sum = async () => {
      await p.getByText('演奏报告', { exact: true }).waitFor()
      const s = await p.locator('article').innerText()
      console.log(who, s.slice(0, 145))
      return s
    }
    try {
      await p.goto(url)
      await click('直接进入琴房')
      await click('智能助教 · 可选评估')
      await click(who === 'beginner' ? '从未学习钢琴' : '具有一定钢琴基础')
      const row = (i) =>
        p.locator('.testRow').nth(i).locator('button').first().click()
      if (who === 'beginner') {
        await row(0)
        await click('听一听')
        await p.getByText('暂停聆听').waitFor()
        await p.getByText('听一听', { exact: true }).first().waitFor()
        assert.equal(await p.locator('article').count(), 0)
        for (const i of [0, 2, 3]) {
          await start()
          for (const ns of foundations[i].rows) {
            await play(ns)
            await p.waitForTimeout(145)
          }
          assert.match(await sum(), /跟弹通过/)
          if (i !== 3) await p.locator('.nextStep .advice').click()
        }
        await click('查看能力手账')
        await p.reload()
        await p.getByText(/已通过 3 \/ 3 项/).waitFor()
        assert.equal(await p.locator('.schedule').count(), 3)
        await shot('notebook')
        await p.locator('.schedule').first().getByText('延后一天').click()
        await p.locator('.schedule').first().getByText('跳过').click()
        await p.reload()
        await p.locator('.schedule').getByText('已跳过').waitFor()
        await p.locator('.schedule button').first().click()
        await p.locator('.manual.live').waitFor()
        assert.equal(await p.locator('.manual .goal,.manual span').count(), 0)
        console.log('Assessment, persisted reviews and no hints passed')
      } else {
        const isChord = who === 'chord'
        await row(isChord ? 6 : 3)
        await start()
        if (isChord) {
          for (let i = 0; i < 2; i++) {
            await play([60, 64])
            await p.waitForTimeout(260)
          }
          for (const notes of foundations[13].rows) {
            await play(notes)
            await p.waitForTimeout(250)
          }
        } else {
          const bpm = parseInt(await p.getByText(/BPM/).first().innerText())
          console.log('bpm', bpm)
          const base = Date.now() + (4 * 60000) / bpm - 320 + 355
          for (const [i, ns] of foundations[4].rows.entries()) {
            await p.waitForTimeout(
              Math.max(0, base + (i * 60000) / bpm - Date.now()),
            )
            await play(ns)
          }
        }
        const s = await sum()
        assert.match(s, isChord ? /和弦缺音/ : /节奏不稳/)
        await click('查看能力手账')
        await click('琴房')
        const task = p.locator('.todayRow .advice').first()
        reports[who] = await task.innerText()
        console.log(reports[who])
        assert.match(reports[who], isChord ? /逐键定位/ : /慢速跟拍|先把音弹稳/)
        await shot(who + '-advice')
        await task.click()
        await p.locator('.sheet svg,.sheet.studyStrip').first().waitFor()
        if (isChord) {
          await start()
          for (const m of [60, 64, 67]) {
            await play([m])
            await p.waitForTimeout(160)
          }
          assert.match(await sum(), /慢速连弹/)
        }
      }
      assert.deepEqual(errors, [])
    } catch (e) {
      console.error((await p.locator('body').innerText()).slice(0, 600))
      throw e
    } finally {
      await p.close()
    }
  }
  fs.writeFileSync(
    out + 'recommendations.json',
    JSON.stringify(reports, null, 2),
  )
} finally {
  await b.close()
}
