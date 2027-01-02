export const phases = [
  '听懂',
  '找到琴键',
  '学习动作',
  '分段练习',
  '加入节奏',
  '减少辅助',
  '独立完成',
]
export const ranks = [
  '尚未学习',
  '正在学习',
  '能够跟弹',
  '能够独立演奏',
  '已经稳定掌握',
]
export const independent = (lesson) =>
  ['独立', '主题考核'].includes(lesson?.[5])
export const edition = 'seven-1'
// A historical report keeps its original title and range. Never assign a
// mark to a new chapter just because it happens to use the same number.
export function restore(last, work) {
  if (!last || last.chapter < 0 || !work || last.edition === edition)
    return last
  const i = work.lessons.findIndex(
    ([, a, b, h]) => a === last.from && b === last.end && h === last.hand,
  )
  return { ...last, chapter: i, edition, guided: i >= 0 && last.guided }
}
export function rank(work, chapter, history) {
  const reports = history.filter(
    (r) => r.edition === edition && r.id === work.id && r.chapter === chapter,
  )
  if (!reports.length) return 0
  const valid = reports.filter(
    (r) => !r.stats?.pending && !r.interrupted && !r.unresolved && !r.skipped,
  )
  const complete = valid.filter((r) => r.pass)
  if (!complete.length) return 1
  const independentRuns = complete.filter(
    (r) => r.stage === 4 && !r.stats.pauses && !r.errors.length,
  )
  if (!independentRuns.length) return 2
  // Two clean, separate unassisted takes. Joining the loop twice is one take.
  const reliable = valid.filter((r) => r.stage === 4 && !r.task).slice(0, 2)
  if (
    reliable.length === 2 &&
    reliable.every((r) => independentRuns.includes(r)) &&
    reliable[0].source === reliable[1].source &&
    reliable[0].date - reliable[1].date >= 86400000
  )
    return 4
  return 3
}
export function lessonMode(lesson) {
  return independent(lesson) ? '考核' : '等待跟弹'
}
export function lessonTask(groups, task) {
  if (!task || !groups.length) return groups
  if ((task.type === 'slice' || task.type === 'split') && !groups[task.start])
    return []
  if (task.type === 'slice') return groups.slice(task.start, task.end)
  if (task.type === 'split')
    return groups[task.start].notes.map((n, i) => ({
      notes: [{ ...n, q: i, d: 1 }],
      keys: [n.m],
      q: i,
      bar: n.bar,
    }))
  const scoped =
    task.scope?.type === 'slice' ? lessonTask(groups, task.scope) : groups
  const notes = scoped.flatMap((g) => g.notes)
  if (task.type === 'triplets') {
    const pattern = [60, 62, 64, 62]
    return Array.from({ length: 12 }, (_, i) => {
      const m = pattern[Math.floor(i / 3)],
        q = i / 3
      return {
        q,
        bar: 1,
        keys: [m],
        notes: [
          {
            id: 'triplet-' + i,
            bar: 1,
            q,
            d: 0.27,
            hand: '右手',
            m,
            vel: i % 3 === 0 ? 0.68 : 0.52,
          },
        ],
      }
    })
  }
  if (task.type === 'keys') {
    const keys = [...new Set(notes.map((n) => n.m))].sort((a, b) => a - b)
    return exercise(keys, notes)
  }
  const p = groups.slice(0, 3).map((g) => g.keys[0]),
    [a, b, c] = p
  const drills = {
    重复: [a, a, groups[2]?.keys[0], groups[2]?.keys[0], a, a],
    级进: [a, c, groups[3]?.keys[0], c, a],
    交替: [a, b, a, b, a, b],
    三拍: [a, a, a, b, b, b],
    分解: [p, a, b, c, p],
  }
  return exercise(drills[task.kind], notes)
}
function exercise(sequence, notes) {
  return sequence.map((x, i) => {
    const keys = [x].flat()
    const played = keys.map((m) => {
      const note = notes.find((n) => n.m === m)
      return {
        ...note,
        q: i,
        d: 0.78,
        hold: null,
        vel: i % 3 === 0 ? 0.77 : 0.56,
      }
    })
    return { keys, notes: played, q: i, bar: played[0].bar }
  })
}
export function practiceSummary(r) {
  const attacks = (r.events || []).filter(
    (e) => e.verdict === '正确' && Number.isFinite(e.q),
  )
  const rates = [],
    repeats = []
  for (let i = 1; i < attacks.length; i++) {
    const a = attacks[i - 1],
      b = attacks[i]
    if (b.q <= a.q || b.t <= a.t) continue
    rates.push({ bar: b.bar, dt: (b.t - a.t) / (b.q - a.q) })
    if (a.m === b.m) repeats.push(b)
  }
  const times = rates.map((x) => x.dt).sort((a, b) => a - b)
  const median = times[Math.floor(times.length / 2)]
  const breaks =
    times.length >= 3 ? rates.filter((x) => x.dt > median * 1.6) : []
  const issues = new Map()
  for (const e of r.errors || [])
    issues.set(e.bar, (issues.get(e.bar) || 0) + 1)
  const problem =
    [...issues].sort((x, y) => y[1] - x[1])[0]?.[0] || breaks[0]?.bar
  return { problem, repeats: repeats.length, breaks, intervals: times.length }
}
