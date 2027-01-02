import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const [phase, url] = process.argv.slice(2),
  b = await chromium.launch({
    executablePath: '/usr/bin/chromium',
    args: ['--no-sandbox'],
  })
const result = {}
try {
  const p = await b.newPage()
  p.setDefaultTimeout(20000)
  p.on('pageerror', (err) => console.log(err))
  p.on('response', (r) => {
    if (!r.ok()) console.log(r.status(), r.url())
  })
  await p.goto(url)
  await p.getByText('聆听钢琴音乐', { exact: true }).click()
  await p
    .locator('.album')
    .nth(phase === 'before' ? 12 : 12)
    .waitFor()
  for (const [width, height] of [
    [1180, 820],
    [820, 1180],
    [1520, 960],
    [390, 844],
    [340, 710],
  ]) {
    await p.setViewportSize({ width, height })
    await p.mouse.move(1, 1)
    await p.evaluate(() => document.fonts.ready)
    await p.waitForTimeout(420)
    const boxes = await p.locator('.album').evaluateAll((items) =>
      items.map((el) => {
        const {
          width: w,
          height: h,
          top: y,
          left: x,
        } = el.getBoundingClientRect()
        const rel = (node) => {
          const b = node.getBoundingClientRect()
          return [
            Math.round(b.x - x),
            Math.round(b.y - y),
            Math.round(b.width),
            Math.round(b.height),
          ]
        }
        return {
          x,
          y,
          w,
          h,
          cover: rel(el.querySelector('.albumTitle').firstElementChild),
          text: ['h2', 'em', 'p', '.line'].map(
            (s) => rel(el.querySelector(s))[1],
          ),
          controls: Array.from(el.querySelectorAll('.line button'), rel),
          overflow: el.scrollWidth - el.clientWidth,
        }
      }),
    )
    console.log(
      width,
      JSON.stringify(boxes[0]),
      boxes.map((i) => i.h),
    )
    result[width] = boxes
    const path = 'validation/v109/' + phase + '-' + width + '.jpg'
    if (width === 1180) {
      await p.evaluate(() => scrollTo(0, 0))
      await p.waitForTimeout(450)
      await p.screenshot({
        path: path.replace('.jpg', '-viewport.jpg'),
        quality: 90,
      })
    }
    const sheet = await p.addStyleTag({
      content: 'nav,.masthead{visibility:hidden!important}',
    })
    await p
      .locator('.shelf')
      .first()
      .screenshot({ path, quality: 91, animations: 'disabled' })
    await sheet.evaluate((el) => el.remove())
    if (phase === 'after') {
      assert.equal(boxes.length, 13)
      for (const r of boxes) {
        const { x, y, ...geom } = r
        assert.equal(r.h, boxes[0].h)
        assert.ok(Math.abs(r.w - boxes[0].w) < 1)
        assert.deepEqual(r.cover, boxes[0].cover)
        assert.deepEqual(r.text, boxes[0].text)
        assert.ok(
          !r.overflow &&
            r.controls.every(
              ([left, top, w, h]) =>
                left >= 0 && top + h <= r.h + 1 && w >= 44 && h >= 44,
            ),
        )
        assert.ok(
          !boxes.some(
            (o) =>
              o !== r &&
              Math.abs(o.x - x) < r.w - 1 &&
              Math.abs(o.y - y) < r.h - 1,
          ),
        )
      }
      const last = boxes.filter((r) => r.y === boxes.at(-1).y)
      assert.ok(Math.abs(last[0].x + last.at(-1).x + last.at(-1).w - width) < 3)
    }
  }
  fs.writeFileSync(
    'validation/v109/' + phase + '-layout.json',
    JSON.stringify(result),
  )
} finally {
  await b.close()
}
