import { rearticulate } from './engine/strike.js'
import { recoverOctave } from './engine/unison.js'
import { cleanPeaks } from './engine/roomNoise.js'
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

class SpectralDetector {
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
    this.stable = 0
    this.attacks = []
    this.review = null
  }
  spectrum(offset = 0, short = false) {
    const buf = this.ring.tail
    return cleanPeaks(
      (short ? this.short : this.long).peaks(
        buf.subarray(0, buf.length - Math.round(this.rate * offset)),
      ),
      this.room,
      this.noise,
    )
  }
  feed(block, t) {
    const rms = this.ring.append(block, t),
      // A variable room needs more attack evidence. Once an attack is
      // isolated, use the quieter central level for its weaker partials.
      ratio = this.room
        ? Math.min(2.5, this.room.reference / this.room.noise)
        : 1,
      threshold = this.room
        ? Math.max(0.00015, this.noise * Math.min(3.4, 1.85 * ratio))
        : Math.max(0.00018, this.noise * this.gate),
      trigger = this.room
        ? Math.max(threshold, this.noise * this.gate * ratio)
        : threshold
    // After opening or resetting a calibrated input, a ringing tone or
    // steady fan may look like a strike against the zero-filled history.
    // Preserve candidates but require a full pre-attack flux history to score.
    const priming = this.room && this.onsets.history.length < 5
    const next = this.onsets.detect(
      this.ring.tail,
      t,
      rms,
      this.rms,
      this.quiet,
      trigger,
      this.active.size < 2,
    )
    if (next) {
      this.review = null
      next.priming = priming
      if (next.strike) next.before = this.spectrum(0.01, true)
      next.prior = this.quiet || next.gap ? [] : this.spectrum(0.02)
      this.attacks.push(next)
    }
    this.quiet = rms < trigger
    this.rms = Math.max(rms, this.rms * 0.85)
    this.recent = Math.max(
      rms,
      this.recent * Math.exp(-block.length / this.rate),
    )
    if (!this.room && this.onsets.lastAttack < 0 && rms < this.noise * 1.8)
      this.noise += 0.01 * (rms - this.noise)
    else if (
      !next &&
      !this.attacks.length &&
      !this.active.size &&
      !this.review &&
      rms < this.noise * 1.65 &&
      t - this.onsets.lastAttack > 0.65
    ) {
      this.stable += block.length
      if (this.stable > this.rate * 0.22)
        this.noise += 0.004 * (rms - this.noise)
    } else this.stable = 0
    const attack = this.attacks[0],
      age = t - attack?.t,
      ready = age >= 0.105,
      fast = this.attacks.find((hit) => !hit.early && t - hit.t >= 0.044)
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
      const p = residual(this.spectrum(0, true), fast.prior)
      preview = this.model(p, this.a)
        .filter((n) => n.confidence > 0.35)
        .slice(0, 7)
      fast.early = preview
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
        !attack.priming &&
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
      if (!this.active.size && !attack.prior.length)
        notes = recoverOctave(
          notes,
          fitRows,
          current,
          onsetFrame,
          () => this.spectrum(age - 0.105, true),
          this.a,
          audit,
        )
      if (attack.strike && this.active.size && attack.prior.length) {
        const fit = decompose(
          peaks.map((p) => ({ ...p })),
          this.a,
          threshold,
        )
        notes = rearticulate(
          notes,
          attack,
          peaks,
          onsetFrame,
          fit,
          this.model,
          this.a,
          this.active,
          audit,
        )
      }
      if (
        attack.phaseHit &&
        attack.prior.length &&
        !notes.some((n) => !this.active.has(n.m) && n.confidence > 0.75)
      ) {
        const center = this.spectrum(age - 0.063, true)
        const middle = this.model(center, this.a)
        const complete = this.model(peaks, this.a)
        const before = attack.before
        const agree = complete.filter(
          (n) =>
            n.confidence > 0.68 &&
            middle.some((o) => o.m === n.m && o.confidence > 0.52),
        )
        for (const n of agree) {
          const old = this.active.get(n.m)
          if (
            !old ||
            attack.t - old.t < 0.06 ||
            n.strength < old.strength * 0.44
          )
            continue
          const fundamental = hz(n.m, this.a)
          const energy = (ps) =>
            Math.sqrt(
              ps.reduce((s, p) => {
                const k = Math.round(p.f / fundamental)
                return k >= 1 &&
                  k <= 6 &&
                  Math.abs(p.f - k * fundamental) < Math.max(9, p.f * 0.018)
                  ? s + (p.v * p.v) / k
                  : s
              }, 0),
            )
          if (energy(center) < energy(before) * 0.86) continue
          if (!notes.some((o) => o.m === n.m)) notes.push(n)
        }
        if (attack.novel)
          notes = notes.filter(
            (n) =>
              agree.some((o) => o.m === n.m) ||
              (n.confidence > 0.85 && raw.some((o) => o.m === n.m)),
          )
      }
      if (this.room && peak < trigger * 2.2) {
        // Isolated noisy clicks and room fluctuations lack persistent
        // harmonic support. Keep the candidates visible as uncertain.
        for (const n of notes) {
          if (
            n.strength < trigger &&
            (n.confidence < 0.94 ||
              !other.some((o) => o.m === n.m) ||
              !attack.early?.some((o) => o.m === n.m))
          )
            n.confidence = Math.min(0.5, n.confidence)
        }
      }
      if (attack.priming) {
        audit.priming = true
        for (const n of notes) n.confidence = Math.min(0.5, n.confidence)
      }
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

import { KeyStream } from './engine/keyStream.js'
import { Fusion } from './engine/fusion.js'
export class Detector extends SpectralDetector {
  reset() {
    super.reset()
    this.stream = new KeyStream(this.rate)
    this.fusion = new Fusion()
    this.fusion.estimate = (age) =>
      this.model(this.spectrum(age - 0.057, true), this.a)
  }
  feed(block, t) {
    const frame = super.feed(block, t)
    const floor = Math.max(0.00018, this.noise * 1.8)
    const hits = this.stream.push(this.ring.tail, t, floor, this.a)
    const events = this.fusion.update(frame, hits, t, this.stream, floor)
    if (!frame && !events.length) return
    return {
      preview: [],
      rms: this.rms,
      noise: this.noise,
      t,
      ...frame,
      events,
      settled:
        events.some((e) => !e.off) ||
        !!(
          frame?.settled &&
          !this.fusion.pending.length &&
          !frame.events.some((e) => !e.off)
        ),
      watermark: this.fusion.watermark,
      pending: this.fusion.pending.length,
      active: [...this.fusion.voices.keys()],
    }
  }
}
