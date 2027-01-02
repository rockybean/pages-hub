import fs from 'node:fs'
import create from 'verovio/wasm'
import { VerovioToolkit } from 'verovio/esm'
const tk = new VerovioToolkit(await create())
for (const [id, bars, q] of [
  ['minor', 64, 192],
  ['melody', 24, 96],
  ['candour', 38, 152],
  ['rain', 26, 101],
  ['turca', 224, 447],
]) {
  tk.loadData(fs.readFileSync('public/scores/' + id + '.musicxml', 'utf8'))
  const { header, tracks } = tk.renderToMIDIJson(),
    map = tk.renderToTimemap({ includeMeasures: true })
  const expect = new Set(
    JSON.parse(fs.readFileSync('validation/v108/' + id + '.json')).map((x) =>
      x.join(),
    ),
  )
  const actual = new Set(
    tracks.flatMap((tr, i) =>
      tr.notes.map((n) =>
        [Math.round((n.ticks * 24) / header.ppq), i, n.midi].join(),
      ),
    ),
  )
  // LilyPond borrows time before a beat and Verovio can play grace
  // notes on it. Compare each pitch & staff in order, once per attack.
  const byPitch = (set) => {
    const out = {}
    for (const item of set) {
      const [q, h, m] = item.split(',')
      ;(out[h + ':' + m] ??= []).push(+q)
    }
    for (const hits of Object.values(out)) hits.sort((a, b) => a - b)
    return out
  }
  const a = byPitch(actual),
    e = byPitch(expect),
    diff = []
  for (const [key, row] of Object.entries(e))
    for (const [i, t] of row.entries()) {
      const dt = Math.abs(a[key]?.[i] - t)
      if (!Number.isFinite(dt)) throw Error(id + ':' + key + ':' + t)
      diff.push(dt)
    }
  const max = Math.max(...diff)
  console.log(
    id,
    expect.size,
    actual.size,
    map.filter((x) => x.measureOn).length,
    map.at(-1).qstamp,
    max,
    diff.filter(Boolean).length,
  )
  if (
    actual.size !== expect.size ||
    max > (['rain', 'turca'].includes(id) ? 6 : 0) ||
    map.filter((x) => x.measureOn).length !== bars ||
    Math.abs(map.at(-1).qstamp - q) > 0.01
  )
    process.exitCode = 1
}
