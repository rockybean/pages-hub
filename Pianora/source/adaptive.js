// Pianora Adaptive Learning Engine 1.0. Pure, local, and independent of the DSP.
// Reports are the ledger. Deleting a report also removes its influence.
import { summarize } from './practice.js'
export const dimensions = [
  '琴键定位',
  '音符准确度',
  '节奏稳定性',
  '重复音控制',
  '旋律连贯性',
  '和弦演奏',
  '左右手协调',
  '独立识谱',
]
export const states = ['待评估', '正在学习', '初步掌握', '稳定掌握', '熟练运用']
export const levels = [
  '从未学习钢琴',
  '能够弹奏简单旋律',
  '已经会双手演奏',
  '具有一定钢琴基础',
]
const day = 86400000
export const tests = [0, 2, 3, 4, 8, 12, 13, 9, 22]
export const routes = [
  [0, 2, 3, 4, 8, 6, 9, 12, 13, 22],
  [8, 6, 4, 9, 12, 13, 22, 14, 15],
  [9, 13, 14, 15, 17, 18, 20, 22],
  [15, 16, 18, 17, 21, 22],
]
export const strategies = {
  star: [2, 7, '重复音要先松键，再按下。两次起音间保持一拍。'],
  ode: [1, 4, '把前一句的尾音连到下一句的开头，换指时继续数拍。'],
  bach: [2, 5, '先听本小节的分解和弦，再把最后四音接入下一组和声。'],
  elise: [2, 8, '先稳定交替触键，再加入左手。主题与完整作品分开检验。'],
  minuet: [0, 7, '按强、弱、弱数三拍，两手对准第一拍。'],
  farmer: [1, 7, '先唱左手的旋律，右手和弦轻一些，别盖住低声部。'],
  arabesque: [1, 6, '每四音为一组，预备下一指。清楚连弹后再提速。'],
  minor: [2, 8, '三拍一组，保持第一拍清楚。单练换段前后的低音。'],
  melody: [1, 7, '哼唱上声部，左手每两音对齐一次旋律。'],
  candour: [1, 6, '把右手四音连成小弧线，左手轻轻托住和弦。'],
  rain: [2, 7, '先把相邻和弦各弹一次，找出变化音再恢复重复。'],
  leaf: [1, 6, '把三次下行拆开，先连稳换手位的两个音。'],
  dream: [3, 8, '先唱最高声部，听清内声交接后再加低音。'],
  sonata: [4, 13, '慢练跑动中的换指位置，组末带上下一拍。'],
  turca: [2, 12, '把短音分为四音一组，先降速再接下一拍的落点。'],
  moonlight: [2, 5, '保持内声三连音均匀。单听低音，再叠加旋律。'],
}
export function placement(level) {
  return tests.slice(0, [3, 5, 8, 9][level] || 0)
}
export const testMode = (i) =>
  i === 4 ? '固定速度' : i === 22 ? '考核' : '等待跟弹'
export const scope = (r) =>
  [r.id, r.chapter, r.from, r.to, r.hand, r.source].join('/')
