// The audio clock is the end of each block. Retain unfiltered microphone samples only in memory.
export class AudioRing {
  constructor(rate, seconds = 4) {
    this.rate = rate
    this.data = new Float32Array(Math.ceil(rate * seconds))
    this.cursor = 0
    this.tail = new Float32Array(Math.ceil(rate * 0.42))
    this.dc = 0
  }
  append(x, end) {
    this.end = end
    this.count = Math.min(this.data.length, (this.count || 0) + x.length)
    this.start = end - this.count / this.rate
    const { data, tail } = this
    tail.copyWithin(0, x.length)
    let energy = 0
    const alpha = 1 - Math.exp((-2 * Math.PI * 12) / this.rate)
    for (let j = 0; j < x.length; j++) {
      this.dc += alpha * (x[j] - this.dc)
      const sample = x[j] - this.dc
      data[this.cursor++] = sample
      if (this.cursor === data.length) this.cursor = 0
      tail[tail.length - x.length + j] = sample
      energy += sample * sample
    }
    return Math.sqrt(energy / x.length)
  }
  read(seconds) {
    const n = Math.min(this.data.length, Math.round(this.rate * seconds)),
      p = this.cursor - n
    if (p >= 0) return this.data.slice(p, this.cursor)
    const out = new Float32Array(n)
    out.set(this.data.subarray(p))
    out.set(this.data.subarray(0, this.cursor), -p)
    return out
  }
}
