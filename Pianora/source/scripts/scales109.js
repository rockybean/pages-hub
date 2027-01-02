import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const b = await chromium.launch({
  executablePath: '/usr/bin/chromium',
  args: ['--no-sandbox'],
})
try {
  const p = await b.newPage({ viewport: { width: 1460, height: 535 } })
  await p.goto(process.env.URL || 'http://127.0.0.1:8991/')
  const counts = await p.evaluate(async () => {
    const covers = await Promise.all(
      'star ode bach elise minuet farmer arabesque moonlight minor melody candour rain turca leaf dream sonata'
        .split(' ')
        .map(async (id) => {
          const img = new Image()
          img.src = new URL('./covers/' + id + '.svg', location.href)
          await img.decode()
          if (img.width !== 240 || img.height !== 320) throw Error(id)
          return img
        }),
    )
    const sheet = document.createElement('section')
    sheet.style =
      'display:flex;justify-content:center;align-content:center;flex-wrap:wrap;gap:20px;position:fixed;inset:0;background:#f4efe4;z-index:9999'
    const counts = []
    for (const w of [30, 48, 96, 160, 240]) {
      const variants = new Set()
      for (const img of covers) {
        const canvas = document.createElement('canvas')
        canvas.width = w
        canvas.height = Math.round((w * 4) / 3)
        const c = canvas.getContext('2d')
        c.drawImage(img, 0, 0, w, canvas.height)
        variants.add(canvas.toDataURL())
        if (w === 160) {
          canvas.style.boxShadow = '0 6px 12px #3a281922'
          sheet.appendChild(canvas)
        }
      }
      counts.push(variants.size)
    }
    document.body.appendChild(sheet)
    return counts
  })
  assert.deepEqual(counts, [16, 16, 16, 16, 16])
  await p.screenshot({ path: 'validation/v110/collection.jpg', quality: 94 })
  console.log('Unique SVG renders for five sizes', counts)
} finally {
  await b.close()
}
