import { VerovioToolkit } from 'verovio/esm'
import create from 'verovio/wasm'
import fs from 'node:fs'
const tk = new VerovioToolkit(await create())
for (const id of ['minuet', 'elise', 'elise-study']) {
  tk.loadData(fs.readFileSync('public/scores/' + id + '.musicxml', 'utf8'))
  const { tracks, header } = tk.renderToMIDIJson(),
    q = tk
      .renderToTimemap({ includeMeasures: true })
      .filter((t) => t.measureOn)
      .map((t) => t.qstamp)
  console.log(
    id,
    tracks.map((t) => t.notes.length),
    q.length,
    Math.max(
      ...tracks.flatMap((t) =>
        t.notes.map((n) => (n.ticks + n.durationTicks) / header.ppq),
      ),
    ),
  )
  for (let j = 0; j < q.length; j++)
    console.log(
      j + 1,
      q[j],
      ...tracks.map((t) =>
        t.notes
          .filter(
            (n) =>
              n.ticks / header.ppq >= q[j] &&
              n.ticks / header.ppq < (q[j + 1] ?? Infinity),
          )
          .map((n) => n.midi)
          .join(' '),
      ),
    )
}
