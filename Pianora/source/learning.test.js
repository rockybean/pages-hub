import test from 'node:test'
import assert from 'node:assert/strict'
import { courses } from './curriculum.js'
import {
  edition,
  rank,
  restore,
  lessonTask,
  practiceSummary,
} from './learning.js'
import { groups, classify } from './match.js'
import create from 'verovio/wasm'
import { VerovioToolkit } from 'verovio/esm'
import fs from 'node:fs'

test('48 课逐段核对声部、全曲末端、专项练习和起音集合', async () => {
  const tk = new VerovioToolkit(await create())
  const sizes = { star: 8, ode: 9, bach: 9, elise: 12, minuet: 10 }
  const drills = { 重复: 6, 交替: 6, 三拍: 6, 分解: 5, 级进: 5 }
  let drillCount = 0
  for (const [id, lessons] of Object.entries(courses)) {
    assert.equal(lessons.length, sizes[id])
    assert(
      tk.loadData(fs.readFileSync('public/scores/' + id + '.musicxml', 'utf8')),
    )
    const { header, tracks } = tk.renderToMIDIJson()
    const bs = tk
      .renderToTimemap({ includeMeasures: true })
      .filter((t) => t.measureOn)
    const all = tracks
      .flatMap((t, i) =>
        t.notes.map((n) => {
          const q = n.ticks / header.ppq
          return {
            m: n.midi,
            id: n.id,
            hand: i ? '左手' : '右手',
            bar: bs.findLastIndex((t) => t.qstamp <= q + 0.0001) + 1,
            q,
            d: n.durationTicks / header.ppq,
          }
        }),
      )
      .sort((a, b) => a.q - b.q)
    assert.deepEqual(lessons.at(-1).slice(1, 4), [1, bs.length, '双手'])
    for (const [title, a, b, h, text, kind] of lessons) {
      assert(a >= 1 && b <= bs.length && b >= a && text.length >= 20, title)
      const notes = all.filter(
        (n) => n.bar >= a && n.bar <= b && (h === '双手' || h === n.hand),
      )
      assert(
        notes.every((n) => n.m >= 21 && n.m <= 108 && n.d > 0),
        title,
      )
      const seq = groups(notes)
      assert(seq.length > 0)
      assert.equal(
        new Set(notes.map((n) => n.hand)).size,
        h === '双手' ? 2 : 1,
        title,
      )
      const keys = lessonTask(seq, { type: 'keys' })
      assert.deepEqual(
        keys.flatMap((g) => g.keys),
        [...new Set(notes.map((n) => n.m))].sort((a, b) => a - b),
      )
      if (id === 'star' && kind === '找键')
        assert.deepEqual(
          keys.flatMap((g) => g.keys),
          [60, 62, 64, 65, 67, 69],
        )
      if (drills[kind]) {
        const task = lessonTask(seq, { type: 'drill', kind })
        assert.equal(task.length, drills[kind])
        assert(
          task.every((g) =>
            g.notes.every((n) => n.m >= 21 && n.m <= 108 && n.id),
          ),
        )
        if (kind === '分解')
          assert.deepEqual(
            task[0].keys,
            task.slice(1, 4).flatMap((g) => g.keys),
          )
        drillCount++
      }
      if (id === 'minuet' && a === 33 && h === '左手')
        assert.deepEqual(
          seq.filter((g) => g.bar === 41).map((g) => [g.q - 120, g.keys]),
          [
            [0, [59]],
            [1, [62]],
            [2, [59]],
          ],
        )
      for (let i = 0; i < seq.length; i += 4)
        assert.deepEqual(
          lessonTask(seq, { type: 'slice', start: i, end: i + 4 }),
          seq.slice(i, i + 4),
        )
      for (const g of seq) {
        const events = g.keys.map((m) => ({ m, state: 'confirmed' }))
        assert.equal(classify(g, events), '正确')
        assert.notEqual(classify(g, events.slice(1)), '正确')
        assert.notEqual(
          classify(
            g,
            events.map((e) => ({ ...e, m: e.m + 12 })),
          ),
          '正确',
        )
      }
    }
  }
  assert.equal(drillCount, 5)
})
test('跟弹不等于掌握，旧版记录不按课号误认，单次循环不重复计分', () => {
  const w = { id: 'star', lessons: courses.star }
  const r = {
    id: 'star',
    chapter: 0,
    edition,
    stage: 1,
    pass: true,
    stats: { pauses: 0 },
    errors: [],
    date: 1,
  }
  const independent = { ...r, stage: 4, date: 2 }
  assert.equal(rank(w, 0, [{ ...r, edition: null }]), 0)
  assert.equal(rank(w, 0, [{ ...r, pass: false }]), 1)
  assert.equal(rank(w, 0, [r]), 2)
  assert.equal(rank(w, 0, [independent, independent]), 3)
  assert.equal(rank(w, 0, [{ ...independent, date: 3 }, independent]), 3)
  assert.equal(rank(w, 0, [{ ...independent, date: 86400003 }, independent]), 4)
  assert.equal(
    rank(w, 0, [
      { ...independent, date: 3, stats: { pauses: 2 } },
      independent,
    ]),
    3,
  )
  assert.equal(
    restore({ id: 'star', chapter: 1, from: 1, end: 2, hand: '右手' }, w)
      .chapter,
    2,
  )
  assert.equal(
    restore({ id: 'star', chapter: 1, from: 6, end: 11, hand: '右手' }, w)
      .chapter,
    -1,
  )
})
test('按真实事件回到最薄弱的小节，休止按谱面时值归一', () => {
  const r = {
    events: [0, 1, 2, 5, 10].map((t, i) => ({
      t,
      q: i === 4 ? 8 : i,
      m: 60,
      bar: i + 1,
      verdict: '正确',
    })),
    errors: [{ bar: 2 }, { bar: 1 }, { bar: 2 }],
  }
  const s = practiceSummary(r)
  assert.equal(s.problem, 2)
  assert.equal(s.repeats, 4)
  assert.deepEqual(
    s.breaks.map((b) => b.bar),
    [4],
  )
})
