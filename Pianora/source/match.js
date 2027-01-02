export function groups(notes) {
  const out = []
  for (const n of notes) {
    if (!out.length || n.q - out.at(-1).q > 0.02)
      out.push({ bar: n.bar, q: n.q, notes: [], keys: [] })
    const g = out.at(-1)
    if (n.roll) g.roll = n.roll
    g.notes.push(n)
    if (!g.keys.includes(n.m)) g.keys.push(n.m)
  }
  return out
}
export const confirmed = (e) =>
  e.state ? e.state === 'confirmed' : e.confidence >= 0.85
export function breakdown(g, events) {
  const keys = [...new Set(events.filter(confirmed).map((e) => e.m))]
  const pending = [
    ...new Set(events.filter((e) => !confirmed(e)).map((e) => e.m)),
  ].filter((m) => !keys.includes(m))
  return {
    keys,
    confirmed: keys.filter((m) => g.keys.includes(m)),
    missing: g.keys.filter((m) => !keys.includes(m) && !pending.includes(m)),
    extra: keys.filter((m) => !g.keys.includes(m)),
    pending,
  }
}
export function classify(g, events, windowMs = Infinity) {
  events = events.filter((e) => !e.off && e.m != null)
  const { keys, missing, extra, pending } = breakdown(g, events)
  if (extra.length) {
    if (extra.some((m) => missing.some((k) => Math.abs(m - k) % 12 === 0)))
      return '八度错误'
    return missing.length ? '错误音高' : '多余音符'
  }
  if (pending.length) return '待确认'
  if (missing.length) return keys.length ? '和弦缺音' : '遗漏音符'
  if (keys.length > 1 && Number.isFinite(windowMs)) {
    const times = events.filter(confirmed).map((e) => e.t)
    if ((Math.max(...times) - Math.min(...times)) * 1000 > windowMs + 1e-5)
      return '和弦起音分散'
  }
  if (g.roll && keys.some((m, i) => i && (m - keys[i - 1]) * g.roll < 0))
    return '琶音顺序'
  return '正确'
}
export const profiles = {
  minor: { window: 118, back: 14, ahead: 4, elasticity: 0.32 },
  melody: { window: 122, back: 14, ahead: 4, elasticity: 0.32 },
  rain: { window: 146, back: 14, ahead: 4, elasticity: 0.32 },
  candour: { window: 116, back: 14, ahead: 4, elasticity: 0.32 },
  turca: { window: 82, back: 14, ahead: 4, elasticity: 0.32 },
  leaf: { window: 91, back: 14, ahead: 4, elasticity: 0.32 },
  dream: { window: 145, back: 14, ahead: 4, elasticity: 0.32 },
  sonata: { window: 82, back: 14, ahead: 4, elasticity: 0.32 },
  farmer: { window: 125, back: 10, ahead: 3, elasticity: 0.29 },
  arabesque: { window: 84, back: 14, ahead: 3, elasticity: 0.35 },
  moonlight: { window: 140, back: 16, ahead: 3, elasticity: 0.43 },
  star: { window: 145, back: 8, ahead: 2, elasticity: 0.21 },
  ode: { window: 120, back: 9, ahead: 3, elasticity: 0.29 },
  bach: { window: 88, back: 16, ahead: 4, elasticity: 0.38 },
  elise: { window: 90, back: 14, ahead: 3, elasticity: 0.42 },
  minuet: { window: 125, back: 9, ahead: 2, elasticity: 0.25 },
  imported: { window: 130, back: 8, ahead: 3, elasticity: 0.28 },
}
export function chordWindow(g, id, tempo, tolerance = 145) {
  const profile = profiles[id] || profiles.imported
  if (g?.roll) return Math.min(800, Math.max(240, 54000 / tempo))
  return Math.max(
    65,
    Math.min(
      280,
      Math.round(
        ((profile.window * tolerance) / 145) *
          Math.min(1.15, Math.sqrt(90 / tempo)),
      ),
    ),
  )
}
export function estimatePeriod(history, fallback) {
  const periods = []
  for (let j = Math.max(1, history.length - 5); j < history.length; j++) {
    const a = history[j - 1],
      b = history[j]
    if (b.q <= a.q || b.t - a.t > 3) continue
    const p = (b.t - a.t) / (b.q - a.q)
    if (p > 0.14 && p < 2.2) periods.push(p)
  }
  periods.sort((a, b) => a - b)
  return periods.length
    ? 0.55 * fallback + 0.45 * periods[Math.floor(periods.length / 2)]
    : fallback
}
const same = (a, b) => a.length === b.length && a.every((m) => b.includes(m))
// Local online alignment. Repeated motifs are resolved by preceding attacks,
// timing and displacement, never by modifying acoustic evidence.
export function align(seq, i, keys, history, period, id) {
  const last = history.at(-1),
    profile = profiles[id] || profiles.imported
  if (!keys.length || !seq[i] || same(seq[i].keys, keys)) return i
  if (
    last?.keys &&
    same(last.keys, keys) &&
    history.now - last.t < period * 0.7
  )
    return i
  if (
    seq[i].keys.length > keys.length &&
    keys.every((m) => seq[i].keys.includes(m))
  )
    return i
  if (keys.some((m) => seq[i].keys.some((k) => m !== k && (m - k) % 12 === 0)))
    return i
  let best = { cost: 1, index: i }
  for (
    let j = Math.max(0, i - profile.back);
    j < Math.min(seq.length, i + profile.ahead + 1);
    j++
  ) {
    const g = seq[j]
    if (!same(g.keys, keys) || Math.abs(g.bar - seq[i].bar) > 2) continue
    const predicted = last ? (g.q - last.q) * period : 0,
      elapsed = last ? history.now - last.t : 0
    const timing =
      predicted > 0
        ? Math.min(0.4, Math.abs(elapsed / predicted - 1) * profile.elasticity)
        : 0
    let cost = (j >= i ? (j - i) * 0.19 : 0.45 + (i - j) * 0.032) + timing
    for (let z = 1; z <= 3 && j >= z; z++) {
      const prior = history.at(-z)?.keys
      if (prior && same(seq[j - z].keys, prior)) cost -= 0.1 / z
    }
    if (j < i && seq[j - 1]?.bar !== g.bar) cost -= 0.12
    if (cost < best.cost) best = { cost, index: j }
  }
  return best.index
}

