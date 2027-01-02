export const zones = [
  ['低音区', 21, 48],
  ['中音区', 49, 71],
  ['高音区', 72, 108],
]
export function makePlan(deep, zone, scanned = {}) {
  const plan = [
    ['低音区 · C3', 48],
    ['中音区 · 中央 C', 60],
    ['高音区 · C5', 72],
    ['双音', 60, 67],
    ['大三和弦', 60, 64, 67],
  ]
  if (deep) {
    plan.push(
      ['弱奏', 64],
      ['中等力度', 64],
      ['强奏', 64],
      ['快速重复两次', 60],
      ['八度', 48, 60],
      ['小三和弦', 60, 63, 67],
      ['踩住延音踏板再弹', 67],
      ['保持踏板，弹新音', 72],
      ['四音同时落键', 48, 60, 64, 67],
      ['依次快弹 C4、D4、E4', 60, 62, 64],
    )
    for (let j = 0; j < 3; j++) {
      const [label, a, b] = zones[(j + zone) % 3]
      for (let k = a; k <= b; k++)
        if (!scanned[k]) plan.push([label + ' · 逐键扫描', k])
    }
  }
  return plan
}
export function calibration(notes, noise, midi, base) {
  const singles = notes.filter(
    (e) => e.m >= 45 && e.m <= 80 && Number.isFinite(e.cents),
  )
  const offset =
    singles.map((n) => n.cents).sort((a, b) => a - b)[
      Math.floor(singles.length / 2)
    ] || 0
  const a = midi ? base : Math.round(base * 2 ** (offset / 1200) * 10) / 10
  const ranges = zones.map(([label, l, h]) => {
    const ns = notes.filter((e) => e.m >= l && e.m <= h)
    return {
      label,
      count: ns.length,
      level: Math.max(0, ...ns.map((e) => e.strength)),
      mean: ns.reduce((x, e) => x + e.confidence, 0) / Math.max(1, ns.length),
    }
  })
  const snr = notes
    .filter((n) => n.rms > 0)
    .map((n) => 20 * Math.log10(n.rms / Math.max(1e-8, noise)))
    .sort((a, b) => a - b)
  return { a, offset, ranges, contrast: snr[Math.floor(snr.length / 2)] }
}

// A skipped representative pitch cannot be validated by a later chord.
export function summarize(plan, results, skipped, index) {
  return plan.map(([label, ...target], i) => {
    const events = results[i] || [],
      need = i < 5 ? 2 : 1
    const count = Math.min(
      ...target.map(
        (m) => new Set(events.filter((e) => e.m === m).map((e) => e.t)).size,
      ),
    )
    const state = skipped.has(i)
      ? '已跳过'
      : count >= need && (label !== '快速重复两次' || count >= 2)
        ? '通过'
        : i === index
          ? '正在测量'
          : i < index
            ? '未通过'
            : '未开始'
    return { label, state, count, need }
  })
}

// Three ordered attacks, distinct from the simultaneous triad test.
export function quickRun(batch, event, keys) {
  const gap = event.t - batch.at(-1)?.t
  if (event.m === keys[0]) return [event]
  if (event.m !== keys[batch.length] || gap < 0.055 || gap > 0.32) return []
  return [...batch, event]
}