function evidence(r) {
  if (
    !r.stats ||
    !Array.isArray(r.errors) ||
    !r.observations?.length ||
    r.interrupted ||
    r.stats?.pending ||
    r.unresolved ||
    r.skipped ||
    r.observations.some((x) => x.pending?.length || x.verdict === '待确认')
  )
    return null
  const s = summarize(r.observations)
  if (
    (!s.correct && !s.extra) ||
    (!r.completed && r.coverage !== r.total && !r.errors?.length)
  )
    return null
  const accurate = s.correct / (s.correct + s.extra + s.missed)
  const complete =
    r.total > 0 && r.coverage === r.total && r.completed !== false
  const timed = r.mode === '固定速度' && r.stats?.timed > 0
  const ok =
    complete &&
    accurate >= 0.9 &&
    !r.stats?.pauses &&
    (!timed || r.stats.within / r.stats.timed >= 0.85)
  const solo = r.mode === '考核' && r.stage === 4 && !r.task
  const i = Number(r.id.split('study-')[1])
  const repeats = r.observations.some(
    (o, j, a) =>
      j > 0 &&
      o.index === a[j - 1].index + 1 &&
      o.expected.some((n) => a[j - 1].expected.includes(n)),
  )
  const two = r.hand === '双手' && (r.parts === 2 || [9, 17, 18].includes(i))
  const dimensions = [1]
  if ([0, 1].includes(i) || r.task?.type === 'keys') dimensions.push(0)
  if (timed) dimensions.push(2)
  if (repeats) dimensions.push(3)
  if (s.attacks >= 4 && s.chords === 0 && !repeats) dimensions.push(4)
  if (s.chords && r.task?.type !== 'split') dimensions.push(5)
  if (two && !r.task) dimensions.push(6)
  if (solo) dimensions.push(7)
  return { r, s, ok, solo, timed, dimensions, accurate }
}
export function profile(history, source) {
  const list = history
    .filter((r) => !source || source === r.source)
    .map(evidence)
    .filter(Boolean)
  return dimensions.map((label, k) => {
    const relevant = list.filter((x) => x.dimensions.includes(k))
    const takes = relevant
      .filter((x) => x.r.source === relevant[0].r.source)
      .slice(0, 8)
    if (!takes.length) return { label, level: 0 }
    const good = takes.filter(
      (x) => x.ok && (k !== 5 || x.s.complete === x.s.chords),
    )
    const span = good.length ? good[0].r.date - good.at(-1).r.date : 0
    const steady =
      span >= day && takes.slice(0, 2).every((x) => good.includes(x))
    const fluent =
      steady &&
      span >= day * 7 &&
      good.filter((x) => x.solo || x.timed).length >= 3 &&
      good.length >= takes.length * 0.85
    const { r, s } = takes[0]
    const basis = [
      r.reaction != null ? '首次触键 ' + r.reaction + ' ms' : '定位任务',
      '确认正确 ' + s.correct + ' 音，额外 ' + s.extra + ' 音',
      '拍内 ' + r.stats.within + ' / ' + r.stats.timed,
      '有独立重复起音的片段',
      '停顿 ' + r.stats.pauses + ' 次，漏音 ' + s.missed,
      '完整和弦 ' + s.complete + ' / ' + s.chords,
      '双手任务 · 覆盖 ' + r.coverage + ' / ' + r.total,
      '无键名与高亮 · 覆盖 ' + r.coverage + ' / ' + r.total,
    ][k]
    return {
      label,
      r,
      basis,
      level: fluent
        ? 4
        : steady
          ? 3
          : good.length && good.length >= takes.length * 0.5
            ? 2
            : 1,
      good: good.length,
      n: takes.length,
    }
  })
}
export function reviews(history, changes = {}) {
  const groups = new Map()
  for (const r of history) {
    if (r.task || !(r.chapter >= 0) || !evidence(r)) continue
    const key = scope(r)
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key).push(r)
  }
  const out = []
  for (const [key, rs] of groups) {
    const r = rs[0]
    if (!rs.some((t) => t.pass)) continue
    // A same-session replay cannot advance the calendar repeatedly.
    let streak = 0,
      anchor = 0
    for (const t of rs.slice().reverse()) {
      if (!t.pass || t.errors.length) {
        streak = anchor = 0
        continue
      }
      if (evidence(t).solo && t.date - anchor >= day * 0.8) {
        streak++
        anchor = t.date
      }
    }
    const gap =
      !r.pass || r.errors.length
        ? 10 / 1440
        : [20 / 1440, 1, 3, 7, 14][Math.min(4, streak)]
    const edit = changes[key]?.date === r.date ? changes[key] : null
    out.push({
      r,
      key,
      due: edit?.due ?? r.date + gap * day,
      skip: !!edit?.skip,
      streak,
    })
  }
  return out.sort((a, b) => a.due - b.due)
}
export function issue(r, e) {
  const row = r.observations?.find(
    (o) =>
      o.bar === e.bar &&
      (e.index == null || e.index === o.index) &&
      o.verdict === e.reason,
  )
  if (/早|晚/.test(e.reason)) return '节奏不稳'
  if (/八度|多余|和弦/.test(e.reason)) return e.reason
  if (
    row &&
    row.index > 0 &&
    r.observations.some(
      (o) =>
        o.index === row.index - 1 &&
        o.expected.some((m) => row.expected.includes(m)),
    )
  )
    return '重复音困难'
  if (e.reason === '乐句停顿' && r.parts === 2) return '双手衔接停顿'
  return e.reason
}
export function weaknesses(history) {
  const map = new Map(),
    closed = new Set()
  for (const r of history) {
    if (!evidence(r) || r.task) continue
    const k = (b) => [r.id, r.hand, b, r.source].join('/')
    if ((!r.coach?.tag || r.coach.final) && r.taskClean && !r.errors.length)
      for (const o of r.observations) closed.add(k(o.bar))
    for (const e of r.errors) {
      if (
        !e.bar ||
        closed.has(k(e.bar)) ||
        /跳过|待确认|无法确认|位置丢失/.test(e.reason)
      )
        continue
      const reason = issue(r, e),
        id = k(e.bar) + '/' + reason
      if (!map.has(id)) map.set(id, { reason, bar: e.bar, r, n: 0 })
      map.get(id).n++
    }
  }
  return [...map.values()].sort(
    (a, b) => (b.n >= 2) - (a.n >= 2) || b.r.date - a.r.date || b.n - a.n,
  )
}
export const drillOptions = (w, i = 0, mode = '等待跟弹') => {
  const [, bar, end, hand] = w.lessons[i]
  return {
    bar,
    from: bar,
    end,
    hand,
    mode,
    chapter: i,
    savedStage: mode === '考核' ? 4 : mode === '固定速度' ? 3 : 0,
  }
}
export function repair(weak, w, history) {
  const { reason, r, bar } = weak
  const rows = r.observations.filter((o) => o.bar === bar)
  const firstIndex = r.barStarts?.[bar] ?? Math.min(...rows.map((o) => o.index))
  const sub = rows.find((o) => o.expected.length > 1 && o.verdict !== '正确')
  const speed = [50, 65, 80, 90, 100]
  const target = Math.max(
    0,
    speed.findLastIndex((v) => v * w.tempo <= 100 * r.tempo),
  )
  const bpm = Math.round((w.tempo * speed[Math.max(0, target - 1)]) / 100)
  const base = {
    bar,
    from: bar,
    end: bar,
    chapter: -1,
    mode: '等待跟弹',
    hand: r.hand,
    savedTempo: bpm,
  }
  const plan = []
  const step = (title, options = {}, work = w) =>
    plan.push({ title, w: work, opts: { ...base, ...options } })
  if (reason === '节奏不稳') step('先把音弹稳，再跟拍', { mode: '等待跟弹' })
  else if (sub && /和弦/.test(reason)) {
    step('逐键定位，再合起来', {
      task: { type: 'split', start: sub.index - firstIndex },
    })
  } else if (r.hand === '双手' && r.handsByBar?.[bar]?.length === 2) {
    for (const hand of w.id === 'farmer' ? ['左手', '右手'] : ['右手', '左手'])
      step('先练' + hand, { hand })
  } else if (rows.length > 4) {
    const start = Math.max(
      0,
      (rows.find((o) => o.verdict !== '正确')?.index ?? rows[0].index) -
        firstIndex -
        1,
    )
    step('缩短到四组音', { task: { type: 'slice', start, end: start + 4 } })
  }
  step(reason === '节奏不稳' ? '慢速跟拍' : '慢速连弹', {
    mode: reason === '节奏不稳' ? '固定速度' : '等待跟弹',
  })
  if (r.to !== r.from || r.stage >= 2 || reason === '节奏不稳')
    step('接回原乐句', {
      bar: r.from,
      from: r.from,
      end: r.to,
      savedStage: reason === '节奏不稳' ? 3 : 1,
      mode: reason === '节奏不稳' ? '固定速度' : '等待跟弹',
      savedTempo: r.tempo,
    })
  const tag = [r.date, bar, reason].join('/')
  const done = history.filter(
    (h) =>
      h.coach?.tag === tag && h.taskClean && !h.errors.length && evidence(h),
  )
  const index = plan.findIndex((_, i) => !done.some((h) => h.coach.step === i))
  if (index < 0) return null
  const next = plan[index]
  const { from, end: to, hand, task, mode } = next.opts
  next.opts.coach = {
    tag,
    step: index,
    final: index === plan.length - 1,
    from,
    to,
    hand,
    task,
    mode,
  }
  return {
    ...next,
    title: w.title + ' · 第 ' + bar + ' 小节 · ' + next.title,
    why: reason + ' ' + weak.n + ' 次。' + (strategies[w.id]?.[2] || w.intro),
    time: '2–5 分钟',
  }
}

