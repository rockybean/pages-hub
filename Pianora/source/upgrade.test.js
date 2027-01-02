import test from 'node:test'
import assert from 'node:assert/strict'
import { Monitor } from './engine/monitor.js'
import { AudioRing } from './engine/buffer.js'
import { Detector } from './dsp.js'
import { makePlan, calibration } from './calibration.js'
import {
  groups,
  classify,
  breakdown,
  align,
  estimatePeriod,
  chordWindow,
} from './match.js'
const play = (m, state = 'confirmed') => ({ m, confidence: 0.94, state })
test('低置信度、错八度、缺音、前一音、未弹奏均不放行', () => {
  const g = { keys: [60, 64, 67] }
  assert.equal(classify(g, []), '遗漏音符')
  assert.equal(classify(g, [play(60)]), '和弦缺音')
  assert.equal(classify(g, [play(60), play(64), play(79)]), '八度错误')
  assert.equal(classify(g, [play(60), play(64), play(67, 'pending')]), '待确认')
  assert.equal(
    classify({ keys: [60] }, [{ m: 60, confidence: 0.72 }]),
    '待确认',
  )
  assert.equal(classify({ keys: [60] }, [play(62)]), '错误音高')
  assert.deepEqual(breakdown(g, [play(60), play(61), play(64, 'pending')]), {
    keys: [60, 61],
    confirmed: [60],
    missing: [67],
    extra: [61],
    pending: [64],
  })
})
test('音频环形缓存、丢块与重复块、重置', () => {
  const r = new AudioRing(48000)
  const x = new Float32Array(512)
  for (let i = 0; i < 400; i++) {
    x[511] = i / 400
    r.append(x)
  }
  assert.deepEqual(r.read(512 / 48000), r.tail.slice(-512))
  assert.equal(r.read(6).length, 48000 * 4)
  const m = new Monitor(44100)
  assert.equal(m.check(512 / 44100, 512), 'ok')
  assert.equal(m.check(512 / 44100, 512), 'duplicate')
  assert.equal(m.check(1536 / 44100, 512), 'gap')
  assert.equal(m.lost, 512)
  const d = new Detector(44100)
  d.active.set(48, {})
  d.attacks.push({})
  d.reset()
  assert(!d.active.size && !d.attacks.length)
})
test('独立跟弹窗口、同音重定位限制、漏音、停顿、渐快与减速', () => {
  const seq = groups(
    [60, 62, 64, 65, 67, 60, 72].map((m, q) => ({
      q,
      m,
      bar: 1 + Math.floor(q / 4),
    })),
  )
  const h = [{ keys: [60], q: 0, t: 1 }]
  h.now = 1.15
  assert.equal(align(seq, 1, [60], h, 0.5), 1)
  assert.equal(align(seq, 1, [64], h, 0.5), 2)
  assert.equal(align(seq, 5, [72], h, 0.5), 5)
  const periods = (ds) =>
    estimatePeriod(
      ds.map((t, q) => ({ t, q })),
      0.6,
    )
  assert.ok(periods([0, 0.32, 0.7, 1.09, 8]) < 0.6)
  assert.ok(periods([0, 0.8, 1.6, 2.5]) > 0.6)
  assert.equal(
    new Set(['star', 'ode', 'bach'].map((id) => chordWindow(seq[0], id, 90)))
      .size,
    3,
  )
})
test('琶音方向及逐键扫描的范围与恢复', () => {
  const g = groups([
    { m: 60, roll: -1, q: 0 },
    { m: 64, q: 0 },
  ])[0]
  assert.equal(classify(g, [play(60), play(64)]), '琶音顺序')
  assert.equal(classify(g, [play(64), play(60)]), '正确')
  assert.ok(chordWindow(g, 'star', 90) > 300)
  assert.equal(makePlan(false, 0).length, 5)
  const scan = makePlan(true, 2).slice(15)
  assert.equal(scan[0][1], 72)
  assert.equal(new Set(scan.map((x) => x[1])).size, 88)
  assert.equal(makePlan(true, 0, { 21: true }).length, 102)
  const report = calibration(
    [{ m: 60, cents: 12, confidence: 0.92, strength: 0.2, rms: 0.02 }],
    0.0002,
    false,
    440,
  )
  assert.equal(report.contrast, 40)
  assert.ok(report.a > 443)
})
import { summarize, zones } from './calibration.js'
test('代表音和精密扫描分区一致，跳过或重复时间戳不可通过', () => {
  const plan = makePlan(false, 0)
  const events = plan.map(([, ...ks], i) =>
    [0, 1].flatMap((t) =>
      ks.map((m) => ({ m, t: i * 2 + t, confidence: 0.9, strength: 0.5 })),
    ),
  )
  const report = calibration(events.flat(), 0, true, 440)
  assert.deepEqual(
    report.ranges.map((x) => x.count),
    [2, 12, 2],
  )
  assert.ok(
    summarize(plan, events, new Set(), 5).every((x) => x.state === '通过'),
  )
  assert.equal(summarize(plan, events, new Set([0]), 5)[0].state, '已跳过')
  events[3][3].t = events[3][1].t
  assert.equal(summarize(plan, events, new Set(), 5)[3].state, '未通过')
  for (let n = 21; n <= 108; n++)
    assert.equal(zones.filter(([, l, h]) => n >= l && n <= h).length, 1)
})
