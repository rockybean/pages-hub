import fs from 'node:fs'
import create from 'verovio/wasm'
import { VerovioToolkit } from 'verovio/esm'
const tk = new VerovioToolkit(await create())
for (const [id, bars, q] of [
  ['farmer', 21, 80.5],
  ['arabesque', 55, 110],
  ['moonlight', 69, 276],
]) {
  tk.loadData(fs.readFileSync('public/scores/' + id + '.musicxml', 'utf8'))
  const { header, tracks } = tk.renderToMIDIJson(),
    map = tk.renderToTimemap({ includeMeasures: true })
  const expect = new Set(
    JSON.parse(fs.readFileSync('validation/v105/' + id + '.json')).map((x) =>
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
  const missing = [...expect].filter((x) => !actual.has(x)),
    extra = [...actual].filter((x) => !expect.has(x))
  console.log(
    id,
    expect.size,
    actual.size,
    map.filter((x) => x.measureOn).length,
    map.at(-1).qstamp,
    missing.slice(0, 4),
    extra.slice(0, 4),
  )
  if (
    missing.length ||
    extra.length ||
    map.filter((x) => x.measureOn).length !== bars ||
    Math.abs(map.at(-1).qstamp - q) > 0.01
  )
    process.exitCode = 1
}
