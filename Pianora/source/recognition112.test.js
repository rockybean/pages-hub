import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { Detector } from './dsp.js'
import { EventStream } from './engine/eventStream.js'
import { DiagnosticLog } from './engine/diagnosticLog.js'
import { groupWindow, practiceVerdict } from './match.js'
import { Monitor } from './engine/monitor.js'
const target = { keys: [66, 78], q: 101, bar: 52 }
const span = groupWindow(
  [target, { q: 101.5, keys: [68, 80] }],
  0,
  'turca',
  81,
  145,
  60 / 81,
)
const event = (m, t = 0, confidence = 1, state = 'confirmed') => ({
  m,
  t,
  state,
  confidence,
  source: 'mic',
})
test('右手八度必须两键均确认，错八度和无证据不可通过', () => {
  const judge = (...notes) => practiceVerdict(target, notes, span, true)
  assert.equal(judge(event(66)), '待确认')
  assert.equal(judge(event(66), event(78, 0.034)), '正确')
  assert.equal(judge(event(66), event(78, 0.185)), '和弦起音分散')
  assert.equal(judge(event(66), event(90)), '八度错误')
  assert.equal(judge(event(66), event(90, 0, 0.66)), '待确认')
  assert.equal(judge(event(66), event(78, 0, 0.4, 'pending')), '待确认')
  assert.equal(judge(), '待确认')
  assert.equal(practiceVerdict(target, [event(66)], span, false), '和弦缺音')
})
test('真实采样输入的上下八度分离，分批错开和快速复奏，每次击键有独立 ID', () => {
  const clips = [4, 5].map((o) => {
    const b = execFileSync('ffmpeg', [
      '-loglevel',
      'error',
      '-i',
      'public/audio/Fs' + o + 'v8.mp3',
      '-ar',
      '44100',
      '-ac',
      '1',
      '-t',
      '1',
      '-f',
      'f32le',
      '-',
    ])
    const x = new Float32Array(b.buffer, b.byteOffset, b.length / 4)
    return x
  })
  for (const [keys, gap, reps] of [
    [[66], 0, 1],
    [[78], 0, 1],
    [[66, 78], 0, 1],
    [[66, 78], 34, 1],
    [[66, 78], 0, 8],
  ]) {
    const d = new Detector(44100),
      s = new EventStream(),
      out = [],
      x = new Float32Array(44100 * 2)
    for (let i = 0; i < reps; i++)
      for (const m of keys) {
        const k = m === 66 ? 0 : 1
        const pos = 4410 + Math.round((i * 83 + k * gap) * 44.1)
        const stop = reps > 1 ? 4880 : 22800
        for (let j = 0; j < stop; j++)
          x[pos + j] += clips[k][j] * 0.4 * Math.min(1, (stop - j) / 512)
      }
    for (let i = 512; i <= x.length; i += 512) {
      const frame = d.feed(x.subarray(i - 512, i), i / 44100)
      if (frame)
        out.push(
          ...s
            .deliver(frame, 440)
            .filter((e) => !e.off && e.state === 'confirmed'),
        )
    }
    assert.equal(new Set(out.map((e) => e.id)).size, out.length)
    assert.deepEqual(
      out.map((e) => e.m).sort(),
      Array(reps).fill(keys).flat().sort(),
      [keys, gap, reps].join('/'),
    )
  }
})
test('诊断按会话限量，排除录音、设备标识与硬件名，检测采样缺口', () => {
  const log = new DiagnosticLog(),
    mon = new Monitor(48000)
  mon.check(512 / 48000, 512)
  mon.check(1536 / 48000, 512)
  assert.equal(mon.read().samplesLost, 512)
  log.connect('private', 48000, { deviceId: 'private', groupId: 'private' })
  for (let i = 0; i < 520; i++)
    log.observe(
      {
        rms: 0.1,
        noise: 0.001,
        latency: 148,
        wave: 'private',
        perf: mon.read(),
        events: [event(66, i)],
      },
      '正常监听',
    )
  log.match(target, [event(66)], '待确认', '右手', '等待跟弹', 0)
  const data = log.report({})
  assert.equal(data.frames.length, 512)
  assert.equal(data.p95Ms, 148)
  assert.doesNotMatch(JSON.stringify(data), /private|wave|deviceId|groupId/)
})

test('Worker 遇到 650 ms 积压仍处理整段音频，重复块去重，真实断帧计数', async () => {
  const frames = []
  const save = globalThis.postMessage,
    handler = globalThis.onmessage
  try {
    globalThis.postMessage = (x) => {
      if (x.perf) frames.push(x)
    }
    await import('./worker.js')
    const send = (data) => globalThis.onmessage({ data })
    send({ rate: 44100, a: 440, gate: 3 })
    const b = execFileSync('ffmpeg', [
      '-v',
      'error',
      '-i',
      'public/audio/Fs4v8.mp3',
      '-ar',
      '44100',
      '-ac',
      '1',
      '-t',
      '1.1',
      '-f',
      'f32le',
      '-',
    ])
    const pcm = new Float32Array(b.buffer, b.byteOffset, b.length / 4)
    for (let j = 512; j <= pcm.length; j += 512) {
      const t = j / 44100
      send({ clockSync: t + 0.65 })
      const block = pcm.subarray(j - 512, j)
      send({ block, t })
      send({ block, t })
    }
    assert.deepEqual(
      frames.flatMap((f) =>
        f.events
          .filter((n) => !n.off && n.state === 'confirmed')
          .map((n) => n.m),
      ),
      [66],
    )
    assert.equal(frames.at(-1).perf.samplesLost, 0)
    assert.ok(frames.at(-1).perf.peakBacklog >= 649)
    for (let i = 0; i < 9; i++)
      send({
        t: ((Math.floor(pcm.length / 512) + 2 + i) * 512) / 44100,
        block: new Float32Array(512),
      })
    assert.equal(frames.at(-1).perf.samplesLost, 512)
  } finally {
    globalThis.onmessage = handler
    globalThis.postMessage = save
  }
})

import { follow } from './match.js'
test('自由跟弹在一串漏检后恢复，不把部分和弦或错误八度当成正确', () => {
  const seq = Array.from({ length: 24 }, (_, i) => ({
    keys: [33 + i, 45 + i],
    q: i * 0.25,
    bar: 1 + Math.floor(i / 8),
  }))
  for (const bpm of [60, 81, 90, 120, 150, 180]) {
    const s = { microphone: true, period: 60 / bpm, history: [] }
    let i = 0
    for (const [j, g] of seq.entries()) {
      const t = g.q * s.period + 0.5
      if (j === 1 || (j > 3 && j < 19)) {
        assert.equal(follow(seq, i, [g.keys[0]], s, 'turca', t), i)
        continue
      }
      assert.equal(follow(seq, i, g.keys, s, 'turca', t), j)
      i = j + 1
      s.history.push({ ...g, t })
    }
    assert.equal(i, 24)
  }
})
test('180 BPM 装饰音在下一击之前关闭归组，和弦仍需独立发声', () => {
  const seq = [
    { q: 0, keys: [60], bar: 1 },
    { q: 0.05, keys: [61], bar: 1 },
    { q: 0.1, keys: [62, 74], bar: 1 },
  ]
  assert.ok(groupWindow(seq, 0, 'turca', 180, 145, 60 / 180) < 1000 / 60)
  assert.equal(
    follow(
      seq,
      0,
      [61],
      { history: [], period: 1 / 3, microphone: true },
      'turca',
      1,
    ),
    0,
  )
  assert.equal(practiceVerdict(seq[2], [event(62)], 65, true), '待确认')
})
