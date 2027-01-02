// Exercise both online aligners on the same known edit sequence.
// Count correct positions as well as exact pitches. A repeated phrase
// with identical pitches but the wrong bar is a positioning error.
import { align, follow, groups, estimatePeriod } from '../match.js'
import fs from 'node:fs'
import create from 'verovio/wasm'
import { VerovioToolkit } from 'verovio/esm'
const tk = new VerovioToolkit(await create())
const rows = []
for (const id of ['star', 'ode', 'bach', 'elise', 'minuet']) {
  tk.loadData(fs.readFileSync('public/scores/' + id + '.musicxml', 'utf8'))
  const { header, tracks } = tk.renderToMIDIJson()
  const bars = tk
    .renderToTimemap({ includeMeasures: true })
    .filter((x) => x.measureOn)
  const seq = groups(
    tracks
      .flatMap((track) =>
        track.notes.map((n) => {
          const q = n.ticks / header.ppq
          return {
            q,
            bar: bars.findLastIndex((x) => x.qstamp <= q + 0.0001) + 1,
            m: n.midi,
          }
        }),
      )
      .sort((a, b) => a.q - b.q),
  )
  const input = []
  let time = 0
  for (const [i, g] of seq.entries()) {
    const interval =
      (g.q - (seq[i - 1]?.q ?? 0)) *
      [1, 0.8, 0.65, 0.93][Math.floor(i / 16) % 4]
    time += interval + (i % 71 === 28 ? 4.5 : 0)
    if (i % 23 === 11) continue
    if (i % 31 === 13)
      input.push({ t: time - interval / 2, keys: seq[i - 1].keys, index: -1 })
    input.push({ t: time, keys: g.keys, index: i })
  }
  function evaluate(current) {
    let i = 0,
      hit = 0,
      displaced = 0,
      extra = 0
    const s = { history: [], period: 0.9, streak: 0 }
    for (const { t, keys, index } of input) {
      if (i >= seq.length) break
      s.history.now = t
      const j = current
        ? follow(seq, i, keys, s, id, t)
        : align(seq, i, keys, s.history, s.period, id)
      const g = seq[j]
      if (
        g.keys.length === keys.length &&
        keys.every((m) => g.keys.includes(m))
      ) {
        if (j === index) hit++
        else if (index === -1) extra++
        else displaced++
        s.history.push({ q: g.q, keys, t })
        if (s.history.length > 12) s.history.shift()
        s.period = estimatePeriod(s.history, s.period)
        s.streak = 0
        i = j + 1
      } else s.streak++
    }
    return { hit, displaced, extra, final: i }
  }
  rows.push({
    id,
    targets: seq.length,
    performed: input.filter((n) => n.index >= 0).length,
    inserted: input.filter((n) => n.index < 0).length,
    prior: evaluate(false),
    next: evaluate(true),
  })
}
console.table(
  rows.map((r) => [
    r.id,
    r.performed,
    r.prior.hit,
    r.next.hit,
    r.prior.extra,
    r.next.extra,
  ]),
)
fs.writeFileSync(
  'validation/physical/alignment.json',
  JSON.stringify(rows, null, 2),
)
