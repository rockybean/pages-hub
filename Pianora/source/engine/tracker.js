import { templates, alternate } from './projection.js'
export function thresholdFor(m) {
  return m < 45 ? 0.55 : m < 85 ? 0.55 : 0.65
}
export class Tracker {
  constructor() {
    this.active = new Map()
    this.states = new Map()
    this.last = new Map()
  }
  candidate(n) {
    this.states.set(n.m, this.active.has(n.m) ? 'reattack' : 'candidate')
  }
  observe(peaks, t, threshold, a) {
    const events = []
    for (const [m, e] of this.active) {
      if (
        peaks.some(
          (p) =>
            p.v > Math.max(threshold, e.strength * 0.06) &&
            [templates, alternate].some((bank) =>
              bank[m - 21].partials.some(
                ([f]) =>
                  Math.abs((f * a) / 440 - p.f) < Math.max(3.5, 0.023 * f),
              ),
            ),
        )
      )
        e.seen = t
      if (t - e.seen > (m >= 85 ? 0.065 : m < 45 ? 0.15 : 0.105)) {
        this.states.set(m, 'ended')
        events.push({ ...e, end: e.seen, duration: e.seen - e.t, off: true })
        this.active.delete(m)
      } else this.states.set(m, e.seen < t ? 'decaying' : 'sustained')
    }
    return events
  }
  accept(notes, attack, t, threshold, recent) {
    const events = []
    for (const n of notes) {
      const old = this.active.get(n.m),
        prev = this.last.get(n.m)
      if (
        prev &&
        attack.t - prev.t < 0.102 &&
        !attack.gap &&
        !attack.transient &&
        !attack.strike &&
        attack.strength < 0.68
      )
        continue
      if (
        prev &&
        n.m > 80 &&
        attack.t - prev.t < 0.65 &&
        (n.strength < prev.strength * 0.52 ||
          (attack.strength < 0.42 &&
            !attack.gap &&
            n.strength < prev.strength * 0.82))
      )
        continue
      if (
        n.strength <
          Math.max(threshold * (n.m >= 85 ? 1 : 1.5), recent * 0.05) ||
        (old && n.strength < old.strength * 0.26)
      )
        continue
      if (
        old &&
        n.m > 76 &&
        n.strength < old.strength * 0.48 &&
        attack.strength < 0.5
      )
        continue
      const state =
        n.confidence >= thresholdFor(n.m) && notes.length <= 10
          ? 'confirmed'
          : n.confidence < 0.35
            ? 'unconfirmed'
            : 'pending'
      const e = {
        ...n,
        t: attack.t,
        seen: t,
        source: 'mic',
        end: null,
        duration: null,
        onsetConfidence: attack.strength,
        state,
      }
      if (state === 'confirmed') {
        if (old)
          events.push({
            ...old,
            end: attack.t,
            duration: attack.t - old.t,
            off: true,
          })
        this.states.set(n.m, 'confirmed')
        this.active.set(n.m, e)
        this.last.set(n.m, e)
      }
      events.push(e)
    }
    return events
  }
}
