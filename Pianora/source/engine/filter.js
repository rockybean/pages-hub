import { hz } from './projection.js'
export function residual(peaks, prior) {
  if (!prior.length) return peaks
  return peaks.map(({ f, v }) => {
    const old = prior.find((o) => Math.abs(o.f - f) < Math.max(6, 0.019 * f))
    return { f, v: Math.max(0, v - (old?.v || 0) * 1.09) }
  })
}
export function filter(raw, peaks, attack, a) {
  const top = raw[0]
  if (!top) return []
  const f0 = hz(top.m, a)
  const sum = peaks.reduce((s, p) => s + p.v * p.v, 0)
  let strength = 0
  for (const { f, v } of peaks) {
    const h = Math.round(f / f0)
    if (
      h > 0 &&
      Math.abs(f - f0 * h) < Math.max(6, f * (0.021 + h * h * 0.0001))
    )
      strength += v * v
  }
  return raw.filter((n) => {
    if (n.confidence < 0.35) return false
    if (
      n !== top &&
      strength > 0.9 * sum &&
      n.strength < top.strength * 0.31 &&
      n.confidence < 0.85
    )
      return false
    return true
  })
}

// A second, earlier spectrum gives an independent veto on brief unpitched attacks.
export function reconcile(candidates, other, early, peaks, prior, attack, a) {
  const result = []
  const strongest = Math.max(
    0,
    ...candidates.map((n) => n.strength),
    ...other.map((n) => n.strength),
  )
  for (const m of new Set([...candidates, ...other].map((n) => n.m))) {
    const x = candidates.find((n) => n.m === m),
      y = other.find((n) => n.m === m),
      z = early.find((n) => n.m === m)
    const n = x || y
    const rel = n.strength / strongest
    if (!x && !z && (!y || y.confidence < 0.83)) continue
    if (!y && !z && (!x || x.confidence < 0.88 || rel < 0.4)) continue
    if (!y && m > 85 && rel < 0.6) continue
    if (
      !y &&
      other.some((o) => o.m === m - 12) &&
      other.length >= 2 &&
      rel < 0.65
    )
      continue
    if (
      m >= 96 &&
      other.length &&
      other.every((o) => o.m !== m) &&
      other.some((o) => Math.abs(o.m - m) < 3)
    )
      continue
    if (!x && m >= 96 && candidates.some((o) => o.m < 80) && rel < 0.6) continue
    const confidence =
      x && y
        ? Math.max(x.confidence, y.confidence)
        : x
          ? x.confidence * 0.91
          : y.confidence * (z ? 1 : 0.7)
    result.push({ ...n, confidence })
  }
  return result.filter(
    (n) =>
      !result.some(
        (o) =>
          o.m >= 96 &&
          n.m >= 96 &&
          Math.abs(o.m - n.m) < 3 &&
          o.strength > n.strength * 2,
      ),
  )
}

export function coherence(first, second) {
  let dot = 0,
    aa = 0,
    bb = 0
  for (const p of first) {
    aa += p.v * p.v
    let best = 0
    for (const q of second)
      if (Math.abs(p.f - q.f) < Math.max(13, 0.006 * p.f))
        best = Math.max(best, q.v)
    dot += p.v * best
  }
  for (const p of second) bb += p.v * p.v
  return dot / Math.sqrt(aa * bb + 1e-22)
}
