// Tab-local, bounded metadata only. No audio, waveform, hardware IDs or file names.
export const engineName = 'Pianora 5.1'
export class DiagnosticLog {
  constructor() {
    this.reset()
  }
  reset() {
    this.frames = []
    this.matches = []
    this.last = null
    this.input = null
    this.latencies = []
  }
  connect(label, rate, settings) {
    this.reset()
    const {
      autoGainControl,
      noiseSuppression,
      echoCancellation,
      sampleRate,
      channelCount,
    } = settings
    this.input = {
      label,
      rate,
      autoGainControl,
      noiseSuppression,
      echoCancellation,
      sampleRate,
      channelCount,
    }
  }
  observe(d, quality) {
    const { rms, noise, t, perf, a, latency } = d
    this.last = { rms, noise, t, perf, a, latency, quality }
    for (const e of d.events) {
      if (e.off) continue
      const {
        id,
        t,
        m,
        name,
        frequency,
        confidence,
        onsetConfidence,
        evidence,
        state,
        attackScore,
        shortScore,
        octaveScore,
        voiceScore,
      } = e
      const delay = latency + (d.events.find((x) => !x.off).t - t) * 1000
      this.latencies.push(delay)
      if (this.latencies.length > 512) this.latencies.shift()
      this.frames.push({
        id,
        t,
        m,
        name,
        frequency,
        confidence,
        onsetConfidence,
        evidence,
        state,
        attackScore,
        shortScore,
        octaveScore,
        voiceScore,
        latency: delay,
        compute: perf.compute,
        backlog: perf.backlog,
      })
      if (this.frames.length > 512) this.frames.shift()
    }
  }
  match(group, events, result, hand, mode, index) {
    this.matches.push({
      bar: group.bar,
      index,
      hand,
      mode,
      target: group.keys,
      actual: events
        .filter((e) => !e.off)
        .map(({ m, t, id, state, source, confidence }) => ({
          m,
          t,
          id,
          state,
          source,
          confidence,
        })),
      result,
    })
    if (this.matches.length > 256) this.matches.shift()
  }
  report({ version, build }) {
    const xs = [...this.latencies].sort((a, b) => a - b)
    return {
      version,
      build,
      engine: engineName,
      exported: new Date().toISOString(),
      ...this,
      input: this.input ? { ...this.input, label: undefined } : null,
      latencies: undefined,
      meanMs: xs.length ? xs.reduce((a, b) => a + b) / xs.length : null,
      p95Ms: xs[Math.ceil(0.95 * xs.length) - 1] ?? null,
    }
  }
}
export const log = new DiagnosticLog()
