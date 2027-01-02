// Compare an octave pair as one hypothesis. Include the late 54 ms to
// distinguish independent decay envelopes from a single stretched harmonic.
import { signature } from './rivals.js'
export function octaveView(peaks, early, late, a = 440) {
  const initial = signature(peaks, early, a),
    tail = signature(late, early, a)
  return (root) => {
    const row = initial(root),
      upper = initial(root + 12)
    for (const m of [root, root + 12]) {
      const end = tail(m),
        start = m === root ? row : upper
      for (let j = 1; j <= 16; j += 2) {
        row.push(end[j], end[j + 1], (end[j] + 0.01) / (start[38 + j] + 0.01))
      }
    }
    return row.concat(upper.slice(1, 23), upper.slice(39, 61))
  }
}
import forest from './unison.json' with { type: 'json' }
export function recoverOctave(notes, rows, peaks, early, late, a, trace) {
  if (!trace.temporal || !rows || !notes.length) return notes
  const pair = octaveView(peaks, early, late(), a)
  const result = notes.slice(),
    raw = new Map(trace.raw),
    votes = new Map(trace.temporal)
  trace.pairs = []
  for (const n of notes) {
    if (n.confidence < 0.8) continue
    for (const m of [n.m + 12, n.m - 12]) {
      const root = Math.min(m, n.m)
      if (root < 21 || root > 83 || result.some((x) => x.m === m)) continue
      const fit = rows.find((x) => x.m === m)
      if (!fit || fit.strength < n.strength * 0.07) continue
      const vec = pair(root)
      let score = forest.bias
      for (const tree of forest.trees) {
        let node = tree[0]
        while (node.length > 1)
          node = tree[vec[node[0]] <= node[1] ? node[2] : node[3]]
        score += node[0]
      }
      const confidence = 1 / (1 + Math.exp(-score))
      trace.pairs.push([m, +confidence.toFixed(4)])
      if (
        confidence > (m >= 80 || notes.length > 1 ? 0.95 : 0.93) &&
        Math.max(raw.get(m) || 0, votes.get(m) || 0) > 0.08
      )
        result.push({ m, strength: fit.strength, cents: fit.cents, confidence })
    }
  }
  return result
}
