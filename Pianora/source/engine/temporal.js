import { temporalFeatures } from './temporalFeatures.js'
import forest from './temporal.json' with { type: 'json' }
export function temporalVote(
  notes,
  peaks,
  early,
  a,
  active,
  attack,
  trace,
  sharedFeatures,
) {
  if (!notes.length || (active.size && !attack.gap)) return notes
  const rows = temporalFeatures(peaks, early, a, sharedFeatures).map(
    ({ vec, ...n }) => {
      let score = forest.bias
      for (const tree of forest.trees) {
        let node = tree[0]
        while (node.length > 1)
          node = tree[vec[node[0]] <= node[1] ? node[2] : node[3]]
        score += node[0]
      }
      return { ...n, confidence: 1 / (1 + Math.exp(-score)) }
    },
  )
  trace.temporal = compact(rows)
  const shared = rows.filter(
    (r) =>
      r.confidence >= 0.65 &&
      notes.some((n) => n.m === r.m && n.confidence >= 0.55),
  )
  if (!shared.length) return notes
  // Reject low subharmonic ghosts supported by neither independent fit.
  const out = notes.filter(
    (n) =>
      !(
        n.m < 45 &&
        shared.some((p) => p.m > n.m + 7) &&
        (rows.find((r) => r.m === n.m)?.confidence ?? 0) < 0.12 &&
        (trace.raw.find(([m]) => m === n.m)?.[1] ?? 0) < 0.7
      ),
  )
  const high = Math.max(...shared.map((p) => p.m))
  for (const n of rows) {
    const base = trace.raw.find(([m]) => m === n.m)?.[1] ?? 0
    // High treble has few usable partials. Do not expand an isolated
    // attack from a single coincident high spectral line.
    if (shared.length === 1 && n.m - high > 24) continue
    if (n.m >= 85 && (n.m > high || base < 0.75)) continue
    const idx = out.findIndex((p) => p.m === n.m)
    if (idx >= 0) {
      if (out[idx].confidence < 0.55 && n.confidence > 0.84) out[idx] = n
      continue
    }
    const harmonic = shared.some((p) =>
      [12, 19, 24, 28, 31, 36].includes(n.m - p.m),
    )
    if (harmonic && shared.length <= 2 && n.m > high) continue
    if (n.m < 85 && !harmonic && base > 0.35 && n.confidence > 0.75) {
      out.push(n)
      continue
    }
    const cutoff =
      shared.length > 1 ? (harmonic ? 0.86 : 0.64) : harmonic ? 0.98 : 0.92
    if (n.confidence > cutoff) out.push(n)
  }
  return out
}
export const compact = (rows) =>
  rows.map((n) => [n.m, +n.confidence.toFixed(4)])
