import { RoomNoise } from './engine/roomNoise.js'
import { EventStream, trace } from './engine/eventStream.js'
const stream = new EventStream()
let survey
import { Detector } from './dsp.js'
import { Monitor } from './engine/monitor.js'
import { templates } from './engine/projection.js'
import { decompose } from './engine/partials.js'
let until = 0,
  latestClock = 0,
  late = 0,
  peakBacklog = 0
let capturePort,
  detector,
  monitor,
  reset = false
globalThis.onmessage = function handle({ data: d }) {
  // Audio and performance clocks can diverge under CPU pressure. Refresh the
  // mapping periodically so a transient backlog cannot silence the worker.
  if (d.clockSync != null) {
    latestClock = d.clockSync
    return
  }
  if (d.capture) {
    capturePort = d.capture
    capturePort.onmessage = handle
    return
  }
  if (d.rate) {
    detector = new Detector(d.rate, d.a, d.gate)
    monitor = new Monitor(d.rate)
    if (d.measure) survey = new RoomNoise(d.rate)
    if (d.room) detector.room = d.room
    detector.light = d.light
    // Compile both numerical paths against the installed spectral dictionary.
    // No event tracker, microphone data, or UI output is involved.
    for (const column of templates.filter((_, i) => i % 12 === 0)) {
      const peaks = column.partials.map(([f, v]) => ({ f, v }))
      detector.model(peaks, detector.a)
      decompose(peaks, detector.a, 0)
    }
    postMessage({ initialized: true })
  }
  if (d.light != null && detector) detector.light = d.light
  if (d.noise != null) detector.noise = d.noise
  if (d.tune) detector.a = d.tune
  if (d.reset) {
    until = d.until || 0
    latestClock = 0
    stream.reset()
    detector.reset()
    monitor.end = null
    survey?.reset()
    reset = true
  }
  if (!d.block || d.t < until) return
  // Compare audio timestamps only. A busy main thread cannot cause a
  // permanent mismatch between the OS clock and the audio device clock.
  // Late audio is still evidence. Drain in audio time, never skip to "now".
  const backlog = Math.max(0, latestClock - d.t) * 1000
  peakBacklog = Math.max(peakBacklog, backlog)
  if (backlog > 250) late++
  const continuity = monitor.check(d.t, d.block.length)
  if (continuity === 'duplicate') return
  if (continuity === 'gap') {
    stream.reset()
    detector.reset()
    reset = true
    survey?.reset()
  }
  if (survey) {
    const report = survey.push(d.block)
    if (report) {
      postMessage({ survey: { ...report, rate: detector.rate }, t: d.t })
      if (report.state === 'analysis') {
        const profile = survey.analyze()
        survey = null
        stream.reset()
        detector.reset()
        if (profile.state === 'complete') {
          detector.noise = profile.noise
          detector.room = profile
        }
        postMessage({ survey: profile, t: d.t })
      }
    }
  }
  const start = performance.now()
  const result = detector.feed(d.block, d.t)
  monitor.record(performance.now() - start, result)
  if (result) {
    postMessage({
      ...result,
      events: stream.deliver(result, detector.a),
      wave: trace(d.block),
      span: [detector.ring.start, detector.ring.end],
      reset,
      perf: {
        ...monitor.read(),
        late,
        backlog,
        peakBacklog,
        pending: result.pending,
        estimatedBlocks: Math.round((backlog * detector.rate) / d.block.length),
      },
      a: detector.a,
      done: performance.timeOrigin + performance.now(),
    })
    reset = false
  }
}
