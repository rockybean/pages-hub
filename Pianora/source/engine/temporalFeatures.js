// Contrast the same key's independent contribution in the attack and
// sustain fits, including rivals whose partials share its fundamental.
import { ensembleFeatures } from './ensemble.js'
import { features } from './projection.js'
export function temporalFeatures(
  peaks,
  early,
  a = 440,
  rows = ensembleFeatures(peaks, early, a),
) {
  const attack = new Map(features(early, a).map((r) => [r.m, r.vec]))
  const sustained = new Map(rows.map((r) => [r.m, r.vec]))
  for (const { m, vec } of rows) {
    const before = attack.get(m) || []
    for (const i of [1, 2, 3, 4, 5, 7, 8, 10, 12, 13, 14, 15, 16]) {
      const x = before[i] || 0
      vec.push(x, (vec[i] - x) / (0.05 + vec[i] + x))
    }
    for (const d of [-36, -31, -24, -19, -12, -1, 1, 12, 19, 24]) {
      const r = sustained.get(m + d),
        b = attack.get(m + d)
      vec.push(r?.[3] || 0, b?.[3] || 0, (r?.[1] || 0) / (0.1 + vec[1]))
    }
  }
  return rows
}