// Keep grace notes separate from chords. In fast passages a fixed merge
// window would consume the next attack even on a perfect MIDI performance.
export function groupWindow(seq, i, id, tempo, tolerance, period) {
  const group = seq[i],
    max = chordWindow(group, id, tempo, tolerance)
  if (!seq[i + 1] || group.roll) return max
  return Math.min(
    max,
    Math.max(12, (seq[i + 1].q - group.q) * Math.min(1, period) * 640),
  )
}

// Keep the alignment clock alive across a run of missing or partial chords.
// Timing can rank *complete* observed groups, never supply missing notes.
// A single misplaced attack may move the clock only a fraction of a beat.
function microphonePosition(seq, i, keys, session, t) {
  const g = seq[i],
    history = session.history
  const last = history.at(-1)
  if (!g) return i
  let clock = session.clock
  if (
    !clock ||
    t < clock.time ||
    t - clock.time > 3 ||
    i < clock.index ||
    !session.trail?.length
  ) {
    clock = session.clock = {
      time: t,
      q: g.q,
      period: session.period,
      index: i,
    }
  }
  // Timing anchors also accept the partial observation of a polyphonic
  // group. They never advance the cursor, change a verdict or add a pitch.
  const anchor = (q) => {
    const prior = clock.anchor
    if (!prior || q - prior.q >= 0.72) {
      if (prior) {
        const period = (t - prior.t) / (q - prior.q)
        if (period > clock.period * 0.65 && period < clock.period * 1.45)
          clock.period += 0.48 * (period - clock.period)
      }
      clock.anchor = { t, q }
    }
    clock.q +=
      Math.sign(q - clock.q) * Math.min(0.8, Math.abs(q - clock.q) * 0.78)
  }
  const expected = clock.q + (t - clock.time) / clock.period
  clock.time = t
  clock.q = expected
  clock.index = i
  const timeError = Math.max(0.044 / clock.period, 0.11)
  const span = Math.max(0.25, expected - g.q)
  let best = Infinity,
    at = i
  // If several chord groups were only partially heard, use their sequence
  // as weak context to re-lock at the next independently complete group.
  // This never credits the context notes as correctly played.
  let partial,
    overlap = 0
  for (let j = i; j < seq.length && j <= i + 64; j++) {
    const target = seq[j]
    if (target.q > expected + timeError + Math.min(1.2, span * 0.21) && j !== i)
      break
    const distance = Math.abs(target.q - expected)
    if (!same(keys, target.keys)) {
      if (distance < 0.33) {
        const shared = keys.filter((m) => target.keys.includes(m)).length
        const vote =
          (2 * shared) / (keys.length + target.keys.length) - distance
        if (vote > overlap && vote > 0.26) {
          overlap = vote
          partial = target.q
        }
      }
      continue
    }
    if (j !== i && distance > Math.max(timeError, 0.34 * span)) continue
    if (
      j !== i &&
      expected - g.q < 0.12 &&
      keys.some((m) => g.keys.some((n) => Math.abs(m - n) === 12))
    )
      continue
    // Only leave an incomplete octave/chord when a later attack has
    // arrived at a distinct position in the stream.
    if (j !== i && !last && session.trail.length < 2) continue
    if (
      j !== i &&
      keys.every((m) => g.keys.includes(m)) &&
      (!last || expected - g.q < 0.16 || session.trail.length < 2)
    )
      continue
    let hits = 0
    if (span > 1.1 && session.trail.length > 1) {
      let end = j
      for (let k = session.trail.length - 2; k >= 0; k--) {
        const past = session.trail[k]
        const ahead = (t - past.t) / clock.period
        if (ahead > 3.5) break
        for (let l = end - 1; l >= Math.max(0, i - 1); l--) {
          const err = target.q - seq[l].q - ahead
          if (err > 0.16 + ahead * 0.23) break
          if (Math.abs(err) > 0.16 + ahead * 0.23) continue
          const shared = past.keys.filter((m) => seq[l].keys.includes(m)).length
          if (!shared) continue
          hits += (2 * shared) / (seq[l].keys.length + past.keys.length)
          end = l
          break
        }
      }
    }
    const cost = distance + 0.004 * (j - i) - Math.min(4, hits) * 0.42
    if (cost < best) {
      best = cost
      at = j
    }
  }
  if (Number.isFinite(best)) {
    anchor(seq[at].q)
    return at
  }
  if (partial !== undefined) anchor(partial)
  return i
}

