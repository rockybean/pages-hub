import test from 'node:test'
import assert from 'node:assert/strict'
import { quickRun, makePlan, summarize } from './calibration.js'
import { EventStream, trace } from './engine/eventStream.js'
import { AudioRing } from './engine/buffer.js'
import { follow, groupWindow, classify } from './match.js'
import { classics } from './courses110.js'
import { readFileSync } from 'node:fs'

test('跨窗复核只发一次确认。松键与原事件同号，同键新起音独立编号', () => {
  const q = new EventStream()
  const emit = (...events) =>
    q.deliver({ events, rms: 0.04, noise: 0.002 }, 440)
  const a = { m: 69, t: 0.1, cents: 0, state: 'confirmed' }
  const b = { ...a, t: 0.183 }
  const notes = emit(b, a, a)
  assert.deepEqual(
    notes.map((n) => n.t),
    [0.1, 0.183],
  )
  assert.equal(notes[0].name, 'A4')
  assert.equal(notes[0].frequency, 440)
  assert.notEqual(notes[0].id, notes[1].id)
  assert.equal(emit(a).length, 0)
  assert.equal(emit({ ...a, end: 0.183, off: true })[0].id, notes[0].id)
  q.reset()
  assert.notEqual(emit(a)[0].id, notes[0].id)
})
test('波形采样与环形缓冲区采用输入时钟', () => {
  const x = new Float32Array(480)
  x[14] = -0.08
  assert.equal(trace(x)[1], x[14])
  const r = new AudioRing(48000)
  for (let i = 0; i < 450; i++) r.append(x, (i + 1) * 0.01)
  assert.equal(r.start, 0.5)
  assert.equal(r.end, 4.5)
})
test('精密校准的四音和快速三音分开。长停顿、同时按键均不能通过连弹', () => {
  const plan = makePlan(true, 0)
  const keys = plan[14].slice(1)
  assert.equal(
    classify(
      { keys: plan[13].slice(1) },
      [48, 60, 64].map((m) => ({ m, state: 'confirmed' })),
    ),
    '和弦缺音',
  )
  const run = (dt) =>
    keys.reduce((a, m, i) => quickRun(a, { m, t: dt * i }, keys), [])
  assert.equal(run(0.083).length, 3)
  assert.equal(run(0).length, 0)
  assert.equal(run(0.5).length, 0)
  assert.notEqual(
    summarize(plan, { 8: [{ m: 60, t: 1 }] }, new Set(), 9)[8].state,
    '通过',
  )
})
test('K.545 展开谱的快速跑动按五种演奏速度定位，错八度及部分和弦不补音', () => {
  const data = JSON.parse(readFileSync('validation/v110/sonata.json'))
  const seq = data
    .filter(([t, h]) => h === 0 && t >= 4 * 96 && t < 8 * 96)
    .map(([t, h, m]) => ({
      keys: [m],
      q: t / 24,
      bar: Math.floor(t / 96) + 1,
    }))
  for (const bpm of [60, 90, 120, 150, 180]) {
    const period = 60 / bpm,
      s = { history: [], period }
    let pos = 0
    for (const [i, g] of seq.entries()) {
      if (i === 5) continue
      const t = g.q * period
      assert.ok(
        groupWindow(seq, pos, 'sonata', bpm, 145, period) < 250 * period ||
          i === seq.length - 1 ||
          seq[pos + 1]?.q - seq[pos].q > 0.25,
      )
      const found = follow(seq, pos, g.keys, s, 'sonata', t)
      assert.equal(found, i)
      s.history.push({ ...g, t })
      pos = found + 1
    }
  }
  const short = [
    { keys: [60, 64, 67], q: 0, bar: 1 },
    { keys: [60, 64], q: 1, bar: 1 },
  ]
  assert.equal(
    follow(short, 0, [60, 64], { history: [], period: 0.5 }, 'sonata', 0),
    0,
  )
  assert.equal(
    follow(short, 0, [72], { history: [], period: 0.5 }, 'sonata', 0),
    0,
  )
})
test('37 节新增课程覆盖展开后的乐谱，独奏覆盖完整作品', () => {
  for (const [i, w] of classics.entries()) {
    assert.equal(w.lessons.length, [9, 12, 16][i])
    const end = [32, 33, 146][i]
    assert.deepEqual(w.lessons.at(-1).slice(1, 4), [1, end, '双手'])
    assert.equal(w.lessons.at(-1)[5], '独立')
    for (const [name, start, stop, hand, goal] of w.lessons)
      assert.ok(
        name && hand && goal && stop >= start && start >= 1 && stop <= end,
      )
  }
})
