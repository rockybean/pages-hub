import FFT from 'fft.js'
export class Spectrum {
  constructor(n, rate) {
    this.n = n
    const size = 2 ** Math.ceil(Math.log2(n * 1.6))
    this.step = rate / size
    this.fft = new FFT(size)
    this.out = this.fft.createComplexArray()
    this.x = new Float32Array(size)
    this.win = Float32Array.from(
      { length: n },
      (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n),
    )
  }
  peaks(buf, binsOnly = false) {
    const { n, x, win, fft, out, step } = this
    for (let i = 0; i < n; i++) x[i] = buf[buf.length - n + i] * win[i]
    fft.realTransform(out, x)
    const p = [],
      s = new Float32Array(fft.size / 2)
    for (let i = 0; i < s.length; i++)
      s[i] = (Math.sqrt(out[i * 2] ** 2 + out[i * 2 + 1] ** 2) / n) * 4
    this.bins = s
    if (binsOnly) return
    for (let i = 2; i < s.length - 1 && i * step < 10000; i++) {
      const a = s[i - 1],
        b = s[i],
        c = s[i + 1]
      if (b > a && b >= c && b > 0.00001)
        p.push({
          f: step * (i + (0.5 * (a - c)) / (a + c - 2 * b)),
          v: b,
          phase:
            Math.atan2(out[2 * i + 1], out[2 * i]) +
            (Math.PI * i * n) / fft.size,
        })
    }
    return p
  }
}
