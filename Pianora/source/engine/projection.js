import steinway from '../steinway.json' with { type: 'json' }
const scale = 0.55
export const alternate = steinway.map((partials, i) => {
  const m = i + 21
  // Enforce monotone stretched tuning where measured treble partials are
  // too weak or near another key. Keep both tuning profiles available.
  if (m >= 96)
    return {
      m,
      partials: [
        [440 * 2 ** ((m - 69) / 12) * (1 + 0.012 + 0.0016 * (m - 96)), 1],
      ],
    }
  return { m, partials }
})
import bank from '../bank.json' with { type: 'json' }
export const templates = Array.from({ length: 88 }, (_, i) => {
  const b = Math.round(i / 3)
  return {
    m: i + 21,
    partials: bank[b].map(([f, w]) => [f * 2 ** ((i - b * 3) / 12), w]),
  }
})
export const hz = (m, a = 440) => a * 2 ** ((m - 69) / 12)
const clip = (x) => Math.min(1, Math.max(0, x))
// Cache only the latest tuning for each fixed dictionary. The estimators
// share a spectral basis but have different sparsity penalties.
const cache = new WeakMap()
function tuned(dictionary, a) {
  const prev = cache.get(dictionary)
  if (prev?.a === a) return prev.rows
  const rows = dictionary.map(({ m, partials }) => {
    let sum = 0
    const basis = partials.map(([f, amp]) => {
      const w = amp ** scale,
        freq = (f * a) / 440
      sum += w * w
      return { w, freq, width: Math.max(5.5, freq * 0.025) }
    })
    return { m, partials: basis, norm: Math.sqrt(sum) }
  })
  cache.set(dictionary, { a, rows })
  return rows
}
export function project(strong, max, a, dictionary, penaltyFactor) {
  const columns = []
  for (const { m, partials, norm } of tuned(dictionary, a)) {
    const matches = []
    let dot = 0,
      err = 0
    for (const { freq, w, width } of partials) {
      let best = 0,
        peak
      for (const p of strong) {
        const dist = Math.abs(p.f - freq) / width
        if (dist >= 1) continue
        const weight = w * Math.exp(-0.6 * dist * dist)
        if (p.v * weight > best) {
          peak = { p, weight }
          best = p.v * weight
        }
      }
      if (peak) {
        matches.push(peak)
        dot += best
        err += best * 1200 * Math.log2(peak.p.f / freq)
      }
    }
    if (!dot) continue
    for (const hit of matches) hit.weight /= norm
    columns.push({ m, matches, dot: dot / norm, cents: err / dot, level: 0 })
  }
  columns.sort((x, y) => y.dot - x.dot)
  for (const p of strong) p.pred = 0
  const penalty = penaltyFactor * max
  for (let pass = 0; pass < 10; pass++) {
    for (const c of columns) {
      let score = c.dot - penalty
      for (const { p, weight } of c.matches)
        score -= weight * (p.pred - c.level * weight)
      const next = Math.max(0, score)
      if (next === c.level) continue
      for (const { p, weight } of c.matches) p.pred += (next - c.level) * weight
      c.level = next
    }
  }

  return columns
}
function fit(strong, max, a, dictionary) {
  const columns = project(strong, max, a, dictionary, 0.105)
  const byKey = new Map()
  for (const c of columns) {
    const level = c.level / max
    if (level < 0.025) continue
    let cover = 0,
      unique = 0,
      peak = 0,
      independent = 0,
      dev = 0
    for (const { p, weight: w } of c.matches) {
      const mass = w * w * Math.min(1, p.v / p.pred)
      cover += mass
      peak = Math.max(peak, p.v / max)
      unique += mass * clip(1 - (p.pred - c.level * w) / p.v)
      if (p.pred - c.level * w < 0.12 * max) independent += mass
      dev += (Math.abs(p.v - p.pred) * w) / max
    }
    byKey.set(c.m, [
      level,
      cover,
      unique,
      independent,
      peak,
      dev,
      Math.abs(c.cents),
      c.dot / max,
      c.matches.length,
      c.cents,
    ])
  }
  return byKey
}
export function features(peaks, a = 440) {
  const raw = peaks.filter((p) => p.f >= 24 && p.f < 9600)
  const max = Math.max(0, ...raw.map((p) => p.v))
  if (!max) return []
  const strong = raw
    .filter((p) => p.v > max * 0.022)
    .sort((a, b) => b.v - a.v)
    .slice(0, 84)
    .map((p) => ({ f: p.f, v: max * (p.v / max) ** scale }))
  const maps = [templates, alternate].map((b) => fit(strong, max, a, b))
  const keys = new Set(maps.flatMap((m) => Array.from(m.keys())))
  const energy = strong.reduce((s, p) => s + (p.v / max) ** (2 / scale), 0)
  const out = []
  for (const k of keys) {
    const [x, y] = maps.map((m) => m.get(k) || [0, 0, 0, 0, 0, 0, 50, 0, 0, 0])
    const best = x[0] * x[1] >= y[0] * y[1] ? x : y
    if (best[0] < 0.06) continue
    const base = hz(k, a)
    const partials = []
    for (let n = 1; n <= 5; n++) {
      let strongest = 0
      for (const p of strong) {
        const error = p.f - n * base
        if (
          error >= -Math.max(5, 0.024 * n * base) &&
          error <= Math.max(5, (k > 85 ? 0.049 : 0.028) * n * base)
        )
          strongest = Math.max(strongest, p.v / max)
      }
      partials.push(strongest)
    }
    const neighbor = (i) => Math.max(...maps.map((m) => m.get(k + i)?.[0] || 0))
    const vec = [
      k,
      ...best.slice(0, 9),
      Math.min(x[0], y[0]),
      Math.min(x[1], y[1]),
      ...partials,
      energy,
      neighbor(-12),
      neighbor(-19),
      neighbor(12),
      Math.max(neighbor(-1), neighbor(1)),
      strong.length,
    ]
    out.push({ m: k, cents: best[9], strength: best[0] * max, vec })
  }
  return out
}
