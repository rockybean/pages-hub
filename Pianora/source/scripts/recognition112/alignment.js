import fs from 'node:fs'
const { Detector } = await import(process.env.BASE || '../../dsp.js')
const dir = process.argv[2],
  rows = JSON.parse(fs.readFileSync(dir + '/cases.json'))
const samples = [66, 78].map(
  (m) =>
    new Float32Array(
      fs.readFileSync(
        dir +
          '/' +
          rows.find(
            (r) => r.v === '8' && r.keys[0] === m && r.kind === 'single',
          ).id +
          '.raw',
      ).buffer,
    ),
)
const results = []
for (const [a, b, lag] of [
  [1, 0, 0],
  [0, 1, 0],
  [1, 1, 0],
  [1, 0.3, 0],
  [1, 1, 34],
]) {
  const hits = []
  for (let offset = 0; offset < 512; offset += 64) {
    const d = new Detector(44100),
      x = new Float32Array(52000)
    for (let j = 0; j < samples[0].length; j++) {
      x[j + offset + 4096] += samples[0][j] * a * 0.52
      x[j + offset + 4096 + Math.round(lag * 44.1)] += samples[1][j] * b * 0.52
    }
    const notes = []
    for (let j = 512; j <= x.length; j += 512)
      for (const e of d.feed(x.subarray(j - 512, j), j / 44100)?.events || [])
        if (!e.off) notes.push([e.m, Math.round(e.t * 1000), e.state])
    hits.push(notes)
  }
  const expected = [...(a ? [66] : []), ...(b ? [78] : [])].join()
  console.log(
    expected,
    lag,
    b,
    hits
      .map((ns) =>
        ns
          .map((e) => e[0] + (e[2] === 'confirmed' ? '' : '?'))
          .sort()
          .join(),
      )
      .join(' / '),
  )
  results.push({ expected, lag, b, hits })
}
fs.writeFileSync(process.argv[3], JSON.stringify(results))
