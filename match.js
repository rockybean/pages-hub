export function groups(notes) {
  const out = []
  for (const n of notes) {
    if (!out.length || n.q - out.at(-1).q > 0.02)
      out.push({ bar: n.bar, q: n.q, notes: [], keys: [] })
    const g = out.at(-1)
    g.notes.push(n)
    if (!g.keys.includes(n.m)) g.keys.push(n.m)
  }
  return out
}
// Online local alignment. A skip costs less than a substitution but more than a tempo change.
export function align(seq, i, keys, history, period) {
  const last = history.at(-1)
  let best = { cost: 1, index: i }
  for (let j = Math.max(0, i - 8); j < Math.min(seq.length, i + 5); j++) {
    const g = seq[j]
    if (g.keys.length !== keys.length || g.keys.some((n) => !keys.includes(n)))
      continue
    const predicted = last ? (g.q - last.q) * period : 0
    const elapsed = last ? history.now - last.t : 0
    const timing =
      predicted > 0
        ? Math.min(0.38, Math.abs(elapsed / predicted - 1) * 0.25)
        : 0
    const cost = (j >= i ? (j - i) * 0.18 : 0.49 + (i - j) * 0.035) + timing
    if (cost < best.cost) best = { cost, index: j }
  }
  return best.index
}
export function classify(g, events) {
  const certain = events.filter((e) => e.confidence >= 0.6),
    keys = [...new Set(certain.map((e) => e.m))]
  const missing = g.keys.filter((m) => !keys.includes(m)),
    extras = certain.filter((e) => !g.keys.includes(e.m))
  if (extras.some((e) => e.confidence >= 0.85))
    return missing.length ? '错误音高' : '多余音符'
  if (extras.length || events.some((e) => e.confidence < 0.6)) return '待确认'
  if (missing.length && events.some((e) => e.confidence < 0.85)) return '待确认'
  if (missing.length) return events.length ? '和弦缺音' : '遗漏音符'
  return '正确'
}
