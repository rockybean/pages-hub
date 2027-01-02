import { engineName } from './diagnosticLog.js'
import { hz, name } from '../pitch.js'
// Audio-clock batches already arrive in FIFO order via a dedicated port.
// Late review can refine a pending note, but cannot issue a second Note On.
export class EventStream {
  serial = 0
  active = new Map()
  recent = new Map()
  reset() {
    this.active.clear()
    this.recent.clear()
  }
  deliver(frame, a) {
    const events = []
    for (const e of [...frame.events].sort(
      (u, v) =>
        (u.off ? u.end : u.t) - (v.off ? v.end : v.t) ||
        Number(v.off) - Number(u.off),
    )) {
      const key = e.t + ':' + e.m
      if (!e.off && this.recent.has(key)) continue
      const id = this.active.get(key) ?? 'mic:' + e.t + ':' + ++this.serial
      if (e.off) this.active.delete(key)
      else if (e.state === 'confirmed') {
        this.active.set(key, id)
        this.recent.set(key, true)
        if (this.recent.size > 512)
          this.recent.delete(this.recent.keys().next().value)
      }
      events.push({
        ...e,
        id,
        name: name(e.m),
        frequency: Number.isFinite(e.cents)
          ? hz(e.m, a) * 2 ** (e.cents / 1200)
          : null,
        engine: engineName,
        quality: { rms: frame.rms, noise: frame.noise },
      })
    }
    return events
  }
}
// Peak-preserving decimation of the real mono input, never a generated wave.
export function trace(samples) {
  const result = []
  for (let i = 0; i < 48; i++) {
    let v = 0
    for (
      let j = Math.floor((i * samples.length) / 48);
      j < Math.floor(((i + 1) * samples.length) / 48);
      j++
    )
      if (Math.abs(samples[j]) > Math.abs(v)) v = samples[j]
    result.push(v)
  }
  return result
}
