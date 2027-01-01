import { hz } from './projection.js'

// Revisit a missing component only with independent spectral support in
// attack windows. Do not complete a chord from an expected key or its overtone.
export function distinctNotes(notes, raw, early, peaks, short, a, active) {
  if (active.size || !notes.some((n) => n.confidence > 0.78)) return notes
  const result = notes.slice()
  const at = (s, f) =>
    s.reduce(
      (max, p) =>
        Math.abs(p.f - f) < Math.max(4, f * 0.016) ? Math.max(max, p.v) : max,
      0,
    )
  const max = Math.max(...peaks.map((p) => p.v)),
    first = Math.max(1e-12, ...short.map((p) => p.v))
  const supported = (f) =>
    at(peaks, f) > max * 0.1 && at(short, f) > first * 0.075
  for (const c of raw) {
    if (c.m < 37 || c.m > 84 || c.confidence < 0.42 || active.has(c.m)) continue
    const f = hz(c.m, a)
    if (
      result.some((n) => n.m === c.m + 12) &&
      result.some((n) => n.m === c.m + 19)
    )
      continue
    const strongBase = at(peaks, f) > max * 0.21
    const harmonics = [2, 3, 4].filter((h) => at(peaks, f * h) > max * 0.12)
    if (!(supported(f) || strongBase || harmonics.length >= 2)) continue
    const old = result.find((n) => n.m === c.m)
    if (old?.confidence >= 0.55) continue
    if (
      result.some(
        (n) =>
          n.m < c.m &&
          Math.abs(f / hz(n.m, a) - Math.round(f / hz(n.m, a))) < 0.06,
      )
    )
      continue
    const p = early.find((n) => n.m === c.m)
    if (!(
      (p?.confidence > 0.62 && c.confidence > 0.48) ||
      (c.confidence > 0.84 && result.length >= 2) ||
      (harmonics.length >= 2 && c.confidence > 0.5 && at(peaks, f) > max * 0.09)
    ))
      continue
    if (result.some((n) => n.m !== c.m && Math.abs(hz(n.m, a) - f) < 24))
      continue
    const confidence = Math.sqrt(
      c.confidence * (p?.confidence || at(short, f) / first),
    )
    if (confidence < 0.59 && !strongBase && harmonics.length < 2) continue
    if (old) result.splice(result.indexOf(old), 1)
    result.push({ ...c, confidence: Math.max(confidence, c.confidence) })
  }
  return result
}
