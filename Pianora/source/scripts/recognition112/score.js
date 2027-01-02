// Run against Vite to exercise the same parser, unfolded timelines and hand filters as Studio.
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const b = await chromium.launch({
  executablePath: '/usr/bin/chromium',
  args: ['--no-sandbox'],
})
try {
  const p = await b.newPage()
  await p.goto(process.env.URL || 'http://localhost:8962/mark.svg')
  const rows = await p.evaluate(async () => {
    window.__PIANORA__ = await (await fetch('/version.json')).json()
    const { works, score } = await import('/score.js')
    const { groups, classify } = await import('/match.js')
    const { inPart } = await import('/parts.js')
    const out = []
    for (const work of works) {
      const s = await score(work, 1000, { zoom: 1, spacing: 10 })
      const lessons = work.lessons.map(([title, a, b, h, goal]) => {
        const seq = groups(
          s.notes.filter((n) => n.bar >= a && n.bar <= b && inPart(n, h)),
        )
        if (!goal || !seq.length || a < 1 || b > s.count || a > b)
          throw Error([work.id, title, a, b, s.count, h])
        for (const g of seq) {
          const events = g.keys.map((m) => ({ m, t: g.q, state: 'confirmed' }))
          if (!g.roll && classify(g, events) !== '正确')
            throw Error([title, g.q])
          if (classify(g, events.slice(1)) === '正确')
            throw Error('missing accepted ' + title)
        }
        return {
          title,
          a,
          b,
          h,
          groups: seq.length,
          first: seq[0].keys,
          last: seq.at(-1).keys,
        }
      })
      const parts = ['右手', '左手', '双手'].map((h) =>
        groups(s.notes.filter((n) => inPart(n, h))).map(({ q, bar, keys }) => [
          bar,
          q,
          keys,
        ]),
      )
      if (work.id === 'turca') {
        const targets = parts[0].filter(
          ([b, q, k]) => k.length === 2 && k.includes(66) && k.includes(78),
        )
        if (!targets.length) throw Error('missing octave')
        console.log(
          'turca',
          JSON.stringify(targets),
          parts.map((x) => x.length),
        )
      }
      out.push({
        parts,
        tempo: work.tempo,
        id: work.id,
        count: s.count,
        pages: s.pages,
        lessons,
      })
    }
    return out
  })
  assert.equal(rows.length, 16)
  assert.equal(
    rows.reduce((n, r) => n + r.lessons.length, 0),
    168,
  )
  fs.writeFileSync(process.argv[2], JSON.stringify(rows))
  console.table(rows.map((r) => [r.id, r.count, r.pages, r.lessons.length]))
} finally {
  await b.close()
}
