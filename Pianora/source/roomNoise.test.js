import test from 'node:test'
import assert from 'node:assert/strict'
import { RoomNoise } from './engine/roomNoise.js'
import { classify } from './match.js'
import { Monitor } from './engine/monitor.js'
for (const rate of [32000, 44100, 48000, 96000]) {
  test('Warm-up and exactly two seconds of samples at ' + rate, () => {
    const s = new RoomNoise(rate)
    const b = new Float32Array(512)
    let count = 0,
      report
    while (!report || report.state !== 'analysis') {
      for (let i = 0; i < 512; i++)
        b[i] =
          Math.sin((i + count) * 0.02) *
          (Math.abs(count - rate) < 0.05 * rate ? 0.37 : 0.0048)
      report = s.push(b)
      count += 512
      assert.ok(count < 2.12 * rate + 512)
    }
    assert.equal(s.n, 2 * rate)
    const r = s.analyze()
    assert.equal(r.state, 'complete')
    assert.ok(r.noise > 0.002 && r.noise < 0.004 && r.bursts > 0)
    assert.ok(r.bands.every(Number.isFinite))
    assert.equal(s.push(b), undefined)
  })
}
test('Continuous noise is a quality warning and a missing signal an error', () => {
  for (const gain of [0, 0.08]) {
    const s = new RoomNoise(48000)
    s.push(
      Float32Array.from(
        { length: 106000 },
        (_, i) => gain * Math.sin(i * 0.018),
      ),
    )
    const r = s.analyze()
    assert.equal(r.state, gain ? 'complete' : 'error')
    if (gain) assert.match(r.quality, /仍可继续/)
  }
})
test('Duplicate packets and discontinuous frames cannot complete a survey', () => {
  const s = new RoomNoise(48000),
    m = new Monitor(48000)
  const x = new Float32Array(48000)
  assert.equal(m.check(1, x.length), 'ok')
  s.push(x)
  assert.equal(m.check(1, x.length), 'duplicate')
  assert.equal(m.check(2.1, x.length), 'gap')
  s.reset()
  s.push(x)
  assert.throws(() => s.analyze())
})
test('Correct, wrong key, octave, silence, uncertain and partial chords', () => {
  const check = (keys, events) =>
    classify(
      { keys },
      events.map(([m, confidence = 1, t = 0]) => ({ m, confidence, t })),
      140,
    )
  assert.equal(check([60], [[60]]), '正确')
  assert.equal(check([60], [[62]]), '错误音高')
  assert.equal(check([60], [[72]]), '八度错误')
  assert.notEqual(check([60], []), '正确')
  assert.equal(check([60], [[60, 0.32]]), '待确认')
  assert.equal(check([60, 64, 67], [[60], [64]]), '和弦缺音')
  assert.equal(check([60, 64, 67], [[60], [64], [67, 1, 0.3]]), '和弦起音分散')
})
test('A tone already present at calibrated startup or after a gap needs a new onset', async () => {
  const { Detector } = await import('./dsp.js')
  const d = new Detector(44100)
  d.room = { noise: 0.0003, reference: 0.0003 }
  d.noise = d.room.noise
  for (const start of [0, 10]) {
    d.reset()
    const seen = []
    for (let i = 0; i < 30; ++i) {
      const audio = Float32Array.from({ length: 512 }, (_, j) => {
        const phi = (2 * Math.PI * 261.626 * (512 * i + j)) / 44100
        return 0.12 * Math.sin(phi) + 0.05 * Math.sin(2 * phi)
      })
      const frame = d.feed(audio, start + ((i + 1) * 512) / 44100)
      seen.push(...(frame?.events || []))
    }
    assert.ok(seen.some((n) => n.state === 'pending'))
    assert.ok(!seen.some((n) => n.state === 'confirmed'))
  }
})
