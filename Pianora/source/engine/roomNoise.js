import { Spectrum } from './spectrum.js'
function percentile(x, p) {
  const s = Array.from(x).sort((a, b) => a - b)
  return s[Math.floor((s.length - 1) * p)]
}
const db = (x) => 20 * Math.log10(Math.max(1e-9, x))
// Only audio samples advance this clock. Worker messages and React renders never do.
export class RoomNoise {
  constructor(rate) {
    this.rate = rate
    this.total = Math.round(rate * 2)
    this.window = new Spectrum(Math.round(rate * 0.1), rate)
    this.reset()
  }
  reset() {
    this.warm = Math.round(this.rate * 0.12)
    this.n = 0
    this.audio = new Float32Array(this.total)
    this.last = 0
    this.result = null
  }
  push(block) {
    if (this.result) return
    const from = Math.min(block.length, this.warm)
    this.warm -= from
    const take = Math.min(this.total - this.n, block.length - from)
    this.audio.set(block.subarray(from, from + take), this.n)
    this.n += take
    if (this.n === this.total) return { state: 'analysis', n: this.n }
    if (this.n - this.last >= this.rate / 16 || (!this.last && this.n)) {
      this.last = this.n
      return { state: 'collect', n: this.n }
    }
  }
  analyze() {
    if (this.n !== this.total) throw Error('采样尚未完成')
    const x = this.audio,
      energies = [],
      spectra = []
    let dc = 0,
      s = 0,
      clip = 0
    const alpha = 1 - Math.exp((-2 * Math.PI * 12) / this.rate)
    for (let i = 0; i < x.length; i++) {
      if (!Number.isFinite(x[i]))
        return (this.result = {
          state: 'error',
          reason: '输入数据损坏，请更换设备。',
        })
      if (Math.abs(x[i]) > 0.995) clip++
      dc += alpha * (x[i] - dc)
      x[i] -= dc
      s += x[i] * x[i]
      if ((i + 1) % Math.round(this.rate * 0.02) === 0) {
        energies.push(Math.sqrt(s / Math.round(this.rate * 0.02)))
        s = 0
      }
      if ((i + 1) % this.window.n === 0) {
        this.window.peaks(x.subarray(0, i + 1), true)
        spectra.push(this.window.bins)
      }
    }
    const noise = percentile(energies, 0.4)
    if (!noise || clip > x.length * 0.4)
      return (this.result = {
        state: 'error',
        reason: !noise
          ? '输入持续为零，请检查静音开关或更换设备。'
          : '输入持续过载，请降低麦克风增益。',
      })
    const step = this.window.step
    const floor = Array.from({ length: Math.ceil(9000 / step) }, (_, i) =>
      percentile(
        spectra.map((row) => row[i] || 0),
        0.5,
      ),
    )
    const bands = [0, 150, 550, 2100].map((start, i) =>
      Math.sqrt(
        (floor.reduce(
          (acc, v, k) =>
            acc +
            (k * step >= start && k * step < [150, 550, 2100, 9000][i]
              ? v * v
              : 0),
          0,
        ) *
          this.window.n *
          step) /
          (3 * this.rate),
      ),
    )
    const spread = db(percentile(energies, 0.9)) - db(percentile(energies, 0.1))
    const bursts = energies.filter((v) => v > noise * 3).length
    const quality =
      db(noise) > -36 || spread > 14
        ? '环境声音较明显，建议调整设备位置。仍可继续。'
        : db(noise) > -53 || spread > 6
          ? '有轻微背景声，可以继续。'
          : '环境安静，适合练琴。'
    this.audio = null
    return (this.result = {
      state: 'complete',
      noise,
      reference: percentile(energies, 0.75),
      step,
      bands,
      floor,
      spread,
      bursts,
      quality,
      n: this.n,
      rate: this.rate,
    })
  }
}
// Power subtraction using only stationary components measured before playing.
// Keep a floor for weak fundamentals, never notch out a particular piano key.
export function cleanPeaks(peaks, room, noise) {
  if (!room?.floor || room.noise < 0.0001) return peaks
  const ratio = Math.min(1.2, noise / room.noise)
  return peaks.map((p) => {
    const i = Math.round(p.f / room.step)
    const floor =
      ratio *
      Math.max(
        room.floor[i - 1] || 0,
        room.floor[i] || 0,
        room.floor[i + 1] || 0,
      )
    if (floor < p.v * 0.09) return p
    return {
      ...p,
      v: Math.sqrt(
        Math.max(0.0144 * p.v * p.v, p.v * p.v - 1.45 * floor * floor),
      ),
    }
  })
}
