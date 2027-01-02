import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import create from 'verovio/wasm'
import { VerovioToolkit } from 'verovio/esm'
import { volumes } from './courses105.js'
import { foundations } from './foundations.js'
import { groups, breakdown, classify, chordWindow } from './match.js'
import { lessonTask, rank } from './learning.js'
const tk = new VerovioToolkit(await create())
const render = (xml) => {
  assert.ok(tk.loadData(xml))
  const { header, tracks } = tk.renderToMIDIJson()
  const bars = tk
    .renderToTimemap({ includeMeasures: true })
    .filter((x) => x.measureOn)
  const seq = groups(
    tracks
      .flatMap((tr, h) =>
        tr.notes.map((n) => {
          const q = n.ticks / header.ppq
          return {
            q,
            m: n.midi,
            hand: h ? '左手' : '右手',
            bar: bars.findLastIndex((x) => x.qstamp <= q + 0.0001) + 1,
          }
        }),
      )
      .sort((a, b) => a.q - b.q),
  )
  return { bars, seq }
}
test('23 节原创基础课与 13 个实验室练习的谱面、实际起音和拆分', () => {
  assert.equal(foundations.length, 36)
  for (const w of foundations) {
    const { seq, bars } = render(w.xml)
    assert.equal(w.lessons[0][2], bars.length)
    assert.deepEqual(
      seq.map((g) => g.keys.sort((a, b) => a - b)),
      w.rows,
      w.title,
    )
    assert.deepEqual(
      seq.map((g) => g.q),
      w.rows.map((_, i) => i),
    )
    if (seq[0].keys.length > 1)
      assert.equal(
        lessonTask(seq, { type: 'split', start: 0 }).length,
        seq[0].keys.length,
      )
    assert.equal(rank(w, 0, []), 0)
  }
})
test('新增三部作品与 31 课覆盖全部段落', () => {
  assert.deepEqual(
    volumes.map((w) => w.lessons.length),
    [9, 10, 12],
  )
  for (const w of volumes) {
    const { seq, bars } = render(
      fs.readFileSync('public/scores/' + w.id + '.musicxml', 'utf8'),
    )
    assert.equal(w.lessons.at(-1)[1], 1)
    assert.equal(w.lessons.at(-1)[2], bars.length)
    for (const [title, from, to, part] of w.lessons) {
      assert.ok(from >= 1 && to >= from && to <= bars.length, title)
      assert.ok(
        seq.some(
          (g) =>
            g.bar >= from &&
            g.bar <= to &&
            g.notes.some(
              (n) => !['左手', '右手'].includes(part) || part === n.hand,
            ),
        ),
        title,
      )
    }
  }
})
test('复杂和弦不以弱证据、额外音、错误八度或遗漏音替代完整击弦', () => {
  const target = { keys: [60, 64, 67, 72] },
    hit = (m) => ({ m, state: 'confirmed' })
  const partial = [60, 64, 67].map(hit)
  assert.deepEqual(breakdown(target, partial).missing, [72])
  assert.equal(classify(target, partial), '和弦缺音')
  assert.equal(
    classify(target, [...partial, { m: 72, state: 'pending' }]),
    '待确认',
  )
  assert.equal(classify(target, [...partial, hit(84)]), '八度错误')
  assert.equal(classify(target, [...partial, hit(72), hit(73)]), '多余音符')
  assert.equal(classify(target, [...partial, hit(72)]), '正确')
  assert.ok(chordWindow(target, 'study-28', 60) < 250)
})
import { unite } from './attacks.js'
test('重合声部只触发一个琴键，保留较长时值及声部', () => {
  const notes = unite([
    { q: 1, m: 60, d: 0.5, layer: 1 },
    { q: 1, m: 60, d: 1, layer: 2 },
    { q: 2, m: 60, d: 1, layer: 1 },
  ])
  assert.equal(notes.length, 2)
  assert.equal(notes[0].d, 1)
  assert.deepEqual(notes[0].layers, [1, 2])
})