export function recommend(
  history,
  all,
  prefs = {},
  now = Date.now(),
  review = true,
) {
  const get = (id) => all.find((w) => w.id === id)
  const level = prefs.level ?? 0
  const tasks = []
  const eligible = (t) => !prefs.ignore?.[t.key] || prefs.ignore[t.key] < t.date
  const add = (t) => {
    if (!t) return
    t.key = t.title + '|' + t.w.id
    t.date = history[0]?.date || 1
    if (eligible(t) && !tasks.some((x) => x.key === t.key)) tasks.push(t)
  }
  if (review)
    for (const row of weaknesses(history)) {
      const w = get(row.r.id)
      if (!w || !w.lessons.length) continue
      add(repair(row, w, history))
      if (tasks.length >= 2) break
    }
  for (const item of reviews(history, prefs.dates)) {
    if (item.skip || item.due > now) continue
    add(reviewTask(item, get(item.r.id)))
    if (tasks.length >= 3) break
  }
  const last = history.find((r) => !r.task && evidence(r) && get(r.id))
  if (
    last &&
    last.taskClean &&
    last.chapter >= 0 &&
    last.stage !== 4 &&
    last.pass
  ) {
    const w = get(last.id)
    if (w.lessons[last.chapter]) {
      const mode = last.stage === 0 ? '等待跟弹' : '考核'
      const opts = drillOptions(w, last.chapter, mode)
      opts.savedStage = last.stage === 0 ? 1 : 4
      add({
        w,
        title:
          w.title +
          ' · ' +
          (last.stage === 0 ? '隐藏下一组音' : '尝试独立演奏'),
        why: '上次完整跟弹通过。试着减少提示，再弹一次。',
        opts,
        time: '2–5 分钟',
      })
    }
  }
  const work = get(history.find((r) => strategies[r.id])?.id)
  if (work) add(songTask(work, history, level))
  for (const i of routes[level] || routes[0]) {
    const w = get('study-' + i)
    if (!w || history.some((r) => r.id === w.id && r.pass && evidence(r)))
      continue
    add({
      w,
      title: w.title,
      opts: {
        ...drillOptions(w, 0, testMode(i)),
        guided: i !== 4 && i !== 22,
        savedStage: level > 0 && testMode(i) === '等待跟弹' ? 1 : undefined,
      },
      why: w.intro,
      time: '1–3 分钟',
    })
    if (tasks.length >= 2) break
  }
  if (!work)
    add(songTask(get(['star', 'ode', 'minuet', 'bach'][level]), history, level))
  return tasks.slice(0, 3)
}
export function reviewTask({ r }, w) {
  if (!w?.lessons[r.chapter]) return
  return {
    w,
    title: w.title + ' · 独立复习',
    why:
      r.course + ' · 第 ' + r.from + '–' + r.to + ' 小节，试着不看琴键提示。',
    time: '2–6 分钟',
    opts: { ...drillOptions(w, r.chapter, '考核'), savedTempo: r.tempo },
  }
}
export function songTask(w, history, level) {
  if (!w || !strategies[w.id]) return
  const [a, b, why] = strategies[w.id]
  const rows = history.filter((r) => r.id === w.id && evidence(r))
  const done = (i) => rows.some((r) => r.chapter === i && r.pass)
  const hard = level >= 2
  let i = hard ? b : a
  if (w.id === 'farmer' && rows.find((r) => r.hand === '左手')?.errors.length)
    i = 1
  if (
    w.id === 'moonlight' &&
    rows.some((r) => r.errors.some((e) => e.reason === '和弦缺音'))
  )
    i = 6
  if (
    w.id === 'minuet' &&
    rows.some((r) => r.stats.timed && r.stats.within < r.stats.timed * 0.8)
  )
    i = 0
  const last = rows[0]
  if (last?.errors.length) {
    if (w.id === 'rain' && last.errors.some((e) => e.reason === '和弦缺音'))
      i = 3
    if (w.id === 'candour' && last.hand !== '右手') i = 3
    if (w.id === 'sonata') {
      // Both repeats point back to the same technical study.
      const position = last.errors.find((e) => e.bar)?.bar || last.from
      const bar =
        position >= 102
          ? position - 45
          : position >= 29 && position <= 56
            ? position - 28
            : position
      i =
        bar >= 87
          ? 13
          : bar >= 74
            ? 12
            : bar >= 70
              ? 11
              : bar >= 57
                ? 10
                : bar >= 13
                  ? 9
                  : bar >= 5
                    ? 4
                    : 2
    }
    if (w.id === 'dream' && last.errors.some((e) => e.reason === '和弦缺音'))
      i = 6
    if (w.id === 'leaf' && last.stats?.pauses) i = 4
    if (w.id === 'turca' && last.from >= 66 && last.from <= 81) i = 9
  }
  if (
    w.id === 'minor' &&
    last?.stats.timed &&
    last.stats.within < last.stats.timed * 0.8
  )
    i = 2
  if (w.id === 'melody' && last?.stats.pauses) i = 3
  if (w.id === 'ode' && rows.some((r) => r.stats.pauses)) i = 4
  while (done(i) && i < w.lessons.length - 1) i++
  if (w.id === 'arabesque' && rows[0]?.chapter === 6 && rows[0].tempo < w.tempo)
    i = 6
  const mode =
    i === w.lessons.length - 1
      ? '考核'
      : (w.id === 'minuet' && i === 0) || (w.id === 'minor' && i === 2)
        ? '固定速度'
        : hard &&
            ['bach', 'ode', 'rain', 'melody', 'dream', 'sonata'].includes(w.id)
          ? '自适应'
          : '等待跟弹'
  const opts = drillOptions(w, i, mode)
  if (['arabesque', 'turca', 'sonata'].includes(w.id)) {
    const prev = rows.find((r) => r.chapter === i)
    const speed = prev ? (100 * prev.tempo) / w.tempo : 50
    const step = [50, 65, 80, 90, 100]
    const j = Math.max(
      0,
      step.findLastIndex((x) => x <= speed + 1),
    )
    opts.savedTempo = Math.round(
      (w.tempo *
        step[
          prev?.taskClean && !prev.errors.length
            ? Math.min(4, j + 1)
            : Math.max(0, j - 1)
        ]) /
        100,
    )
  }
  opts.guided = mode === '等待跟弹' && !hard
  return {
    w,
    opts,
    title: w.title + ' · ' + w.lessons[i][0],
    why,
    time: '3–8 分钟',
  }
}
