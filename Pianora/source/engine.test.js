import test from 'node:test'
import assert from 'node:assert/strict'
import { align, classify, groups } from './match.js'
import { Detector } from './dsp.js'
import create from 'verovio/wasm'
import { VerovioToolkit } from 'verovio/esm'
import fs from 'node:fs'
test('音组与不确定事件', () => {
  const seq = groups([
    { m: 60, q: 0 },
    { m: 64, q: 0 },
    { m: 60, q: 1 },
  ])
  assert.equal(seq.length, 2)
  const event = (m, confidence = 1) => ({ m, confidence })
  assert.equal(classify(seq[0], [event(60), event(64)]), '正确')
  assert.equal(classify(seq[0], [event(60)]), '和弦缺音')
  assert.equal(classify(seq[1], [event(62, 0.84)]), '待确认')
  assert.equal(classify(seq[1], [event(60, 0.42)]), '待确认')
  assert.equal(classify(seq[1], [event(62)]), '错误音高')
  assert.equal(classify(seq[1], [event(60), event(67)]), '多余音符')
})
test('漏弹、额外输入和回到乐句开头', () => {
  const seq = groups([60, 62, 64, 65].map((m, q) => ({ m, q })))
  const h = [{ t: 1, q: 0 }]
  h.now = 2
  assert.equal(align(seq, 1, [64], h, 0.5), 2)
  assert.equal(align(seq, 1, [69], h, 0.5), 1)
  assert.equal(align(seq, 3, [60], h, 0.5), 0)
})
test('静音不触发', () => {
  const d = new Detector(48000)
  for (let i = 1; i <= 200; i++)
    assert.equal(
      d.feed(new Float32Array(512), (i * 512) / 48000)?.events.length || 0,
      0,
    )
})
test('三份乐谱的排版、音符 ID、延音与教学时间轴', async () => {
  const tk = new VerovioToolkit(await create())
  for (const [key, count, num] of [
    ['star', 12, 64],
    ['ode', 16, 94],
    ['bach', 35, 549],
  ]) {
    assert.ok(
      tk.loadData(
        fs.readFileSync('public/scores/' + key + '.musicxml', 'utf8'),
      ),
    )
    const data = tk.renderToMIDIJson(),
      notes = data.tracks.flatMap((t) => t.notes)
    assert.equal(notes.length, num)
    const map = tk.renderToTimemap({ includeMeasures: true })
    assert.equal(map.filter((t) => t.measureOn).length, count)
    const svg = Array.from({ length: tk.getPageCount() }, (_, i) =>
      tk.renderToSVG(i + 1),
    ).join('')
    assert.ok(notes.every((n) => svg.includes('id="' + n.id + '"')))
    assert.equal(map.at(-1).qstamp, 4 * count)
    assert.equal(new Set(notes.map((n) => n.id)).size, num)
  }
})

import { additions, study } from './repertoire.js'
import { groupWindow } from './match.js'
test('展开反复、弱起、装饰音、分手课程及乐谱 ID', async () => {
  const tk = new VerovioToolkit(await create())
  for (const [w, count, total, end] of [
    [additions[0], 127, 1041, 187.5],
    [additions[1], 64, 408, 192],
    [study, 9, 41, 12],
  ]) {
    const xml = fs.readFileSync('public/scores/' + w.id + '.musicxml', 'utf8')
    assert(tk.loadData(xml))
    const { tracks, header } = tk.renderToMIDIJson()
    const map = tk.renderToTimemap({ includeMeasures: true }),
      measures = map.filter((x) => x.measureOn)
    assert.equal(measures.length, count)
    assert.equal(map.at(-1).qstamp, end)
    const svg = Array.from({ length: tk.getPageCount() }, (_, i) =>
      tk.renderToSVG(i + 1),
    ).join('')
    const notes = tracks
      .flatMap((t, i) =>
        t.notes.map((n) => ({
          ...n,
          q: n.ticks / header.ppq,
          m: n.midi,
          hand: i ? '左手' : '右手',
        })),
      )
      .sort((a, b) => a.q - b.q)
    assert.equal(notes.length, total)
    assert.equal(new Set(notes.map((n) => n.id)).size, total)
    const ids = new Set([...svg.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]))
    assert(notes.every((n) => ids.has(n.id)))
    if (w.id.startsWith('elise')) assert.match(svg, /class="accid"/)
    for (const [, a, b, h] of w.lessons) {
      assert(a >= 1 && b <= count && a <= b)
      const ns = notes.filter(
        (n) =>
          n.q >= measures[a - 1].qstamp && n.q < (measures[b]?.qstamp ?? end),
      )
      for (const hand of h === '双手' ? ['左手', '右手'] : [h])
        assert(ns.some((n) => n.hand === hand))
    }
    const gs = groups(notes)
    for (let i = 0; i < gs.length - 1; i++)
      assert(
        groupWindow(gs, i, w.id, w.tempo, 145, 60 / w.tempo) <
          1000 * (gs[i + 1].q - gs[i].q),
      )
  }
})
test('V1.0.2 基线逐事件一致，三种输入逐音核对', () => {
  const read = (id) => JSON.parse(fs.readFileSync('validation/' + id + '.json'))
  assert.deepEqual(read('v103/cases'), read('v102/cases'))
  assert.deepEqual(
    read('v103/base').map((e) => e.hits),
    read('v102/new').map((e) => e.hits),
  )
  for (const source of ['screen', 'mic', 'midi']) {
    const g = { keys: [48, 60, 67] },
      a = g.keys.map((m) => ({ m, source, state: 'confirmed' }))
    assert.equal(classify(g, a.slice(1)), '和弦缺音')
    assert.equal(classify(g, a), '正确')
    a[0].m = 72
    assert.equal(classify(g, a), '八度错误')
  }
})
