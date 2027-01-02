// Energy of odd versus shared even partials in two windows. Reference pitch only.
import { hz } from '../pitch.js'
export function signature(peaks, early, a = 440) {
  const frames = [peaks, early].map((row) => {
    const sorted = row.filter((p) => p.v > 0).sort((a, b) => a.f - b.f),
      max = Math.max(0.00001, ...row.map((p) => p.v))
    function band(f) {
      const tol = Math.max(5, f * 0.027)
      let lo = 0,
        hi = sorted.length
      while (lo < hi) {
        const j = (lo + hi) >> 1
        if (sorted[j].f < f - tol) lo = j + 1
        else hi = j
      }
      let mag = 0,
        detune = 1
      for (let i = lo; i < sorted.length && sorted[i].f <= f + tol; i++)
        if (sorted[i].v > mag) {
          mag = sorted[i].v
          detune = (sorted[i].f - f) / tol
        }
      return [mag / max, detune]
    }
    return band
  })
  return (m) => {
    const f = hz(m, a),
      features = [m]
    for (const band of frames) {
      let odd = 0,
        even = 0
      for (let k = 1; k <= 10; k++) {
        const x = band(f * k)
        if (k % 2) odd += x[0]
        else even += x[0]
        features.push(...x)
      }
      features.push(odd, even, odd / (0.03 + even))
      for (const k of [0.33333, 0.5, 1.5, 2.5, 3.5, 5.5, 0.944, 1.059])
        features.push(band(k * f)[0])
    }
    return features
  }
}
