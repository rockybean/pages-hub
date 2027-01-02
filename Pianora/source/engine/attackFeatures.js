// Centred at the candidate attack, in audio time. The pitch, strength and
// temporal behaviour of neighbouring partials discriminate sympathetic rises.
export function attackFeatures(m, s, n, stream, floor) {
  const h = stream.hist
  const scale = Math.max(floor, ...h.map((f) => f.peak))
  const x = [
    m,
    n?.confidence || 0,
    s?.confidence || 0,
    s?.onsetConfidence || 0,
    (s?.strength || 0) / scale,
    (n?.strength || 0) / scale,
  ]
  for (const delta of [0, 12, 19, 24, 28, 31, -12, -19, -1, 1, -7, 7]) {
    const k = m + delta
    const pre = Math.max(floor, h[0].z[k], h[1].z[k], h[2].z[k])
    const mid = Math.max(h[4].z[k], h[5].z[k], h[6].z[k])
    const post = Math.max(h[7].z[k], h[8].z[k], h[9].z[k])
    const late = Math.max(h[10].z[k], h[11].z[k], h[12].z[k])
    x.push(
      pre / scale,
      mid / scale,
      post / scale,
      post / pre,
      late / Math.max(floor, post),
      (post - pre) / Math.max(floor, h[8].z[m]),
      post / Math.max(floor, h[8].z[m]),
    )
  }
  return x
}

import model from './voicing.json' with { type: 'json' }
export function voicingScore(x) {
  let z = model.bias
  for (let b of model.trees) {
    while (Array.isArray(b)) b = x[b[0]] <= b[1] ? b[2] : b[3]
    z += b
  }
  return 1 / (1 + Math.exp(-z))
}
