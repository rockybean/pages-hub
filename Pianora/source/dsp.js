import { resolveIntervals } from './engine/octaves.js'
import { compete } from './engine/competition.js'
import { features } from './engine/projection.js'
import { temporalVote, compact } from './engine/temporal.js'
import { mergeChord, ensembleFeatures } from './engine/ensemble.js'
import { separate } from './engine/overlap.js'
import { distinctNotes } from './engine/consensus.js'
import { hz } from './engine/projection.js'
import { decompose } from './engine/partials.js'
import { verifyAttack } from './engine/evidence.js'
import { reconcile } from './engine/filter.js'
import { Spectrum } from './engine/spectrum.js'
import { AudioRing } from './engine/buffer.js'
import { Onsets } from './engine/onset.js'
import { Tracker, thresholdFor } from './engine/tracker.js'
import { residual, filter } from './engine/filter.js'
import { infer } from './engine/model.js'
export { hz } from './engine/projection.js'

export class Detector {
  constructor(rate, a = 440, gate = 3, model = infer) {
    this.rate = rate
    this.a = a
    this.gate = gate
    this.model = model
    this.noise = 0.0001
    this.long = new Spectrum(Math.round(rate * 0.105), rate)
    this.short = new Spectrum(Math.round(rate * 0.054), rate)
    this.reset()
  }
  reset() {
    this.ring = new AudioRing(this.rate)
    this.onsets = new Onsets(this.rate)
    this.tracker = new Tracker()
    this.active = this.tracker.active
    this.rms = this.recent = this.last = 0
    this.quiet = true
    this.attacks = []
    this.review = null
  }
  spectrum(offset = 0, short = false) {
    const buf = this.ring.tail
    return (short ? this.short : this.long).peaks(
      buf.subarray(0, buf.length - Math.round(this.rate * offset)),
    )
  }
  feed(block, t) {
    const rms = this.ring.append(block),
      threshold = Math.max(0.00018, this.noise * this.gate)
    const next = this.onsets.detect(
      this.ring.tail,
      t,
      rms,
      this.rms,
      this.quiet,
      threshold,
      this.active.size < 2,
    )
    if (next) {
      this.review = null
      next.prior = this.quiet || next.gap ? [] : this.spectrum(0.02)
      this.attacks.push(next)
    }
    this.quiet = rms < threshold
    this.rms = Math.max(rms, this.rms * 0.85)
    this.recent = Math.max(
      rms,
      this.recent * Math.exp(-block.length / this.rate),
    )
    if (rms < this.noise * 1.8) this.noise += 0.01 * (rms - this.noise)
    const attack = this.attacks[0],
      age = t - attack?.t,
      ready = age >= 0.105,
      fast = age >= 0.044 && !attack?.early
    const review = this.review && t - this.review.t >= 0.162
    if (
      !fast &&
      !ready &&
      !review &&
      t - this.last < (this.light ? 0.064 : 0.032)
    )
      return
    this.last = t
    const peaks =
      this.rms > threshold || ready
        ? this.spectrum(ready ? age - 0.105 : 0)
        : []
    let audit
    const events = this.tracker.observe(peaks, t, threshold, this.a)
    let preview = []
    if (review) {
      const prev = this.review
      this.review = null
      const late = residual(peaks, prev.prior)
      const before = prev.start
      const delta = residual(late, before)
      const peak = Math.max(...late.map((p) => p.v), 0)
      const growth = Math.max(0, ...delta.map((p) => p.v))
      if (growth > Math.max(peak * 0.18, threshold * 1.6)) {
        const fit = decompose(
          late.map((p) => ({ ...p })),
          this.a,
          threshold,
        )
        const fresh = this.model(delta, this.a)
        const reviewRaw = this.model(late, this.a)
        const added = reviewRaw.filter(
          (n) =>
            !prev.keys.includes(n.m) &&
            !prev.keys.includes(n.m - 12) &&
            (!prev.keys.some((m) => [19, 24, 28].includes(n.m - m)) ||
              (n.m < 90 &&
                fresh.some((o) => o.m === n.m && o.confidence > 0.9))) &&
            n.confidence > 0.68 &&
            fit.some((o) => o.m === n.m) &&
            (fresh.some(
              (o) =>
                o.m === n.m &&
                o.confidence > 0.5 &&
                o.strength > n.strength * 0.35,
            ) ||
              (prev.prior.length &&
                prev.keys.length >= 2 &&
                n.confidence > 0.94 &&
                !this.active.has(n.m) &&
                !prev.keys.some((m) =>
                  [12, 19, 24].includes(Math.abs(n.m - m)),
                ))),
        )
        if (added.length)
          audit = {
            raw: compact(reviewRaw),
            filtered: compact(added),
            late: true,
            t: prev.t + 0.068,
          }
        if (added.length)
          events.push(
            ...this.tracker.accept(
              added,
              {
                t: prev.t + 0.068,
                strength: Math.min(1, growth / peak),
                prior: before,
              },
              t,
              threshold,
              this.recent,
            ),
          )
      }
    }
    if (fast) {
      const p = residual(this.spectrum(0, true), attack.prior)
      preview = this.model(p, this.a)
        .filter((n) => n.confidence > 0.35)
        .slice(0, 7)
      attack.early = preview
      for (const n of preview) this.tracker.candidate(n)
    }
    if (ready) {
      this.attacks.shift()
      const current = residual(peaks, attack.prior)
      const earlier = residual(this.spectrum(age - 0.092), attack.prior)
      const other = decompose(earlier, this.a, threshold * 0.65)
      const peak = Math.max(0, ...peaks.map((p) => p.v))
      const level = Math.max(0, ...current.map((p) => p.v))
      const fitRows =
        this.model === infer ? features(current, this.a) : undefined
      const raw = this.model(current, this.a, fitRows)
      audit = { raw: compact(raw), onset: attack.strength, t: attack.t }
      let notes =
        level >= Math.max(peak * 0.155, threshold * 1.2)
          ? filter(raw, current, attack, this.a)
          : []
      if (level >= Math.max(peak * 0.12, threshold * 0.9))
        notes = reconcile(
          notes,
          other,
          attack.early || [],
          current,
          attack.prior,
          attack,
          this.a,
        )
      if (
        (attack.transient || attack.strength > 0.28) &&
        this.active.size &&
        level < peak * 0.69 &&
        peak > threshold * 4
      ) {
        const full = decompose(
          peaks.map((p) => ({ ...p })),
          this.a,
          threshold,
        )
        if (full.length === 1 && this.active.has(full[0].m)) notes = full
      }
      const onsetFrame = this.spectrum(age - 0.051, true)
      notes = verifyAttack({
        notes,
        attack,
        raw,
        other,
        active: this.active,
        first: onsetFrame,
        last: this.spectrum(age - 0.105, true),
        middle: () => this.spectrum(age - 0.074, true),
        threshold,
        a: this.a,
        model: this.model,
      })
      notes = distinctNotes(
        notes,
        raw,
        attack.early || [],
        current,
        onsetFrame,
        this.a,
        this.active,
      )
      if (!this.light)
        notes = separate({
          notes,
          peaks,
          attack,
          a: this.a,
          threshold,
          model: this.model,
          active: this.active,
          raw,
          other,
          dt:
            (Math.round(this.rate * 0.02) +
              Math.round(age * this.rate) -
              Math.round(this.rate * (age - 0.105))) /
            this.rate,
        })
      // Reuse the costly steady dictionary fit. Temporal features are
      // appended only after the first classifier has finished reading.
      if (!this.light && notes.length && (!this.active.size || attack.gap)) {
        const rows = ensembleFeatures(current, onsetFrame, this.a, fitRows)
        notes = mergeChord(
          notes,
          current,
          onsetFrame,
          this.a,
          raw,
          this.active,
          attack,
          rows,
        )
        notes = temporalVote(
          notes,
          current,
          onsetFrame,
          this.a,
          this.active,
          attack,
          audit,
          rows,
        )
      }
      notes = notes.filter(
        (n) =>
          !(
            n.confidence < 0.87 &&
            notes.some((o) => o.m === n.m + 12) &&
            notes.some((o) => o.m === n.m + 19) &&
            n.m < 53 &&
            !current.some(
              (p) =>
                Math.abs(p.f - 7 * hz(n.m, this.a)) < 8 && p.v > level * 0.07,
            )
          ),
      )
      if (
        !this.light &&
        !this.attacks.length &&
        notes.some((n) => n.confidence > 0.82) &&
        notes.some((n) => n.m < 85)
      ) {
        this.review = {
          ...attack,
          keys: notes
            .filter((n) => n.confidence >= thresholdFor(n.m))
            .map((n) => n.m),
          start: residual(this.spectrum(age - 0.06, true), attack.prior),
        }
      }
      notes = compete(notes, audit, onsetFrame, current, this.a)
      notes = resolveIntervals(
        notes,
        fitRows,
        current,
        onsetFrame,
        this.a,
        audit,
      )
      audit.filtered = compact(notes)
      events.push(
        ...this.tracker.accept(notes, attack, t, threshold, this.recent),
      )
    }
    return {
      events,
      rms,
      noise: this.noise,
      t,
      preview,
      audit,
      settled: ready,
      active: [...this.active.keys()],
    }
  }
}
