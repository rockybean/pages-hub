// Match both piano dictionaries across the hammer transient and sustained
// frame. Per-partial tuning and salience help separate genuine octaves.
import { features, hz, templates, alternate } from './projection.js'
function profile(peaks) {
  const top = peaks
    .slice()
    .sort((a, b) => b.v - a.v)
    .slice(0, 110)
  const max = top[0]?.v || 1
  const significant = top.filter((p) => p.v > 0.012 * max)
  return (f, width) => {
    let best = 0,
      offset = 1
    for (const p of significant) {
      const d = (p.f - f) / width
      if (Math.abs(d) >= 1) continue
      const score = (p.v / max) * (1 - d * d)
      if (score > best) {
        best = score
        offset = d
      }
    }
    return [best, offset]
  }
}
export function ensembleFeatures(
  peaks,
  early,
  a = 440,
  rows = features(peaks, a),
) {
  const steady = profile(peaks),
    initial = profile(early)
  for (const row of rows) {
    const { m, vec } = row,
      f0 = hz(m, a)
    for (let h = 1; h <= 8; h++) {
      const f = h * f0
      vec.push(
        ...steady(f, Math.max(4, 0.029 * f)),
        initial(f, Math.max(10, 0.034 * f))[0],
      )
    }
    for (const r of [0.5, 1 / 3, 1.5, 2.5, 3.5, 0.25])
      vec.push(steady(f0 * r, Math.max(4, 0.022 * f0 * r))[0])
    for (const dict of [templates, alternate]) {
      let present = 0,
        total = 0,
        err = 0
      for (const [base, w] of dict[m - 21].partials) {
        const f = (base * a) / 440
        const [v, d] = steady(f, Math.max(4, 0.019 * f))
        total += w
        present += Math.min(w, v)
        err += w * Math.abs(d)
      }
      vec.push(present / (total || 1), err / (total || 1))
    }
  }
  return rows
}
import forest from './ensemble.json' with { type: 'json' }
export function chordEvidence(
  peaks,
  early,
  a,
  rows = ensembleFeatures(peaks, early, a),
) {
  return rows
    .map(({ vec, ...n }) => {
      let score = forest.bias
      for (const tree of forest.trees) {
        let node = tree[0]
        while (node.length > 1)
          node = tree[vec[node[0]] <= node[1] ? node[2] : node[3]]
        score += node[0]
      }
      return { ...n, confidence: 1 / (1 + Math.exp(-score)) }
    })
    .sort((a, b) => b.confidence - a.confidence)
}
export function mergeChord(notes, peaks, early, a, raw, active, attack, rows) {
  if (!notes.length || (active.size && !attack.gap)) return notes
  const strong = notes.filter((n) => n.confidence >= 0.55)
  if (strong.length < 2) return notes
  const candidates = chordEvidence(peaks, early, a, rows)
  const keys = candidates.filter((n) => n.confidence >= 0.55)
  if (keys.length < 2) return notes
  // A single struck bass can excite a long train of very high partials.
  // A distant candidate must have a measured independent attack.
  if (strong.length === 2) {
    // A second harmonic alone is weak evidence of an extra key. For
    // separated dyads require a second vote away from that harmonic.
    const octave = Math.abs(strong[0].m - strong[1].m) % 12 === 0
    const independent = keys.some(
      (n) =>
        !strong.some((p) => p.m === n.m) &&
        n.confidence >
          (octave || strong.some((p) => [12, 19, 24].includes(n.m - p.m))
            ? 0.96
            : 0.78),
    )
    if (!independent) return notes
  }
  if (!keys.some((n) => notes.some((p) => p.m === n.m && p.confidence > 0.6)))
    return notes
  const output = []
  for (const n of candidates) {
    const old = notes.find((p) => p.m === n.m)
    const orig = raw.find((p) => p.m === n.m)?.confidence || 0
    const far = strong.length && n.m > Math.max(...strong.map((x) => x.m)) + 22
    if (!old && far && n.confidence < 0.98) continue
    if (old && old.confidence >= 0.55 && n.confidence > 0.12) output.push(old)
    else if (old && n.confidence >= 0.54) output.push(n)
    else if (
      (n.confidence > 0.62 && orig > 0.24) ||
      n.confidence > (strong.length === 3 ? 0.945 : 0.83)
    )
      output.push(n)
    else if (old && old.confidence > 0.84) output.push(old)
  }
  return output.length >= 2 ? output : notes
}