// Compare a short run of actual (including previously unmatched) inputs
// against nearby phrases. Repeated arpeggios frequently share one key;
// require a sequence before rewinding at speed. No candidate is generated
// here: every anchor must be the complete set of performed pitches.
export function follow(seq, i, keys, session, id, t) {
  const { history, period } = session
  history.now = t
  const trail = (session.trail ??= [])
  const gap = t - (trail.at(-1)?.t ?? t)
  if (gap > 3 || gap < 0) trail.length = 0
  trail.push({ keys, t })
  if (trail.length > 8) trail.shift()
  const g = seq[i]
  if (!g || !keys.length) return i
  if (session.microphone) {
    if (gap > 3 || gap < 0 || trail.length === 1) session.clock = null
    return microphonePosition(seq, i, keys, session, t)
  }
  const fallback = align(seq, i, keys, history, period, id)
  if (
    !same(g.keys, keys) &&
    ((keys.length < g.keys.length && keys.every((k) => g.keys.includes(k))) ||
      keys.some((m) => g.keys.some((k) => m !== k && (m - k) % 12 === 0)))
  )
    return i
  const profile = profiles[id] || profiles.imported
  const fast = gap < 0.62 && trail.length > 1
  const last = history.at(-1)
  const elapsed = last ? t - last.t : 0
  const expected = last ? last.q + Math.min(5, elapsed / period) : g.q
  let winner = i,
    best = -Infinity
  if (trail.length >= 3) {
    for (
      let j = Math.max(0, i - profile.back);
      j < Math.min(seq.length, i + Math.max(12, profile.ahead) + 1);
      j++
    ) {
      if (Math.abs(seq[j].bar - g.bar) > 2 || !same(seq[j].keys, keys)) continue
      let n = 1,
        change = false
      while (
        n < trail.length &&
        j >= n &&
        same(seq[j - n].keys, trail.at(-n - 1).keys)
      ) {
        if (!same(seq[j - n].keys, keys)) change = true
        n++
      }
      // One insertion or deletion between exact anchors is permitted
      // when regaining position. Never add pitches to the current chord.
      let edit = 0
      if (n >= 2 && n < trail.length && j >= n) {
        for (const [skipScore, skipInput] of [
          [1, 0],
          [0, 1],
        ]) {
          let k = n
          while (
            j >= k + skipScore &&
            k + skipInput < trail.length &&
            same(seq[j - k - skipScore].keys, trail.at(-k - 1 - skipInput).keys)
          )
            k++
          if (k >= 4 && k > n) {
            n = k
            edit = 0.65
            break
          }
        }
      }
      if (n < 3 || !change) continue
      const score =
        n -
        edit -
        Math.min(2, Math.abs(seq[j].q - expected) * 0.48) -
        Math.abs(j - i) * 0.075 -
        (j < i && fast ? 0.9 : 0)
      if (score > best) {
        best = score
        winner = j
      }
    }
  }
  if (
    winner !== i &&
    best >= 2.2 &&
    (!same(g.keys, keys) || session.streak > 1)
  )
    return winner
  if (fallback < i && fast && trail.length >= 2) return i
  return fallback
}

// Missing evidence and low-certainty conflicts must not become student errors.
// This layer cannot turn a rejected group into a pass.
export function practiceVerdict(g, events, span, microphone) {
  const verdict = classify(g, events, span)
  if (!microphone || verdict === '正确') return verdict
  if (
    verdict === '和弦缺音' ||
    verdict === '遗漏音符' ||
    events.some((e) => !e.off && !g.keys.includes(e.m) && e.confidence < 0.85)
  )
    return '待确认'
  return verdict
}
