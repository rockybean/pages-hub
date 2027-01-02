import { Spectrum } from './spectrum.js'
const clip = (x) => Math.min(1, Math.max(0, x))
export class Onsets {
  constructor(rate) {
    this.fast = new Spectrum(2 ** Math.round(Math.log2(rate * 0.023)), rate)
    this.history = []
    this.bands = []
    this.envelope = []
    this.sequence = 0
    this.lastAttack = -1
  }
  detect(buf, t, rms, previous, quiet, threshold, allowGap = true) {
    this.fast.peaks(buf, true)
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
    let min = Infinity,
      max = 0
    for (let i = buf.length - 1536; i < buf.length; i += 128) {
      let sum = 0
      for (let j = i; j < i + 128; j++) sum += buf[j] * buf[j]
      if (i < buf.length - 256) min = Math.min(min, sum)
      else max = Math.max(max, sum)
    }
    const gap = allowGap && min < max * 0.006
    // A new rise in high-band energy and a local energy valley are
    // independent of the long pitch window, including under sustain.
    const base = Math.min(...this.envelope.slice(-3))
    const lift = rms / Math.max(threshold, base)
    this.envelope.push(rms)
    if (this.envelope.length > 8) this.envelope.shift()
    // A newly opening bass string rises for several frames. Require
    // two sides of the valley before treating it as a second hammer.
    const prior = this.envelope.slice(0, -2)
    const dip = prior.length >= 3 && base < Math.max(...prior) * 0.78
    const hit = bright > Math.max(...this.bands.slice(-4, -1)) * 1.9
    const independent = this.sequence >= 2
    const strike =
      independent &&
      ((lift > 1.36 && rise > 0.17) ||
        (transient && lift > 1.08) ||
        (lift > 1.65 && bright > floor * 1.6 && bright > threshold ** 2))
    const secondary =
      independent &&
      t - this.lastAttack > 0.065 &&
      (dip || hit) &&
      (strike || rise > 0.57)
    if (
      rms > threshold &&
      (secondary || t - this.lastAttack > (gap ? 0.072 : 0.094)) &&
      (gap || quiet || rise > 0.225 || transient || (strike && hit))
    ) {
      this.sequence = t - this.lastAttack < 0.35 ? this.sequence + 1 : 1
      this.lastAttack = t
      return {
        t,
        strength: clip(Math.max(rise, 1 - previous / rms)),

        transient,
        strike,
        lift,
        gap,
      }
    }
  }
}
