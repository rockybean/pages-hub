import test from 'node:test'
import assert from 'node:assert/strict'
import { innovation, separate } from './engine/overlap.js'
import { breakdown, classify } from './match.js'
import { edition } from './learning.js'
import {
  observation,
  summarize,
  ratio,
  trouble,
  retrySection,
  weekly,
} from './practice.js'
test('相位预测压低持续音，保留同频的新起音，无独立证据不补音', () => {
  const prior = [{ v: 1, f: 200, phase: 0 }]
  assert(innovation(prior, prior, 0.125)[0].v < 0.1)
  assert(innovation([{ ...prior[0], phase: Math.PI }], prior, 0.125)[0].v > 0.7)
  assert.deepEqual(
    separate({ active: new Set([48]), attack: { prior }, notes: [] }),
    [],
  )
})
test('分开统计部分和弦、八度错误与未确认音组', () => {
  const g = { bar: 3, keys: [60, 64, 67] }
  const rows = [
    [60, 64],
    [60, 64, 79],
    [60, 64, 67],
    [60, 64, -67],
  ].map((keys, i) => {
    const events = keys.map((m) => ({
      m: Math.abs(m),
      confidence: m > 0 ? 1 : 0.2,
    }))
    return observation(g, breakdown(g, events), classify(g, events), i, 0)
  })
  assert.deepEqual(
    rows.map((r) => r.verdict),
    ['和弦缺音', '八度错误', '正确', '待确认'],
  )
  assert.deepEqual(summarize(rows), {
    correct: 7,
    extra: 1,
    missed: 2,
    unknown: 1,
    attacks: 3,
    complete: 1,
    chords: 3,
    partial: 2,
  })
  assert.equal(ratio(0, 0), '—')
})
test('复习按曲目、手别及小节累计，局部片段不能清除整小节错误', () => {
  const r = {
    id: 'star',
    chapter: 2,
    edition,
    date: 1,
    hand: '右手',
    tempo: 88,
    errors: [{ bar: 4, reason: '八度错误' }],
  }
  const slice = {
    ...r,
    date: 5,
    taskClean: true,
    coverage: 1,
    total: 1,
    task: { type: 'slice' },
    observations: [{ bar: 4, verdict: '正确', pending: [] }],
    errors: [],
  }
  const history = [
    r,
    { ...r, date: 2, hand: '左手' },
    { ...r, date: 3, id: 'ode' },
    { ...r, date: 4, errors: [{ bar: 4, reason: '待确认' }] },
    slice,
  ]
  assert.deepEqual(trouble(history), [])
  history.push({ ...r, date: 4 })
  const [issue] = trouble(history)
  assert.equal(issue.n, 2)
  assert.equal(retrySection(issue, { lessons: [[], [], []] }).returnTo, 2)
  assert.deepEqual(trouble([{ ...slice, task: null }, ...history]), [])
})
test('每日时长按本地午夜切分，表现只记在开始日', () => {
  const d = new Date(2026, 2, 10)
  const days = weekly(
    [{ date: d.getTime() - 8000, seconds: 23, hits: 3, wrong: 1 }],
    d,
  )
  assert.deepEqual(
    days.slice(-2).map((x) => [x.seconds, x.hit, x.attempts]),
    [
      [8, 3, 4],
      [15, 0, 0],
    ],
  )
})
import { compareReference } from './reference.js'
test('独立 MIDI 对照，错八度、待确认和共鸣都不能顶替新的起音', () => {
  const refs = [0, 120, 500, 800].map((t) => ({ m: 60, t }))
  const got = [
    { m: 60, t: 80 },
    { m: 60, t: 171 },
    { m: 72, t: 500 },
    { m: 60, t: 900 },
  ].map((n) => ({ ...n, confirmed: true, received: n.t + 100 }))
  got.push({ m: 60, t: 800, confirmed: false })
  const result = compareReference(refs, got)
  assert.equal(result.matched, 2)
  assert.equal(result.extra.length, 2)
  assert.equal(result.misses.length, 2)
  assert.equal(result.pending, 1)
  assert.equal(result.mae, 65.5)
  assert.equal(result.p95, 180)
  assert.equal(compareReference([], []).mae, null)
})
import { follow } from './match.js'
test('快速分解音型遇到一次旧音不回跳，连续新证据可在近处重新定位', () => {
  const seq = [60, 64, 67, 72, 67, 64, 65, 69, 72, 77, 76, 74].map((m, i) => ({
    q: i / 4,
    keys: [m],
    bar: 1 + Math.floor(i / 8),
  }))
  const session = {
    history: [{ q: 0.75, t: 1, keys: [72] }],
    period: 1,
    trail: [{ keys: [72], t: 1 }],
  }
  assert.equal(follow(seq, 4, [64], session, 'bach', 1.25), 5)
  assert.equal(follow(seq, 4, [60], session, 'bach', 1.5), 4)
  for (const [i, key] of [65, 69, 72].entries())
    follow(seq, 4, [key], session, 'bach', 1.75 + i * 0.25)
  assert.equal(follow(seq, 4, [77], session, 'bach', 2.5), 9)
  assert.equal(follow(seq, 4, [79], session, 'bach', 2.75), 4)
})
