import { signature } from './rivals.js'
import model from './partials.json' with { type: 'json' }
function confidence(row) {
  let score = model.bias
  for (const tree of model.trees) {
    let node = tree[0]
    while (node.length > 1)
      node = tree[row[node[0]] <= node[1] ? node[2] : node[3]]
    score += node[0]
  }
  return 1 / (1 + Math.exp(-score))
}
// Resolve shared harmonic families only during a clean attack. No score input.
export function resolveIntervals(notes, fitRows, peaks, early, a, audit) {
  if (notes.length < 2 || !fitRows || !audit.temporal) return notes
  const sample = signature(peaks, early, a),
    raw = new Map(audit.raw),
    tem = new Map(audit.temporal)
  const cache = new Map()
  function prob(m) {
    if (!cache.has(m)) cache.set(m, confidence(sample(m)))
    return cache.get(m)
  }
  const out = notes.filter((n) => {
    const rival = notes.find(
      (p) => p.confidence >= 0.7 && [12, 19].includes(Math.abs(p.m - n.m)),
    )
    if (!rival || n.m > 87) return true
    const v = prob(n.m)
    return (
      v > 0.075 ||
      prob(rival.m) < 0.55 ||
      ((tem.get(n.m) || 0) > 0.85 && (raw.get(n.m) || 0) > 0.8)
    )
  })
  if (out.length > 1)
    for (const { m, strength, cents } of fitRows) {
      if (
        m > 84 ||
        out.some((n) => n.m === m) ||
        !out.some((n) => n.confidence >= 0.78 && Math.abs(m - n.m) === 12)
      )
        continue
      const v = prob(m)
      if (v > 0.93 && ((tem.get(m) || 0) > 0.15 || (raw.get(m) || 0) > 0.25))
        out.push({ m, strength, cents, confidence: v })
    }
  audit.octaves = Array.from(cache, ([m, v]) => [m, +v.toFixed(4)])
  return out
}
