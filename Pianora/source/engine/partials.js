import { hz, templates, alternate, project } from './projection.js'
const scale = 0.55,
  clip = (x) => Math.max(0, Math.min(1, x))
export function decompose(peaks, a, threshold) {
  const max = Math.max(0, ...peaks.map((p) => p.v))
  const top = peaks
    .filter((p) => p.f > 2100 && p.f < 4600)
    .sort((a, b) => b.v - a.v)[0]
  // Far treble action noise can dwarf a short-lived fundamental. Only
  // downweight diffuse broadband energy, preserving pitched bass peaks.
  if (
    top &&
    top.v > max * 0.56 &&
    peaks.filter((p) => p.v > max * 0.075).length > 6
  ) {
    for (const p of peaks) if (p.f < 2100) p.v *= 0.075
  }
  const strong = peaks
    .filter((p) => p.v > Math.max(max * 0.036, threshold * 0.35))
    .sort((a, b) => b.v - a.v)
    .slice(0, 65)
  if (!strong.length) return []
  for (const p of strong) p.v = max * (p.v / max) ** scale
  const main = fit(strong, max, a, templates),
    other = fit(strong, max, a, alternate)
  const merit = (r) => r.quality / (1 + Math.max(0, r.notes.length - 1) * 0.043)
  const notes = merit(other) > merit(main) * 1.035 ? other.notes : main.notes
  if (notes.length < 2) return notes
  // Loud bass attacks can contain dozens of stretched partials. Test whether
  // one dominant key explains the spectrum before accepting a weak satellite.
  const root = notes.reduce((p, n) => (p.strength > n.strength ? p : n))
  const f0 = hz(root.m, a)
  const belongs = (f) => {
    const h = Math.round(f / f0)
    if (h < 1) return false
    const detune = f - h * f0
    return (
      detune >= -Math.max(5, f * 0.012) &&
      detune <= Math.max(5, f * Math.min(0.055, 0.012 + h * h * 0.00011))
    )
  }
  let total = 0,
    explained = 0
  for (const p of strong) {
    const mass = (p.v / max) ** (2 / scale)
    total += mass
    if (belongs(p.f)) explained += mass
  }
  if (explained < total * 0.82) return notes
  return notes.filter((n) => {
    const interval = n.m - root.m
    if (interval < 1) return true
    const ratio = n.strength / root.strength
    if (interval > 14 && ratio < 0.3) return false
    if (interval === 12 && ratio < 0.265 && n.confidence < 0.83) return false
    if (interval > 24 && ratio < 0.48) return false
    if (belongs(hz(n.m, a)) && interval !== 12 && ratio < 0.4) return false
    return true
  })
}
function fit(strong, max, a, dictionary) {
  const columns = project(strong, max, a, dictionary, 0.16)
  const notes = []
  let quality = 0
  for (const c of columns) {
    if (c.level < max * 0.155) continue
    let coverage = 0
    for (const { p, weight } of c.matches)
      coverage += weight * weight * Math.min(1, p.v / p.pred)
    if (coverage < (c.level < 0.46 * max ? 0.82 : 0.57)) continue
    if (c.level < max * 0.243) {
      // A weak candidate needs a distinct partial, not just a share in
      // another key's strong spectral peak.
      const independent = c.matches.some(
        ({ p, weight }) =>
          weight > 0.27 &&
          p.pred - c.level * weight < 0.11 * max &&
          p.v > 0.235 * max,
      )
      if (
        !independent ||
        coverage < 0.925 ||
        Math.abs(c.cents) > 15 ||
        c.matches.filter((h) => h.weight > 0.18).length < 2
      )
        continue
    }
    // These are evidence scores, not probabilities. Weak, isolated partials
    // should not cause an immediate wrong-note penalty.
    const confidence = clip(
      0.38 +
        0.34 * coverage +
        0.24 * Math.min(1, (c.level / max) * 1.8) -
        Math.abs(c.cents) * 0.003,
    )
    quality += c.level * (c.dot - 0.16 * max)
    notes.push({ m: c.m, confidence, strength: c.level, cents: c.cents })
  }
  return { notes, quality }
}
