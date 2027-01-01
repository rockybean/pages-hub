import { Detector } from './dsp'
let detector
onmessage = ({ data: d }) => {
  if (d.rate) detector = new Detector(d.rate, d.a, d.gate)
  if (d.noise != null) detector.noise = d.noise
  if (d.block) {
    const result = detector.feed(d.block, d.t)
    if (result)
      postMessage({
        ...result,
        done: performance.timeOrigin + performance.now(),
      })
  }
}
