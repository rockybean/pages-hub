import { attackFeatures, voicingScore } from './attackFeatures.js'
import { octaveAttack, upperResidual } from './octaveAttack.js'
import { templates } from './projection.js'
// Two independently timestamped paths. Wait for the centre frame of the
// learned attack head before committing spectral proposals. No score access.
export class Fusion {
  pending = []
  anchors = []
  voices = new Map()
  last = new Map()
  add(n, kind) {
    const key = n.m
    let hit = this.pending.find(
      (h) => h.m === key && Math.abs(h.t - n.t) < 0.044 && !h[kind],
    )
    if (!hit) {
      hit = { t: n.t, m: key }
      this.pending.push(hit)
    }
    hit[kind] = n
    if (kind === 'attack') hit.t = n.t
  }
  update(frame, attacks, t, stream, floor) {
    const events = []
    const end = (v, time) => {
      this.voices.delete(v.m)
      events.push({ ...v, off: true, end: time, duration: time - v.t })
    }
    for (const v of this.voices.values()) {
      const z = stream.last
      if (
        Math.max(z[v.m], z[v.m + 12], z[v.m + 19]) >
        Math.max(floor, v.strength * 0.055)
      )
        v.seen = t
      if (t - v.seen > 0.155) end(v, v.seen)
    }
    for (const n of frame?.events || [])
      if (!n.off) {
        this.add({ ...n, audit: frame.audit }, 'spectrum')
        if (n.state === 'confirmed') this.anchors.push(n)
      }
    while (this.anchors.length && t - this.anchors[0].t > 0.6)
      this.anchors.shift()
    for (const n of attacks) this.add(n, 'attack')
    this.pending.sort((a, b) => a.t - b.t)
    const watermark =
      t - (stream.spec.n * 0.5) / stream.rate - (9 * 512) / stream.rate
    while (this.pending.length && this.pending[0].t <= watermark + 1e-6) {
      const { m, t: onset, spectrum: s, attack: n } = this.pending.shift()
      const prev = this.last.get(m)
      const age = prev ? onset - prev.t : Infinity
      let support
      let p = n?.confidence || 0,
        pair
      // A repeated lower note with the same overtone balance is not
      // independent evidence of a new upper key. Require a change in the
      // partial ratio, or corroboration by the spectral path.
      const lower = this.last.get(m - 12)
      const together =
        lower &&
        (Math.abs(lower.t - onset) < 0.04 ||
          this.pending.some(
            (e) => e.m === m - 12 && Math.abs(e.t - onset) < 0.04,
          ))
      const suspect =
        !s &&
        together &&
        age > 0.45 &&
        (lower.familiar || (lower.repeating && p < 0.965))
      const h = stream.hist
      if (h.length < 12) {
        this.pending.unshift({ m, t: onset, spectrum: s, attack: n })
        break
      }
      // During sustained passages a chord change excites both new and old
      // strings. Resolve candidates individually before applying isolated-note
      // rules. No score positions, target pitches, or global cooldown.
      const running = this.anchors.some(
        (a) => onset - a.t > 0.055 && onset - a.t < 0.51,
      )
      let voiceScore
      if (m >= 35 && m <= 108 && (running || this.observe)) {
        const features = attackFeatures(m, s, n, stream, floor)
        this.observe?.(m, onset, features)
        if (running && !this.observe) voiceScore = voicingScore(features)
      }
      if (age < 0.052) continue
      const base = Math.min(h[2].z[m], h[3].z[m])
      const body = Math.max(h[8].z[m], h[9].z[m], h[10].z[m])
      // A strong temporal and harmonic match can resolve a short note
      // between spectral proposals, even during a much louder held bass.
      // Under sustain, phase cancellation can make the fundamental fall
      // even as the hammer resets the upper partials. Require a fresh local
      // peak and independent short-window support for this exact held key.
      let restrike = false
      if (
        !s &&
        n &&
        age < 0.24 &&
        p > 0.93 &&
        body > floor * 2 &&
        this.voices.has(m)
      ) {
        const line = this.estimate(t - onset).find((x) => x.m === m)
        const renewal = [0, 12, 19, 24, 28, 31].some((d) => {
          const k = m + d
          const trough = Math.min(h[2].z[k], h[3].z[k], h[4].z[k], h[5].z[k])
          const rebound = Math.max(h[6].z[k], h[8].z[k], h[10].z[k])
          return rebound > Math.max(trough * 1.18, floor * 2, body * 0.04)
        })
        // When two ringing strings share a fundamental, the short fit
        // may assign the whole line to the lower. Require both an existing
        // octave pair and new upper-key envelope evidence in that case.
        if (
          lower &&
          (Math.abs(lower.t - prev.t) < 0.05 ||
            Math.abs(lower.t - onset) < 0.05) &&
          m >= 35 &&
          m <= 96
        )
          pair = octaveAttack(m - 12, h)
        restrike =
          renewal &&
          (line?.confidence > 0.4 || (pair > 0.955 && n.balance > 0.45))
        if (restrike) support = line
      }
      const recovered =
        restrike || (!s && voiceScore >= 0.83 && p >= 0.6 && body > floor * 1.5)
      if (running && !restrike) {
        // In dense chords the long spectral estimate often explains one
        // upper partial twice. A competing lower voice needs independent
        // attack evidence at the upper key as well.
        const shared = this.anchors.some(
          (a) =>
            Math.abs(a.t - onset) < 0.045 &&
            [12, 19, 24, 28, 31, 34, 36, 38, 40, 43, 48].includes(m - a.m),
        )
        if (shared && m >= 85 && (!n || (p < 0.82 && voiceScore < 0.88)))
          continue
        if (
          s?.state === 'confirmed' &&
          (voiceScore < 0.36 || (!n && voiceScore < 0.84))
        )
          continue
        if (!s && voiceScore < 0.3 && p < 0.94) continue
      }
      if (!recovered) {
        // An amplitude dip or a gap in a captured file can leave the same
        // sustained tone on either side. Compare the pre-strike envelope across
        // several frames instead of relying on the lowest single frame.
        if (prev && age > 0.16 && age < 0.9) {
          const prior = Math.max(h[0].z[m], h[1].z[m], h[2].z[m])
          const lift = body / Math.max(floor, prior)
          if (
            lift < 1.16 &&
            (!n || p < 0.95 || age > 0.25) &&
            body > Math.max(h[8].peak, h[9].peak) * 0.18
          )
            continue
        }
        const tail =
          !s &&
          prev &&
          age < 0.85 &&
          !(p > 0.95 && age < 0.215) &&
          body < Math.max(base * 1.2, n.strength * 0.16)
        if (!s && (m < 35 || m > 108 || body < floor || tail)) continue
        // For pitches sharing strong harmonics, corroborate the attack
        // against a shorter spectral observation or growth beyond the
        // lower string's expected second partial. No pitch-specific exceptions.
        if (
          !s &&
          p < 0.55 &&
          !this.anchors.some(
            (e) => e.m === m - 12 && Math.abs(e.t - onset) < 0.045,
          )
        )
          continue
        if (!s) {
          const lines = this.estimate(t - onset)
          support = lines.find((x) => x.m === m)
          const root = lines.find((x) => x.m === m - 12 && x.confidence > 0.8)
          const parts = templates[m - 12 - 21]?.partials
          const ratio = parts?.[1]?.[1] / parts?.[0]?.[1]
          // The short-window model was trained on mixtures. During isolated
          // notes avoid treating hammer noise as a dense chord. Require actual
          // spectral support, or measured excess above a lower partial.
          const confidence = support?.confidence ?? 0
          const concurrent = this.anchors.filter(
            (e) => Math.abs(e.t - onset) < 0.045,
          )
          const recent = this.anchors.some(
            (e) => onset - e.t > 0.052 && onset - e.t < 0.34,
          )
          const repeating = age < 0.32
          const harmonic = concurrent.some((e) =>
            [12, 19, 24, 28, 31, 34, 36].includes(m - e.m),
          )
          const octave =
            m <= 96 && root && concurrent.some((e) => e.m === m - 12)
          const growth = body / Math.max(floor, base)
          const excess =
            octave &&
            Number.isFinite(ratio) &&
            n.balance > ratio * 1.27 &&
            body > h[10].peak * 0.28
          if (repeating) {
            if (confidence < 0.4 && !(p > 0.97 && confidence > 0.07)) continue
            if (growth < 1.18 && !(p > 0.96 && age < 0.21)) continue
          } else if (octave) {
            // This residual fit assumes only the lower string and its octave.
            // A third simultaneous key also contributes to the partials. In
            // that case leave voicing to the polyphonic spectral path above.
            if (concurrent.some((e) => e.m !== m - 12 && e.m !== m)) continue
            pair = octaveAttack(m - 12, h)
            const fit = upperResidual(m - 12, h, stream.rate)
            const supported =
              fit &&
              fit.error < 0.025 &&
              fit.excess > 0.17 &&
              excess &&
              p > 0.48
            if (fit && fit.error < 0.005 && Math.abs(fit.excess) < 0.08)
              continue
            if (
              !supported &&
              (pair < 0.91 || !(confidence > 0.18 || excess || pair > 0.98))
            )
              continue
            p = Math.sqrt(p * (supported ? 1 - fit.error : pair))
          } else {
            if (
              !recent ||
              harmonic ||
              confidence < 0.64 ||
              p < 0.79 ||
              growth < 1.32
            )
              continue
          }
        }
      }
      const learned =
        recovered ||
        ((!s || s.state === 'confirmed') &&
          p >= 0.62 &&
          n.strength > floor * 1.5 &&
          !suspect &&
          (!prev || age < 0.21 || p > 0.93 || body > base * 1.9))
      if (!s && !learned && (prev || suspect)) continue
      if (!s && !learned && p < 0.55) continue
      const confidence = learned
        ? Math.max(p, s?.confidence || 0)
        : (s?.confidence ?? p)
      const state = learned ? 'confirmed' : s?.state || 'pending'
      const hit = {
        ...s,
        m,
        t: onset,
        seen: t,
        source: 'mic',
        end: null,
        duration: null,
        evidence: restrike
          ? 'restrike'
          : recovered
            ? 'polyphonic'
            : n && s
              ? 'joint'
              : s
                ? 'spectral'
                : 'attack',
        attackScore: n?.confidence,
        voiceScore,
        shortScore: support?.confidence,
        octaveScore: pair,
        strength: s?.strength ?? n.strength,
        onsetConfidence: n?.confidence ?? s.onsetConfidence,
        confidence,
        state,
      }
      if (state === 'confirmed') {
        const prevVoice = this.voices.get(m)
        if (prevVoice) end(prevVoice, onset)
        const z = stream.hist[9].z
        const ratio = z[m + 12] / Math.max(floor, z[m])
        this.last.set(m, {
          ...hit,
          ratio,
          repeating: age < 0.4,
          familiar:
            age < 0.55 &&
            Math.abs(Math.log((ratio + 0.01) / (prev.ratio + 0.01))) < 0.38,
        })
        this.voices.set(m, hit)
      }
      events.push(hit)
    }
    this.watermark = watermark
    return events
  }
}
