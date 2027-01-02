// One shared per-key onset network. No expected pitches or score clock here.
import net from './attackNet.json' with { type: 'json' }
import { Spectrum } from './spectrum.js'
const offsets = net.offsets
const layers = net.layers.map((l) => ({
  b: Float32Array.from(l.b),
  w: Float32Array.from(l.w.flat()),
}))
const register = Array.from({ length: 109 }, (_, m) =>
  Float32Array.from({ length: 9 }, (_, i) =>
    Math.exp(-((m - 21 - 11 * i) ** 2) / 140),
  ),
)
function predict(input, work) {
  for (let k = 0; k < layers.length; k++) {
    const { w, b } = layers[k],
      out = work[k]
    let p = 0
    for (let i = 0; i < b.length; i++) {
      let s = b[i]
      for (let j = 0; j < input.length; j += 2)
        s += input[j] * w[p++] + input[j + 1] * w[p++]
      out[i] = k === layers.length - 1 ? s : Math.max(0, s)
    }
    input = out
  }
  return 1 / (1 + Math.exp(-input[0]))
}
export class KeyStream {
  constructor(rate) {
    this.rate = rate
    this.spec = new Spectrum(Math.round((3072 * rate) / 44100), rate)
    this.hist = []
    this.input = new Float32Array(offsets.length * 7 + 9)
    this.work = layers.map((l) => new Float32Array(l.b.length))
    this.curve = []
    this.latest = new Float64Array(109).fill(-1)
  }
  push(buf, t, floor, a) {
    const spec = this.spec
    spec.peaks(buf, true)
    const mag = spec.bins,
      z = new Float32Array(154)
    let peak = 0
    for (let b = 2; b < 154; b++) {
      const f = a * 2 ** ((b - 69) / 12)
      if (f > 9900 || f / spec.step >= mag.length - 1) break
      const i = f / spec.step
      z[b] = Math.max(
        mag[Math.max(1, Math.round(0.983 * i))],
        mag[Math.max(1, Math.round(i))],
        mag[Math.min(mag.length - 1, Math.round(1.017 * i))],
      )
      peak = Math.max(peak, z[b])
    }
    this.last = z
    const h = this.hist
    h.push({ z, t: t - (spec.n * 0.5) / this.rate, peak })
    if (h.length > 13) h.shift()
    if (h.length !== 13) return []
    const frames = net.time.map((i) => h[i + 6])
    const power = Math.max(...frames.map((f) => f.peak))
    const score = new Float32Array(109),
      strength = new Float32Array(109)
    if (power > floor) {
      const logs = frames.map((f) =>
        f.z.map((v) => 0.25 * Math.log1p((1000 * v) / power)),
      )
      const x = this.input
      // The long-window spectral path covers all 88 keys. The attack head
      // checks the upper register too, where a partial can look like a key.
      for (let m = 35; m <= 108; m++) {
        const body = Math.max(h[6].z[m], h[8].z[m], h[10].z[m])
        if (body < Math.max(floor * 0.7, power * 0.025)) continue
        let s = 0
        for (let i = 3; i < 7; i++) {
          const v = frames[i].z
          s = Math.max(s, v[m], v[m + 12], v[m + 19], v[m + 24])
        }
        if (s < Math.max(floor * 0.65, power * 0.016)) continue
        // Require rising energy at this key or its partials, not just the
        // disappearance of a louder neighbour. Keep re-strikes over ringing notes.
        let rise = 0
        for (const b of [m, m + 12, m + 19, m + 24, m + 28, m + 31]) {
          const pre = Math.min(h[2].z[b], h[4].z[b])
          const post = Math.max(h[6].z[b], h[8].z[b], h[10].z[b])
          rise = Math.max(rise, post - pre)
        }
        if (rise < Math.max(0.008 * power, 0.4 * floor)) continue
        let j = 0
        for (let i = 0; i < 7; i++)
          for (let o = 0; o < offsets.length; o++)
            x[j++] = logs[i][m + offsets[o]]
        x.set(register[m], j)
        score[m] = predict(x, this.work)
        strength[m] = s
      }
    }
    const c = this.curve
    c.push({ score, strength, t: h[6].t })
    if (c.length > 5) c.shift()
    const out = []
    if (c.length === 5)
      for (let m = 21; m <= 108; m++) {
        const p = c[2].score[m]
        if (
          p < 0.28 ||
          c[2].t - this.latest[m] < 0.05 ||
          p <= c[0].score[m] ||
          p <= c[1].score[m] ||
          p < c[3].score[m] ||
          p < c[4].score[m]
        )
          continue
        this.latest[m] = c[2].t
        const z = h[10].z
        out.push({
          m,
          balance: z[m] / Math.max(floor, z[m - 12]),
          t: c[2].t,
          confidence: p,
          strength: c[2].strength[m],
        })
      }
    return out
  }
}
