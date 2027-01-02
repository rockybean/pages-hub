import { decompose } from './partials.js'
import { hz } from './projection.js'
import { residual } from './filter.js'

// Subtracting magnitudes alone erases a fresh fundamental that lands on
// an old partial. Track phase at the symmetric Hann window centre.
export function innovation(peaks, prior, dt) {
  const diff = residual(peaks, prior)
  const max = Math.max(...peaks.map((p) => p.v))
  for (let i = 0; i < peaks.length; i++) {
    const p = peaks[i]
    if (p.f > 1800 || p.v < max * 0.07) continue
    const prev = prior.find(
      (o) => Math.abs(o.f - p.f) < 2.6 && o.v > max * 0.06,
    )
    if (!prev) continue
    // Old components with high phase drift are unreliable predictors.
    const phase = p.phase - prev.phase - 2 * Math.PI * prev.f * dt
    const mag = Math.sqrt(
      Math.max(
        0,
        p.v * p.v +
          prev.v * prev.v * 0.81 -
          1.8 * p.v * prev.v * Math.cos(phase),
      ),
    )
    diff[i].v = Math.max(diff[i].v, Math.min(p.v, mag * 0.78))
  }
  return diff
}

// Use phase only as a second opinion in overlapping attacks. Both the
// sparse harmonic fit and the classifier must agree on a single source.
export function separate({
  notes,
  peaks,
  attack,
  a,
  threshold,
  model,
  active,
  raw,
  other,
  dt,
}) {
  if (!active.size || !attack.prior.length || !notes.length) return notes
  if (notes.length === 1 && notes[0].m < 72 && notes[0].confidence >= 0.8)
    return notes
  const c = innovation(peaks, attack.prior, dt)
  const fit = decompose(
    c.map((p) => ({ ...p })),
    a,
    threshold,
  )
  if (fit.length !== 1 || fit[0].confidence < 0.8) return notes
  const m = fit[0].m
  // Do not override the bass detector with fewer than six cycles in
  // the 105 ms fit. Low-frequency mechanical noise can look periodic.
  if (hz(m, a) * 0.105 < 6) return notes
  const prediction = model(c, a)
  const best = prediction[0]
  if (!best || best.m !== m || best.confidence < 0.85) return notes
  const score = (xs) => xs.find((n) => n.m === m)?.confidence || 0
  if (Math.max(score(raw), score(attack.early || []), score(other)) < 0.2)
    return notes
  const near = (n) => {
    const ratio = hz(n.m, a) / hz(m, a)
    const h = Math.round(ratio)
    return h >= 2 && h <= 10 && Math.abs(ratio / h - 1) < 0.04
  }
  if (notes.some((n) => n.m !== m && !near(n) && n.confidence >= 0.45))
    return notes
  if (
    notes.some(
      (n) =>
        n.m !== m && prediction.some((p) => p.m === n.m && p.confidence > 0.75),
    )
  )
    return notes
  if (notes.length === 1 && notes[0].m === m && notes[0].confidence >= 0.55)
    return notes
  return [{ ...best, confidence: Math.min(fit[0].confidence, best.confidence) }]
}
