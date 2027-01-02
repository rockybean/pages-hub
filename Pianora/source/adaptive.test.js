import test from 'node:test'
import assert from 'node:assert/strict'
import { foundations } from './foundations.js'
import { courses } from './curriculum.js'
import { volumes } from './courses105.js'
import {
  profile,
  placement,
  recommend,
  weaknesses,
  reviews,
  repair,
  songTask,
} from './adaptive.js'
import { registerTrim, voiceGain } from './mixer.js'
const day = 86400000,
  date = day * 100
const r = {
  id: 'study-13',
  title: '三音和弦',
  date,
  stats: { pending: 0, pauses: 0, timed: 0 },
  source: '屏幕钢琴',
  completed: true,
  coverage: 4,
  total: 4,
  stage: 4,
  pass: true,
  mode: '考核',
  chapter: 0,
  hand: '双手',
  from: 1,
  to: 1,
  tempo: 72,
  errors: [],
  taskClean: true,
  observations: foundations[13].rows.map((expected, index) => ({
    expected,
    played: expected,
    index,
    bar: 1,
    pending: [],
    verdict: '正确',
    correct: 3,
    extra: 0,
    missed: 0,
  })),
}
const wrong = {
  ...r,
  pass: false,
  stage: 1,
  taskClean: false,
  errors: [
    { bar: 1, reason: '和弦缺音', index: 0 },
    { bar: 1, reason: '和弦缺音', index: 0 },
  ],
  observations: [
    { ...r.observations[0], verdict: '和弦缺音', correct: 2, missed: 1 },
    ...r.observations,
  ],
}
test('不确定、无目标、跳过和中断不产生能力、复习或薄弱点', () => {
  const xs = [
    { ...wrong, stats: { pending: 1 } },
    { ...wrong, unresolved: 1 },
    { ...wrong, interrupted: true },
    { ...wrong, skipped: true },
    { ...wrong, observations: [] },
  ]
  assert(profile(xs).every((x) => !x.level))
  assert.equal(weaknesses(xs).length, 0)
  assert.deepEqual(reviews(xs), [])
  assert.equal(profile([r], 'MIDI')[5].level, 0)
  assert.equal(profile([r])[6].level, 0)
  assert.equal(profile([{ ...r, coverage: 1 }])[5].level, 1)
})
test('多次独立、跨日达标后才提升，按最近八次的真实覆盖和时序复习', () => {
  const runs = [
    r,
    { ...r, date: date - 1000 },
    { ...r, date: date - day },
    { ...r, date: date - 8 * day },
  ]
  assert.equal(profile(runs.slice(0, 2))[5].level, 2)
  assert.equal(profile(runs.slice(0, 3))[5].level, 3)
  assert.equal(profile(runs)[5].level, 4)
  assert.equal(reviews(runs)[0].due, date + day * 7)
  assert.equal(
    reviews([{ ...r, mode: '等待跟弹', stage: 1 }])[0].due,
    date + 20 * 60000,
  )
  const key = reviews([r])[0].key
  assert.equal(reviews([r], { [key]: { date, skip: true } })[0].skip, true)
  assert.equal(profile([{ ...r, task: { type: 'split' } }])[5].level, 0)
})
test('节奏、和弦、双手专项分流，未完成不扩大练习范围', () => {
  assert.equal(recommend([wrong], foundations)[0].opts.task.type, 'split')
  const timing = { ...wrong, errors: [{ bar: 1, reason: '过早起音' }] }
  assert.match(recommend([timing], foundations)[0].title, /先把音弹稳/)
  const hands = {
    ...wrong,
    to: 2,
    handsByBar: { 1: ['左手', '右手'] },
    errors: [{ bar: 1, reason: '乐句停顿' }],
    parts: 2,
  }
  const hist = [hands]
  for (const hand of ['右手', '左手', '双手', '双手']) {
    const task = repair(weaknesses(hist)[0], foundations[13], hist)
    assert.equal(task.opts.hand, hand)
    hist.unshift({ ...r, hand, coach: task.opts.coach })
  }
  assert.equal(weaknesses(hist).length, 0)
})
test('四种评估长度与八首曲目的起点、手别、声部、小节相符', () => {
  assert.deepEqual(
    [0, 1, 2, 3].map((i) => placement(i).length),
    [3, 5, 8, 9],
  )
  const works = [
    ...Object.entries(courses).map(([id, lessons]) => ({ id, lessons })),
    ...volumes,
  ]
  assert.equal(works.length, 8)
  for (const w of works) {
    const a = songTask(w, [], 0),
      b = songTask(w, [], 3)
    assert.notEqual(a.title, b.title)
    for (const t of [a, b])
      assert.deepEqual(
        [t.opts.bar, t.opts.end, t.opts.hand],
        w.lessons[t.opts.chapter].slice(1, 4),
      )
    if (w.id === 'moonlight') assert.equal(a.opts.hand, '内声部')
    if (w.id === 'farmer') assert.equal(a.opts.hand, '左手')
  }
})
test('音区补偿单调有界，钢琴与聆听按各自标定输出', () => {
  assert.equal(registerTrim(60), 0)
  for (let m = 21; m <= 108; m++) {
    assert(registerTrim(m) >= registerTrim(m - 1) && registerTrim(m) <= 5)
    assert(
      voiceGain({ m, vel: 0.68 }, false) >
        voiceGain({ m, vel: 0.68, work: 'star' }, true),
    )
  }
})
test('不同输入的证据不能合并成跨日掌握，也不能替另一种输入消除弱项', () => {
  const old = { ...r, date: r.date - day, source: 'MIDI' }
  assert.equal(profile([r, old])[5].level, 2)
  assert.equal(reviews([r, old]).length, 2)
  assert.equal(
    weaknesses([r, { ...wrong, date: old.date, source: old.source }]).length,
    1,
  )
})
