import steinway from './steinway.json' with { type: 'json' }
const scale = 0.55
const alternate = steinway.map((partials, i) => {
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
import bank from './bank.json' with { type: 'json' }
const templates = Array.from({ length: 88 }, (_, i) => {
  const b = Math.round(i / 3)
  return {
    m: i + 21,
    partials: bank[b].map(([f, w]) => [f * 2 ** ((i - b * 3) / 12), w]),
  }
})
import FFT from 'fft.js'
export const hz = (m, a = 440) => a * 2 ** ((m - 69) / 12)
const clip = (x) => Math.min(1, Math.max(0, x))
class Spectrum {
  constructor(n, rate) {
    this.n = n
    const size = 2 ** Math.ceil(Math.log2(n * 1.6))
    this.step = rate / size
    this.fft = new FFT(size)
    this.out = this.fft.createComplexArray()
    this.x = new Float32Array(size)
    this.win = Float32Array.from(
      { length: n },
      (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n),
    )
  }
  peaks(buf, binsOnly = false) {
    const { n, x, win, fft, out, step } = this
    for (let i = 0; i < n; i++) x[i] = buf[buf.length - n + i] * win[i]
    fft.realTransform(out, x)
    const p = [],
      s = new Float32Array(fft.size / 2)
    for (let i = 0; i < s.length; i++)
      s[i] = (Math.sqrt(out[i * 2] ** 2 + out[i * 2 + 1] ** 2) / n) * 4
    this.bins = s
    if (binsOnly) return
    for (let i = 2; i < s.length - 1 && i * step < 10000; i++) {
      const a = s[i - 1],
        b = s[i],
        c = s[i + 1]
      if (b > a && b >= c && b > 0.00001)
        p.push({ f: step * (i + (0.5 * (a - c)) / (a + c - 2 * b)), v: b })
    }
    return p
  }
}
// A sparse nonnegative fit on interpolated spectral peaks. Each column has
// unit energy INCLUDING unobserved partials. Refit shared peaks on every pass.
function decompose(peaks, a, threshold) {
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
  const columns = []
  for (const { m, partials } of dictionary) {
    const matches = []
    let norm = 0,
      dot = 0,
      err = 0
    for (const [f, amp] of partials) {
      const w = amp ** scale
      norm += w * w
      const freq = (f * a) / 440
      const width = Math.max(5.5, freq * 0.025)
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
    norm = Math.sqrt(norm)
    for (const hit of matches) hit.weight /= norm
    columns.push({ m, matches, dot: dot / norm, cents: err / dot, level: 0 })
  }
  columns.sort((x, y) => y.dot - x.dot)
  for (const p of strong) p.pred = 0
  const penalty = 0.16 * max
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

export class Detector {
  constructor(rate, a = 440, gate = 3) {
    this.rate = rate
    this.a = a
    this.gate = gate
    this.noise = 0.0001
    this.active = new Map()
    this.recent = 0
    const n = 2 ** Math.round(Math.log2(rate * 0.09))
    this.long = new Spectrum(Math.round(rate * 0.105), rate)

    this.fast = new Spectrum(n / 4, rate)
    this.buf = new Float32Array(3 * n)
    this.history = []
    this.rms = 0
    this.last = 0
    this.lastAttack = -1
    this.attacks = []
    this.bands = []
  }
  spectrum(offset = 0) {
    const end = this.buf.length - Math.round(this.rate * offset)
    const window = this.buf.subarray(0, end)
    return this.long.peaks(window)
  }
  feed(block, t) {
    this.buf.copyWithin(0, block.length)
    this.buf.set(block, this.buf.length - block.length)
    const rms = Math.sqrt(block.reduce((s, x) => s + x * x, 0) / block.length)
    const threshold = Math.max(0.00035, this.noise * this.gate)
    this.fast.peaks(this.buf, true)
    const bins = this.fast.bins
    let flux = 0,
      power = 0,
      bright = 0
    for (let i = 1; i < bins.length && i * this.fast.step < 8000; i++) {
      let old = 0
      for (const b of this.history) old = Math.max(old, b[i])
      flux += Math.max(0, bins[i] - old * 1.12) ** 2
      power += bins[i] ** 2
      if (i * this.fast.step > 1900) {
        bright += bins[i] ** 2
      }
    }
    // Energy in the hammer-noise band can rise without a large change
    // in broadband level under pedal. Compare with a short local envelope.
    this.bands.push(bright)
    if (this.bands.length > 9) this.bands.shift()
    const floor =
      this.bands.slice(0, -2).reduce((v, b) => v + b, 0) /
      Math.max(1, this.bands.length - 2)
    this.history.push(bins)
    if (this.history.length > 5) this.history.shift()
    const rise = Math.sqrt(flux / (power + 1e-10))
    const transient =
      rise > 0.1 &&
      bright > Math.max(floor * 2.55, threshold ** 2, power * 0.00008)
    if (
      rms > threshold &&
      t - this.lastAttack > 0.098 &&
      (this.quiet || rise > 0.225 || transient)
    ) {
      this.attacks.push({
        t,
        strength: clip(Math.max(rise, 1 - this.rms / rms)),
        prior: this.quiet ? [] : this.spectrum(0.02),
        transient,
      })
      this.lastAttack = t
    }
    this.quiet = rms < threshold
    this.recent = Math.max(
      rms,
      this.recent * Math.exp(-block.length / this.rate),
    )
    this.rms = Math.max(rms, this.rms * 0.85)
    if (rms < this.noise * 1.8) this.noise += 0.01 * (rms - this.noise)
    const attack = this.attacks[0]
    const ready = attack && t - attack.t >= 0.092
    if (!ready && t - this.last < 0.032) return
    this.last = t
    const events = []
    const peaks =
      this.rms > threshold || ready
        ? this.spectrum(ready ? t - attack.t - 0.092 : 0)
        : []
    function release(e, end) {
      events.push({ ...e, end, duration: end - e.t, off: true })
    }
    for (const [m, e] of this.active) {
      if (
        peaks.some(
          (p) =>
            p.v > Math.max(threshold, e.strength * 0.06) &&
            [templates, alternate].some((bank) =>
              bank[m - 21].partials.some(
                ([f]) =>
                  Math.abs((f * this.a) / 440 - p.f) < Math.max(3.5, 0.023 * f),
              ),
            ),
        )
      )
        e.seen = t
      if (t - e.seen > 0.105) {
        release(e, e.seen)
        this.active.delete(m)
      }
    }
    if (ready) {
      this.attacks.shift()
      const peakLevel = Math.max(0, ...peaks.map((p) => p.v))
      for (const p of peaks) {
        p.orig = p.v
        const old = attack.prior.find(
          (o) => Math.abs(o.f - p.f) < Math.max(6, 0.02 * p.f),
        )
        p.v = Math.max(0, p.v - (old?.v || 0) * 1.12)
      }
      const residual = Math.max(0, ...peaks.map((p) => p.v))
      let notes =
        residual < Math.max(peakLevel * 0.16, threshold * 3.2)
          ? []
          : decompose(peaks, this.a, threshold)
      if (
        attack.transient &&
        this.active.size &&
        residual < peakLevel * 0.46 &&
        peakLevel > threshold * 4
      ) {
        const full = decompose(
          peaks.map((p) => ({ f: p.f, v: p.orig })),
          this.a,
          threshold,
        )
        if (full.length === 1 && this.active.has(full[0].m)) notes = full
      }
      for (const note of notes) {
        const old = this.active.get(note.m)
        if (
          note.strength < Math.max(threshold * 2.6, this.recent * 0.082) ||
          (old && note.strength < old.strength * 0.26)
        )
          continue
        if (
          old &&
          note.m > 76 &&
          note.strength < old.strength * 0.48 &&
          attack.strength < 0.5
        )
          continue
        if (old) release(old, attack.t)
        if (notes.length > 7) note.confidence = Math.min(note.confidence, 0.57)
        const e = {
          ...note,
          t: attack.t,
          seen: t,
          source: 'mic',
          end: null,
          duration: null,
          onsetConfidence: attack.strength,
        }
        this.active.set(note.m, e)
        events.push(e)
      }
    }
    return {
      events,
      rms,
      noise: this.noise,
      t,
      active: [...this.active.keys()],
    }
  }
}
