import { classify, breakdown, practiceVerdict } from '../match.js'
import fs from 'node:fs'
const read = (v, file) =>
  JSON.parse(fs.readFileSync('validation/' + v + '/' + file + '.json'))
const result = {}
for (const v of ['v111', 'v112']) {
  const all = read(v, 'extended'),
    take = read(v, 'current')
  const rows = []
  for (const r of all) {
    if (
      !['single', 'double', 'triad', 'four', 'five', 'sixPlus'].includes(r.kind)
    )
      continue
    const events = take[+r.id].hits.map(([m, t, confidence, done, state]) => ({
      m,
      t: t / 1000,
      confidence,
      done,
      state,
    }))
    const g = { keys: r.keys }
    const verdict = classify(g, events, 145)
    // Pair each take with one deliberately incorrect target. Substitute the
    // root by an adjacent semitone in half the cases and an octave in the rest.
    const other = r.keys.slice()
    const d = +r.id % 2 ? 1 : 12
    const repl = [
      other[0] + d,
      other[0] - d,
      ...Array.from({ length: 88 }, (_, i) => 21 + i),
    ].find((m) => m >= 21 && m <= 108 && !other.includes(m))
    other[0] = repl
    rows.push({
      id: r.id,
      actual: r.keys,
      expected: r.keys,
      verdict,
      feedback: practiceVerdict(g, events, 145, true),
      parts: breakdown(g, events),
      negative: other,
      negativeVerdict: classify({ keys: other }, events, 145),
    })
  }
  result[v] = rows
}
fs.writeFileSync('validation/v112/verdicts.json', JSON.stringify(result))
