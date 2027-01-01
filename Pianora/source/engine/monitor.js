export class Monitor {
  constructor(rate) {
    this.rate = rate
    this.end = null
    this.lost = 0
    this.overruns = 0
    this.cost = []
    this.latency = []
  }
  check(t, count) {
    const gap =
      this.end === null ? 0 : Math.round((t - this.end) * this.rate) - count
    if (this.end !== null && t <= this.end) return 'duplicate'
    this.end = t
    if (gap) {
      this.lost += Math.max(0, gap)
      this.overruns++
      return 'gap'
    }
    return 'ok'
  }
  record(ms, frame) {
    if (!frame?.settled) return
    this.cost.push(ms)
    if (this.cost.length > 96) this.cost.shift()
    const onset = frame.events.find((e) => !e.off)
    if (onset) this.latency.push((frame.t - onset.t) * 1000)
    if (this.latency.length > 96) this.latency.shift()
  }
  read() {
    const p95 = (a) =>
      a.slice().sort((a, b) => a - b)[Math.ceil(0.95 * a.length) - 1]
    return {
      samplesLost: this.lost,
      gaps: this.overruns,
      compute: this.cost.at(-1),
      compute95: p95(this.cost),
      window95: p95(this.latency),
    }
  }
}
