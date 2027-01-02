// Resolve a fresh hammer strike against a decaying spectrum. No score access.
// Use nearest spectral lines rather than a fixed bin for stretched strings.
import { hz } from './projection.js'
function power(ps, m, a) {
  const f = hz(m, a)
  let sum = 0
  for (const { f: x, v } of ps) {
    const k = Math.round(x / f)
    if (k > 0 && k <= 6 && Math.abs(x - k * f) < Math.max(7, x * 0.015))
      sum += (v * v) / k
  }
  return Math.sqrt(sum)
}
export function rearticulate(
  notes,
  attack,
  peaks,
  first,
  fit,
  model,
  a,
  active,
  audit,
) {
  if (!attack.strike || !active.size || !attack.prior.length) return notes
  const whole = model(peaks, a),
    quick = model(first, a)
  const out = notes.slice()
  audit.restrike = []
  for (const n of whole) {
    const prev = active.get(n.m)
    if (
      !prev ||
      n.confidence < 0.65 ||
      n.strength < prev.strength * 0.42 ||
      attack.t - prev.t < 0.063
    )
      continue
    const q = quick.find((o) => o.m === n.m)
    if (!q || q.confidence < 0.54 || !fit.some((o) => o.m === n.m)) continue
    const now = power(first, n.m, a),
      prior = power(attack.before, n.m, a)
    if (now < prior * 1.24) continue
    audit.restrike.push(n.m)
    const i = out.findIndex((o) => o.m === n.m)
    if (i < 0) out.push(n)
    else if (out[i].confidence < n.confidence) out[i] = n
  }
  return out
}
