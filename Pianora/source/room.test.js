import test from 'node:test'
import assert from 'node:assert/strict'
import { closeNotes, midiBlob } from './takes.js'
import { newWorks } from './courses108.js'
import { songTask } from './adaptive.js'
import fs from 'node:fs'
import midi from '@tonejs/midi'
test('录音回放按触点关音，踏板只延长声响，不改 MIDI 松键时刻', async () => {
  const events = [
    { id: 'a', m: 60, at: 0.1 },
    { pedal: 127, at: 0.2 },
    { id: 'a', m: 60, off: true, at: 0.23 },
    { id: 'b', m: 60, at: 0.24 },
    { id: 'b', m: 60, off: true, at: 0.4 },
    { pedal: 0, at: 0.5 },
    { id: 'c', m: 50, at: 0.8 },
    { m: 61, state: 'pending', at: 0.95 },
  ]
  const notes = closeNotes(events, 1)
  assert.deepEqual(
    notes.map((n) => [n.m, n.off, n.end]),
    [
      [60, 0.23, 0.5],
      [60, 0.4, 0.5],
      [50, 1, 1],
    ],
  )
  const data = new midi.Midi(await (await midiBlob(events, 1)).arrayBuffer())
  assert.deepEqual(
    data.tracks[0].notes.map((n) => n.midi),
    [60, 60, 50],
  )
  assert.ok(Math.abs(data.tracks[0].notes[0].duration - 0.13) < 0.003)
  assert.deepEqual(
    data.tracks[0].controlChanges[64].map((x) => x.value),
    [1, 0, 0],
  )
})
test('五首作品 52 课逐段和分手均有真实起音，末课覆盖全谱，助教分级入口有效', () => {
  newWorks.forEach((w, i) => {
    const rows = JSON.parse(
      fs.readFileSync('validation/v108/' + w.id + '.json'),
    )
    const n = [64, 24, 38, 26, 224][i],
      bar = (q) =>
        ['rain', 'turca'].includes(w.id)
          ? q < 24
            ? 1
            : 2 + Math.floor((q - 24) / (w.id === 'rain' ? 96 : 48))
          : 1 + Math.floor(q / (w.id === 'minor' ? 72 : 96))
    assert.equal(w.lessons.length, [10, 9, 9, 10, 14][i])
    assert.deepEqual(w.lessons.at(-1).slice(1, 4), [1, n, '双手'])
    assert.equal(w.lessons.at(-1)[5], '独立')
    for (const [title, a, b, h, text] of w.lessons) {
      assert.ok(title && text.length > 12 && a <= b && a >= 1 && b <= n)
      for (const hand of h === '双手' ? [0, 1] : [h === '左手' ? 1 : 0])
        assert.ok(
          rows.some(([t, s]) => s === hand && bar(t) >= a && bar(t) <= b),
          title,
        )
    }
    for (const level of [0, 3]) assert.ok(songTask(w, [], level))
  })
})
