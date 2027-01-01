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
    this.step = rate / (2 * n)
    this.fft = new FFT(n * 2)
    this.out = this.fft.createComplexArray()
    this.x = new Float32Array(n * 2)
    this.win = Float32Array.from(
      { length: n },
      (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n),
    )
  }
  peaks(buf) {
    const { n, x, win, fft, out, step } = this
    for (let i = 0; i < n; i++) x[i] = buf[buf.length - n + i] * win[i]
    fft.realTransform(out, x)
    const p = [],
      s = new Float32Array(n)
    for (let i = 0; i < n; i++)
      s[i] = (Math.hypot(out[i * 2], out[i * 2 + 1]) / n) * 4
    for (let i = 2; i < n - 1 && i * step < 10000; i++) {
      const a = s[i - 1],
        b = s[i],
        c = s[i + 1]
      if (b > a && b >= c && b > 0.00001)
        p.push({ f: step * (i + (0.5 * (a - c)) / (a + c - 2 * b)), v: b })
    }
    return p
  }
}
export class Detector {
  constructor(rate, a = 440, gate = 3) {
    this.a = a
    this.gate = gate
    this.noise = 0.0001
    this.active = new Map()
    this.rms = 0
    const n = 2 ** Math.round(Math.log2(rate * 0.09))
    this.long = new Spectrum(n * 2, rate)
    this.short = new Spectrum(n, rate)
    this.buf = new Float32Array(n * 2)
    this.last = 0
    this.attack = -1
    this.prev = new Map()
  }
  feed(block, t) {
    this.buf.copyWithin(0, block.length)
    this.buf.set(block, this.buf.length - block.length)
    const rms = Math.sqrt(block.reduce((s, x) => s + x * x, 0) / block.length)
    const threshold = Math.max(0.00035, this.noise * this.gate)
    if (rms > threshold && rms > this.rms * 1.55 && t - this.attack > 0.075) {
      this.attack = t
      this.strength = clip(1 - this.rms / rms)
    }
    this.rms = Math.max(rms, this.rms * 0.83)
    if (rms < this.noise * 1.8) this.noise += 0.01 * (rms - this.noise)
    if (t - this.last < 0.028) return
    this.last = t
    const found = new Map(),
      events = []
    if (this.rms > threshold) {
      const peaks = this.long
        .peaks(this.buf)
        .filter((x) => x.f < 235)
        .concat(this.short.peaks(this.buf).filter((x) => x.f >= 235))
      const max = Math.max(0, ...peaks.map((p) => p.v))
      const strong = peaks
        .filter((p) => p.v > max * 0.045 && p.v > threshold * 0.42)
        .sort((a, b) => b.v - a.v)
        .slice(0, 50)
      const candidates = templates
        .map(({ m, partials }) => {
          let matches = [],
            norm = 0
          for (const [freq, w] of partials) {
            norm += w * w
            const f = (freq * this.a) / 440
            const p = strong.find(
              (p) => Math.abs(p.f - f) < Math.max(2.6, f * 0.024),
            )
            if (p) matches.push({ p, w, d: 12 * Math.log2(p.f / f) })
          }
          return { m, matches, norm: Math.sqrt(norm) }
        })
        .filter((c) => c.matches.length)
      for (let k = 0; k < 9; k++) {
        let best
        for (const { m, matches, norm } of candidates) {
          if (found.has(m)) continue
          let dot = 0,
            power = 0,
            err = 0
          for (const { p, w, d } of matches) {
            const a = p.v * w * Math.exp(-5 * d * d)
            dot += a
            power += p.v * p.v
            err += a * d
          }
          if (!dot) continue
          const fit = dot / norm / Math.sqrt(power)
          const score = (fit * dot) / norm
          if (!best || score > best.score)
            best = { m, matches, score, fit, err: err / dot }
        }
        if (!best || best.score < max * 0.21 || best.fit < 0.47) break
        const { m, score, fit, err, matches } = best
        const confidence = clip(
          0.31 +
            0.49 * fit +
            0.26 * Math.min(1, (score / max) * 2) -
            0.18 * Math.abs(err),
        )
        found.set(m, { m, confidence, cents: err * 100, strength: score })
        for (const { p, w } of matches)
          p.v = Math.max(0, p.v - score * w * 1.75)
      }
    }
    // An isolated pair two octaves apart often has an ambiguous middle partial.
    // Keep the observations for diagnostics, never fill in the missing octave.
    for (const [m, p] of found) {
      if (found.has(m - 24) && !found.has(m - 12))
        p.confidence = Math.min(0.57, p.confidence)
      if (found.size > 5) p.confidence = Math.min(0.55, p.confidence)
    }
    for (const [m, e] of this.active) {
      const p = found.get(m)
      if (!p && t - e.seen > 0.105) {
        events.push({ ...e, end: e.seen, duration: e.seen - e.t, off: true })
        this.active.delete(m)
      }
    }
    for (const [m, p] of found) {
      let e = this.active.get(m)
      const old = this.prev.get(m)
      if (e) e.seen = t
      if (!old || t - this.attack < 0.101 || t - this.attack > 0.225) {
        if (e) e.level = 0.78 * e.level + 0.22 * p.strength
        continue
      }
      if (
        e &&
        !(
          this.attack > e.t + 0.085 &&
          t - this.attack < 0.15 &&
          p.strength > e.level * 2.2
        )
      ) {
        e.level = 0.7 * e.level + 0.3 * p.strength
        continue
      }
      const onset = t - this.attack < 0.19 ? this.attack : t - 0.055
      if (e) events.push({ ...e, end: onset, duration: onset - e.t, off: true })
      const note = {
        ...p,
        t: onset,
        seen: t,
        level: p.strength,
        source: 'mic',
        end: null,
        duration: null,
        onsetConfidence: onset === this.attack ? this.strength : 0.45,
      }
      this.active.set(m, note)
      events.push(note)
    }
    this.prev = found
    return {
      events,
      rms,
      noise: this.noise,
      t,
      active: [...this.active.keys()],
    }
  }
}
