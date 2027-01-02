import head from './octaveAttack.json' with { type: 'json' }
// Condition on an independently observed lower note. Compare five slices
// of shared and odd partials, including neighbours and correlated changes.
export function octaveAttack(root, h) {
  const x = [root]
  let max = 0
  for (const i of [3, 5, 7, 9, 11]) {
    const row = h[i].z
    for (const b of head.offsets) {
      x.push(row[root + b])
      max = Math.max(max, row[root + b])
    }
  }
  if (!max) return 0
  for (let i = 1; i < x.length; i++) x[i] /= max
  let sum = head.bias
  for (let node of head.trees) {
    while (Array.isArray(node)) node = x[node[0]] <= node[1] ? node[2] : node[3]
    sum += node
  }
  return 1 / (1 + Math.exp(-sum))
}

import profiles from './strikeProfiles.json' with { type: 'json' }
// Fit the lower key's *unshared* partials first. Check how much energy
// at the octave remains unexplained across four consecutive observations.
export function upperResidual(root, h, rate) {
  const candidates = profiles.bank[rate + '/' + root]
  if (!candidates) return null
  const x = []
  for (const f of [5, 7, 9, 11])
    for (const b of profiles.offsets) x.push(h[f].z[root + b])
  let best = Infinity,
    result
  for (const y of candidates) {
    let xx = 0,
      xy = 0,
      yy = 0
    for (let j = 0; j < x.length; j += 2) {
      xx += x[j] * x[j]
      xy += x[j] * y[j]
      yy += y[j] * y[j]
    }
    if (!xx || !yy) continue
    const gain = xy / yy,
      error = 1 - (xy * gain) / xx
    if (error >= best) continue
    best = error
    let excess = 0,
      original = 0
    for (let j = 1; j < x.length; j += 8) {
      excess += x[j] - gain * y[j]
      original += x[j]
    }
    result = { error, excess: excess / Math.max(1e-7, original) }
  }
  return result
}
