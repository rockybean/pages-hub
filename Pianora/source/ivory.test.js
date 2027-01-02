import { test } from 'node:test'
import assert from 'node:assert/strict'
import { name, octave, black, hz, nearest, writtenMidi } from './pitch.js'
import { classify, breakdown } from './match.js'
import { Detector } from './dsp.js'
import { speechLevel } from './mixer.js'
test('88 键音名、频率、采样根音、MusicXML 与黑白键往返一致', () => {
  assert.deepEqual([21, 60, 69, 108].map(name), ['A0', 'C4', 'A4', 'C8'])
  for (let m = 21; m <= 108; m++) {
    assert.equal(m, writtenMidi(name(m)[0], octave(m), +black(m)))
    assert.ok(
      Math.abs(hz(nearest(m)) * 2 ** ((m - nearest(m)) / 12) - hz(m)) < 1e-8,
    )
    assert.equal(Math.round(69 + 12 * Math.log2(hz(m) / 440)), m)
  }
})
const note = (m, t = 0, state = 'confirmed') => ({ m, t, state })
test('C4 拒绝错音、错八度、非起音、未确认和静音', () => {
  for (const [expected, events] of [
    ['正确', [note(60)]],
    ['错误音高', [note(62)]],
    ['八度错误', [note(72)]],
    ['遗漏音符', []],
    ['遗漏音符', [{ ...note(60), off: true }]],
    ['待确认', [note(60, 0, 'pending')]],
  ])
    assert.equal(classify({ keys: [60] }, events), expected)
})
test('逐音确认且固定节拍格内也不能累计远隔的音', () => {
  const g = { keys: [60, 64, 67] },
    x = [note(60), note(64, 0.06)]
  assert.equal(classify(g, x), '和弦缺音')
  assert.deepEqual(breakdown(g, x).missing, [67])
  assert.equal(classify(g, [...x, note(67, 0.3)], 145), '和弦起音分散')
  assert.equal(classify(g, [...x, note(67, 0.12)], 145), '正确')
  assert.equal(
    classify(g, [...x, note(67, 0.12), note(72, 0.12)], 145),
    '多余音符',
  )
})
test('连续静音无候选与起音，48 kHz 与 44.1 kHz', () => {
  for (const rate of [44100, 48000]) {
    const d = new Detector(rate),
      samples = new Float32Array(512)
    for (let i = 1; i * 512 <= 12 * rate; i++) {
      const r = d.feed(samples, (512 * i) / rate)
      assert.ok(!r?.events?.length && !r?.preview?.length)
    }
  }
})
test('系统语音应用主音量与讲解音量，静音和满量程', () => {
  for (const [master, voiceVol, v] of [
    [0, 1, 0],
    [1, 0, 0],
    [1, 1, 1],
  ])
    assert.equal(speechLevel({ master, voiceVol }), v)
})
