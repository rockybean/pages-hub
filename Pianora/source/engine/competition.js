// Compare the two acoustic fits, not the score. For a partial shared with
// a stronger key, look for a separate strike in the first 51 ms.
import { hz } from '../pitch.js'
export function compete(notes, audit, early, steady, a) {
  if (
    notes.length < 2 ||
    notes.length > 3 ||
    notes.filter((n) => n.confidence < 0.92).length > 1 ||
    !audit.temporal
  )
    return notes
  const raw = new Map(audit.raw),
    temporal = new Map(audit.temporal)
  function support(m, frame) {
    const f = hz(m, a)
    let best = 0
    for (const p of frame)
      if (Math.abs(p.f - f) < Math.max(5, f * 0.026)) best = Math.max(best, p.v)
    return best
  }
  return notes.filter((n) => {
    const m = n.m,
      base = raw.get(m) || 0,
      vote = temporal.get(m) || 0
    const stronger = notes.filter((k) => k.confidence > 0.92 && k.m !== m)
    if (!stronger.length) return true
    const adjacent = m >= 93 && stronger.some((k) => Math.abs(k.m - m) === 1)
    const partial = stronger.find((k) =>
      [12, 19, 24, 28, 31, 36].includes(m - k.m),
    )
    if (!adjacent && !partial) return true
    if (adjacent && base < 0.12 && vote < 0.12) return false
    if (!partial) return true
    if (base < 0.12 && vote < 0.14 && n.confidence < 0.95) return false
    if (n.confidence >= 0.9 || vote > 0.54 || base > 0.4) return true
    // A second independent envelope is evidence for an actual interval.
    const slope = (k) => support(k, early) / Math.max(1e-6, support(k, steady))
    const ratio = slope(m) / Math.max(0.001, slope(partial.m))
    return ratio > 1.65 || ratio < 0.53
  })
}
