import { chromium } from 'playwright'
const b = await chromium.launch({
  executablePath: '/usr/bin/chromium',
  args: ['--no-sandbox'],
})
const p = await b.newPage({ viewport: { width: 1366, height: 900 } })
p.on('pageerror', (e) => console.log(e.message))
p.on('console', (m) => {
  if (m.type() === 'error') console.log(m.text().slice(0, 200))
})
await p.goto('http://localhost:5173/')
await p.waitForTimeout(1100)
await p.screenshot({ path: '/tmp/home.png' })
await p.setViewportSize({ width: 390, height: 844 })
await p.screenshot({ path: '/tmp/mobile.png' })
await b.close()
