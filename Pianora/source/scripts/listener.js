import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const b = await chromium.launch({
  executablePath: '/usr/bin/chromium',
  args: ['--no-sandbox'],
})
try {
  const p = await b.newPage({ viewport: { width: 1180, height: 820 } })
  p.setDefaultTimeout(9000)
  const errors = []
  p.on('pageerror', (e) => {
    console.log(e)
    errors.push(e.message)
  })
  await p.addInitScript(() => {
    window.asked = 0
    navigator.mediaDevices.getUserMedia = () => {
      asked++
      throw Error('Unexpected microphone')
    }
    window.workers = 0
    window.Worker = class extends Worker {
      constructor(...args) {
        super(...args)
        workers++
      }
    }
  })
  await p.goto(process.env.URL || 'http://127.0.0.1:8912/')
  const shot = async (n) => {
    await p.waitForTimeout(750)
    await p.screenshot({
      path: 'validation/teaching/after-' + n + '.jpg',
      quality: 88,
    })
  }
  const click = (t) => p.getByText(t, { exact: true }).first().click()
  const label = (t) => p.getByLabel(t, { exact: true }).first().click()
  const size = async (width, height) => {
    await p.setViewportSize({ width, height })
    await p.waitForTimeout(450)
    const measure = await p.evaluate(() => ({
      width: document.body.scrollWidth,
      overflow: [
        ...document.querySelectorAll('footer,nav,header,article,.core,.aux'),
      ]
        .map((x) => [x.className, x.clientWidth, x.scrollWidth])
        .filter((x) => x[2] - x[1] > 2),
    }))
    console.log(width, height, measure)
    assert.ok(measure.width <= width + 1)
    assert.equal(measure.overflow.length, 0)
  }
  await shot('welcome')
  await size(390, 844)
  await shot('mobile')
  await click('聆听钢琴音乐')
  await size(1180, 820)
  await shot('library')
  const search = p.getByLabel('曲目搜索')
  await search.fill('巴赫')
  assert.equal(await p.locator('.album').count(), 1)
  await search.fill('')
  await p.getByLabel('难度', { exact: true }).selectOption('启蒙')
  assert.equal(await p.locator('.album').count(), 2)
  await p.getByLabel('难度', { exact: true }).selectOption('')
  await p.getByLabel('作曲家', { exact: true }).selectOption({ index: 1 })
  assert.equal(await p.locator('.album').count(), 1)
  await p.getByLabel('作曲家', { exact: true }).selectOption({ index: 0 })
  await click('聆听')
  await p.getByLabel('暂停播放').waitFor()
  await shot('listen')
  await click('乐谱欣赏')
  await p.waitForSelector('.concertSheet .note')
  await label('下一首')
  await p.getByLabel('暂停播放').waitFor()
  await label('收藏')
  const seek = p.getByLabel('播放进度')
  await seek.focus()
  await p.keyboard.press('End')
  await p.keyboard.press('Home')
  await seek.evaluate((el) => {
    Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      'value',
    ).set.call(el, 10)
    el.dispatchEvent(new Event('input', { bubbles: true }))
  })
  await p.waitForTimeout(1100)
  assert.ok(+(await seek.inputValue()) > 10)
  await click('琴房')
  await p.locator('.mini').waitFor()
  await shot('home')
  assert.match(await p.locator('.mini').innerText(), /欢乐颂/)
  await p.reload()
  await p.locator('.mini strong').click()
  assert.ok(+(await seek.inputValue()) >= 10)
  assert.equal(await p.getByLabel('取消收藏').count(), 1)
  await click('队列')
  await click('播放收藏')
  await p.getByLabel('暂停播放').waitFor()
  await label('暂停播放')
  assert.deepEqual(await p.evaluate(() => [asked, workers]), [0, 0])
  await click('琴房')
  await click('连接钢琴')
  await shot('setup')
  await click('稍后连接钢琴')
  await click('开始练琴')
  await click('打开')
  await p.waitForSelector('.measure')
  await shot('studio')
  for (const dim of [
    [1180, 820],
    [820, 1180],
    [1366, 768],
    [600, 640],
    [390, 844],
    [320, 620],
    [844, 390],
  ]) {
    await size(...dim)
    await label('教学与范围')
    await size(...dim)
    await label('关闭')
  }
  await label('全屏')
  await p.waitForTimeout(200)
  await label('全屏')
  await label('返回')
  assert.deepEqual(errors, [])
  console.log('listener, storage, queue, sheet and resizing passed')
} finally {
  await b.close()
}
