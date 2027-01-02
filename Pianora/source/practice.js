import { edition } from './learning.js'
// One observation per target. Store complete pitches and the references
// needed to distinguish missed notes from an unresolved microphone input.
export function observation(group, parts, verdict, index, lap, offset) {
  return {
    bar: group.bar,
    index,
    lap,
    expected: group.keys,
    played: parts.keys,
    pending: parts.pending,
    verdict,
    correct: parts.confirmed.length,
    extra: parts.extra.length,
    missed: parts.missing.length,
    ...(Number.isFinite(offset) ? { offset } : {}),
  }
}
export function summarize(observations = []) {
  const s = {
    correct: 0,
    extra: 0,
    missed: 0,
    unknown: 0,
    attacks: 0,
    complete: 0,
    chords: 0,
    partial: 0,
  }
  for (const row of observations) {
    if (row.pending.length || row.verdict === '待确认') {
      s.unknown++
      continue
    }
    s.correct += row.correct
    s.extra += row.extra
    s.missed += row.missed
    s.attacks++
    if (row.expected.length > 1) {
      s.chords++
      if (row.verdict === '正确') s.complete++
      else if (row.correct > 0) s.partial++
    }
  }
  return s
}
export function ratio(a, b) {
  return b ? Math.round((100 * a) / b) + '%' : '—'
}
// Consolidate errors across attempts, without mixing a technical drill
// with a score or treating a retry as evidence for the rest of the bar.
export function trouble(history) {
  const rows = new Map()
  const key = (r, bar) => JSON.stringify([r.id, r.hand, bar])
  for (const r of [...history].sort((a, b) => a.date - b.date)) {
    if (r.interrupted || r.unresolved || r.stats?.pending || r.skipped) continue
    if (r.task && r.task.type !== 'slice') continue
    const affected = new Set()
    for (const e of r.errors || []) {
      if (
        !e.bar ||
        ['跳过', '待确认', '无法确认', '跟谱位置丢失'].includes(e.reason)
      )
        continue
      const k = key(r, e.bar)
      const row = rows.get(k) || { n: 0, errors: new Map() }
      row.errors.set(e.reason, (row.errors.get(e.reason) || 0) + 1)
      Object.assign(row, {
        bar: e.bar,
        id: r.id,
        n: row.n + 1,
        date: r.date,
        hand: r.hand,
        chapter: r.chapter,
        edition: r.edition,
        tempo: r.tempo,
      })
      row.reason = [...row.errors].sort((a, b) => b[1] - a[1])[0][0]
      rows.set(k, row)
      affected.add(k)
    }
    if (
      !r.task &&
      r.coverage === r.total &&
      ((r.taskClean && !r.errors?.length) || r.cleanLoops >= 2)
    ) {
      for (const e of r.observations || []) {
        const k = key(r, e.bar)
        if (
          (!affected.has(k) || r.cleanLoops >= 2) &&
          e.verdict === '正确' &&
          !e.pending.length
        )
          rows.delete(k)
      }
    }
  }
  return [...rows.values()]
    .filter((r) => r.n >= 2)
    .sort((a, b) => b.n - a.n || b.date - a.date)
}
export function weekly(history, now = new Date()) {
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6 + i)
    return {
      start: d.getTime(),
      label: d.getMonth() + 1 + '/' + d.getDate(),
      seconds: 0,
      sessions: 0,
      hit: 0,
      attempts: 0,
      chords: 0,
      complete: 0,
      within: 0,
      timed: 0,
    }
  })
  const end = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + 1,
  ).getTime()
  for (const r of history) {
    const until = r.date + (r.seconds || 0) * 1000
    for (let i = 0; i < days.length; i++) {
      const d = days[i],
        next = days[i + 1]?.start ?? end
      d.seconds +=
        Math.max(0, Math.min(until, next) - Math.max(r.date, d.start)) / 1000
      if (r.date < d.start || r.date >= next) continue
      d.sessions++
      d.hit += r.hits || 0
      d.attempts += (r.hits || 0) + (r.wrong || 0)
      for (const k of ['chords', 'complete', 'within', 'timed'])
        d[k] += r.stats?.[k] || 0
    }
  }
  return days
}
export function retrySection(issue, w) {
  return {
    bar: issue.bar,
    from: issue.bar,
    end: issue.bar,
    hand: issue.hand || '双手',
    slow: true,
    savedLoop: true,
    original: issue.tempo || w.tempo,
    returnTo:
      issue.edition === edition && w.lessons?.[issue.chapter]
        ? issue.chapter
        : null,
  }
}
