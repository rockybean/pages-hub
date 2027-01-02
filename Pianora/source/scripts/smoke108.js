import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { foundations, paths } from '../foundations.js'
const b = await chromium.launch({
  executablePath: '/usr/bin/chromium',
  args: ['--no-sandbox'],
})
try {
  const p = await b.newPage({ viewport: { width: 1180, height: 820 } })
  p.setDefaultTimeout(10000)
  const errors = []
  p.on('pageerror', (e) => {
    errors.push(e.message)
    console.error(e)
  })
  const url = process.env.URL || 'http://127.0.0.1:8950/'
  const click = (t) => p.getByText(t, { exact: true }).first().click(),
    label = (t) => p.getByLabel(t, { exact: true }).first().click()
  const shot = async (n) => {
    await p.waitForTimeout(360)
    await p.screenshot({ path: 'validation/v110/' + n + '.jpg', quality: 84 })
  }
  await p.goto(url)
  await label('设置')
  await click('查看更新记录')
  const about = p.locator('.about105')
  assert.match(await about.innerText(), /1.1.0 · 琴序新纪元/)
  assert.equal(await about.locator('li').count(), 11)
  await about.scrollIntoViewIfNeeded()
  await shot('about')
  if (!url.startsWith('https')) {
    const remote = 'https://rockybean.github.io/pages-hub/Pianora/version.json*'
    const json = await (await p.request.get(url + 'version.json')).json()
    for (const [fixture, pattern] of [
      [json, /当前已是最新版本/],
      [{ ...json, version: '1.1.1' }, /发现新版本/],
      [null, /检查失败/],
    ]) {
      await p.route(remote, (r) =>
        fixture ? r.fulfill({ json: fixture }) : r.abort(),
      )
      await click('检查更新')
      await about.getByText(pattern).waitFor()
      await p.unroute(remote)
    }
  } else {
    await click('检查更新')
    await about.getByText(/当前已是最新版本/).waitFor()
  }
  await label('关闭')
  await click('聆听钢琴音乐')
  const imgs = p.locator('img.cover')
  await imgs.nth(12).waitFor()
  assert.equal(await imgs.count(), 16)
  await imgs.evaluateAll((list) => Promise.all(list.map((el) => el.decode())))
  await shot('library')
  for (const [i, n] of [
    8, 9, 9, 12, 10, 9, 10, 12, 10, 9, 9, 10, 14, 9,12,16,
  ].entries()) {
    await p.locator('.albumTitle').nth(i).click()
    await p.locator('.biography').waitFor()
    assert.equal(await p.locator('button.entry').count(), n)
    await click('图书馆')
  }
  console.log('sixteen covers, updates and 168 lessons passed')
  await click('专业课程')
  for (const [j, n] of paths.entries()) {
    await click(n)
    const rows = p.locator('.path105 .studyLine')
    assert.equal(
      await rows.count(),
      foundations.filter((w) => w.path === j).length,
    )
    if (j !== 3) continue
    await shot('path')
    await rows.nth(5).getByText('学习', { exact: true }).click()
    await p.locator('.journey .steps').waitFor()
    await click('学习动作')
    await p.locator('.movement').waitFor()
    await shot('chord')
    await click('查看乐谱并尝试')
    await p.locator('.sheet svg').first().waitFor()
    assert.equal(
      await p.locator('.manual .goal,.manual .lhs,.manual .rhs').count(),
      4,
    )
  }
  assert.deepEqual(errors, [])
  console.log('courses, chord animation, targets passed')
} finally {
  await b.close()
}
