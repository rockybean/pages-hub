const { chromium } = require('playwright')
;(async () => {
  const b = await chromium.launch({
    executablePath: '/usr/bin/chromium',
    args: ['--no-sandbox', '--enable-precise-memory-info'],
  })
  try {
    for (const name of ['bp', 'mag']) {
      for (const backend of ['wasm', 'cpu']) {
        const page = await b.newPage()
        page.on('console', (m) => {
          if (m.type() === 'log') console.log(m.text().slice(0, 140))
        })
        try {
          await page.goto('http://127.0.0.1:8915')
          await page.addScriptTag({ url: '/bundle.js' })
          const result = await page.evaluate(
            ([n, b]) => run(n, b),
            [name, backend],
          )
          require('fs').writeFileSync(
            (process.argv[2] || 'validation/teaching') + '/' + name + '.json',
            JSON.stringify(result),
          )
          console.log(name, backend, result.length)
          break
        } catch (e) {
          console.log(String(e).slice(0, 600))
        } finally {
          await page.close()
        }
      }
    }
  } finally {
    await b.close()
  }
})()
