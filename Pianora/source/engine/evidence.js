// A cut-off note or intervening hammer changes the second half of a
// 105 ms frame. Recheck pitch agreement before the energy valley.
import { coherence } from './filter.js'
import { hz } from './projection.js'
export function verifyAttack({
  notes,
  attack,
  raw,
  other,
  active,
  first,
  last,
  middle: readMiddle,
  threshold,
  a,
  model,
}) {
  const stability = coherence(first, last)
  const short = attack.gap || attack.transient
  const early = attack.early || []
  const weak = stability < 0.68
  // Only request another FFT with reattack or missing-member evidence.
  const middle =
    notes.length &&
    ((weak && short && notes.some((n) => active.has(n.m))) ||
      raw.some(
        (n) =>
          n.confidence >= 0.72 &&
          !active.has(n.m) &&
          !notes.some((o) => o.m === n.m) &&
          early.some((p) => p.m === n.m && p.confidence >= 0.64),
      ))
      ? readMiddle()
      : []
  const check = middle.length ? model(middle, a) : []
  const result = notes.slice()
  // Recover rejected chord members only with independent support in two
  // shorter frames and a resolved local fundamental. Never consult the score.
  for (const n of raw) {
    if (
      n.confidence < 0.72 ||
      active.has(n.m) ||
      result.some((o) => o.m === n.m) ||
      !notes.length
    )
      continue
    const p = check.find((o) => o.m === n.m),
      q = early.find((o) => o.m === n.m)
    if (!p || !q || Math.min(p.confidence, q.confidence) < 0.64) continue
    const f = hz(n.m, a)
    if (
      notes.some((o) => {
        const ratio = f / hz(o.m, a),
          h = Math.round(ratio)
        if (
          ratio > 2 &&
          Math.abs(ratio * 2 - Math.round(ratio * 2)) < 0.09 &&
          Math.round(ratio * 2) % 2
        )
          return true
        return (
          h > 1 &&
          Math.abs(ratio / h - 1) < 0.035 &&
          !(h === 2 && notes.some((k) => k.m > n.m) && n.confidence > 0.85)
        )
      })
    )
      continue
    if (
      !middle.some(
        (x) =>
          Math.abs(x.f - f) < Math.max(4, 0.022 * f) &&
          x.v > Math.max(threshold * 2, n.strength * 0.2),
      )
    )
      continue
    result.push({
      ...n,
      confidence: Math.min(
        n.confidence,
        Math.sqrt(p.confidence * q.confidence),
      ),
    })
  }
  const agreement = result.filter(
    (n) => n.confidence > 0.86 && other.some((o) => o.m === n.m),
  ).length
  const veto =
    (stability < 0.3 &&
      result.every((n) => n.m >= 36) &&
      agreement < 2 &&
      !result.some((n) => n.m >= 96 && n.confidence > 0.9)) ||
    (weak && attack.strength < 0.43 && (!active.size || agreement < 2))
  if (!veto) return result
  const local = coherence(first, middle)
  return result.map((n) => {
    const p = check.find((o) => o.m === n.m)
    if (
      short &&
      active.has(n.m) &&
      p?.confidence > 0.8 &&
      n.confidence > 0.86 &&
      local > 0.72 &&
      other.some((o) => o.m === n.m) &&
      early.some((o) => o.m === n.m)
    )
      return { ...n, confidence: Math.min(n.confidence, p.confidence, local) }
    return { ...n, confidence: Math.min(0.32, n.confidence) }
  })
}
